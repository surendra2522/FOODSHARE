import db from '../config/db.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import { VISIBILITY_CONFIG, computeNgoLists, parseSafeDate, toFirestoreTimestamp } from '../config/visibilityConfig.js';

let intervalId = null;

/**
 * Checks all active pending donations in database and expands visibility stage if waiting time expired or all current stage NGOs rejected.
 */
export async function checkAndExpandDonationVisibility() {
  try {
    const allUsers = await User.find();
    const donations = await Donation.find({ status: 'Pending' });

    const now = new Date();
    const nowMs = now.getTime();

    for (const d of donations) {
      if (d.status !== 'Pending' || d.deleted) continue;

      let currentStage = (d.visibilityStage || 'ALL').toUpperCase();
      if (currentStage === 'ALL') continue;

      const nextExpDate = parseSafeDate(d.nextExpansionAt);
      const nextExpAt = nextExpDate ? nextExpDate.getTime() : 0;
      const timeExpired = nextExpAt > 0 && nextExpAt <= nowMs;

      const rejectedNgoIds = (d.rejectedNgoIds || []).map(String);
      const nearbyNgoIds = (d.nearbyNgoIds || []).map(String);
      const expandedNgoIds = (d.expandedNgoIds || []).map(String);

      const allNearbyRejected = nearbyNgoIds.length > 0 && nearbyNgoIds.every(id => rejectedNgoIds.includes(id));
      const allExpandedRejected = (nearbyNgoIds.length + expandedNgoIds.length) > 0 &&
        [...nearbyNgoIds, ...expandedNgoIds].every(id => rejectedNgoIds.includes(id));

      let shouldExpand = false;
      let targetStage = currentStage;
      let newRadius = d.visibilityRadiusKm || 5;
      let newNextExp = d.nextExpansionAt;

      if (currentStage === 'NEARBY') {
        if (timeExpired || allNearbyRejected) {
          shouldExpand = true;
          targetStage = 'EXPANDED';
          newRadius = VISIBILITY_CONFIG.EXPANDED_RADIUS_KM;
          newNextExp = toFirestoreTimestamp(new Date(nowMs + VISIBILITY_CONFIG.EXPANDED_WAIT_MINUTES * 60 * 1000));
        }
      } else if (currentStage === 'EXPANDED') {
        if (timeExpired || allExpandedRejected) {
          shouldExpand = true;
          targetStage = 'ALL';
          newRadius = 999999;
          newNextExp = null;
        }
      }

      if (shouldExpand) {
        console.log(`[VISIBILITY SERVICE] Expanding donation ${d.id || d._id} from ${currentStage} to ${targetStage}`);

        const updates = {
          visibilityStage: targetStage,
          visibilityRadiusKm: newRadius,
          nextExpansionAt: newNextExp,
          updatedAt: now.toISOString()
        };

        // Recalculate target NGO lists if needed
        if (d.latitude && d.longitude) {
          const freshLists = computeNgoLists(d.latitude, d.longitude, allUsers);
          updates.nearbyNgoIds = Array.from(new Set([...nearbyNgoIds, ...freshLists.nearbyNgoIds]));
          updates.expandedNgoIds = Array.from(new Set([...expandedNgoIds, ...freshLists.expandedNgoIds]));
        }

        await Donation.findByIdAndUpdate(d.id || d._id, updates);

        // Send notifications to newly eligible NGOs without duplicates
        try {
          const notifiedNgoIds = new Set((d.notifiedNgoIds || []).map(String));
          let targetNgosToNotify = [];

          if (targetStage === 'EXPANDED') {
            targetNgosToNotify = (updates.expandedNgoIds || expandedNgoIds).filter(id => !notifiedNgoIds.has(id));
          } else if (targetStage === 'ALL') {
            const allNgoIds = allUsers
              .filter(u => (u.role === 'charity' || u.role === 'ngo') && u.isActive !== false && !u.isSuspended)
              .map(u => String(u.id || u._id || u.uid));
            targetNgosToNotify = allNgoIds.filter(id => !notifiedNgoIds.has(id));
          }

          if (targetNgosToNotify.length > 0) {
            const newNotifiedList = Array.from(new Set([...Array.from(notifiedNgoIds), ...targetNgosToNotify]));
            await Donation.findByIdAndUpdate(d.id || d._id, { notifiedNgoIds: newNotifiedList });

            // Create notification records in Firestore
            for (const ngoId of targetNgosToNotify) {
              await db.collection('notifications').add({
                userId: ngoId,
                title: targetStage === 'EXPANDED' ? 'Expanded Surplus Alert' : 'City-Wide Surplus Alert',
                message: `Donation visibility expanded to your location: "${d.title || 'Surplus Food'}" (${d.quantity || ''})`,
                type: 'info',
                donationId: d.id || d._id,
                isRead: false,
                createdAt: now.toISOString()
              });
            }
          }
        } catch (notifErr) {
          console.warn('[VISIBILITY SERVICE WARN] Failed to dispatch stage update notifications:', notifErr.message);
        }
      }
    }
  } catch (err) {
    console.error('[VISIBILITY SERVICE ERROR] Error during visibility expansion check:', err);
  }
}

/**
 * Starts periodic visibility monitoring interval.
 */
export function startVisibilityService(intervalMs = 30000) {
  if (intervalId) return;
  console.log(`[VISIBILITY SERVICE] Starting background progressive visibility scheduler (interval: ${intervalMs}ms)...`);
  intervalId = setInterval(() => {
    checkAndExpandDonationVisibility().catch(e => console.error('[VISIBILITY SERVICE UNHANDLED]', e));
  }, intervalMs);
  // Initial run
  checkAndExpandDonationVisibility().catch(e => console.error('[VISIBILITY SERVICE INITIAL]', e));
}

/**
 * Stops background visibility service.
 */
export function stopVisibilityService() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('[VISIBILITY SERVICE] Stopped background visibility scheduler.');
  }
}
