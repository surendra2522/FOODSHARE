import db from '../config/db.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import { parseSafeDate } from '../config/routingConfig.js';

let intervalId = null;

/**
 * Periodically checks EXCLUSIVE donations and releases expired ones to OPEN stage.
 */
export async function checkAndReleaseExpiredRouting() {
  try {
    const allUsers = await User.find();
    const donations = await Donation.find({ status: 'Pending' });

    const now = new Date();
    const nowMs = now.getTime();

    for (const d of donations) {
      if (d.status !== 'Pending' || d.deleted) continue;

      const stage = (d.routingStage || d.visibilityStage || 'OPEN').toUpperCase();
      if (stage !== 'EXCLUSIVE') continue;

      const expiresDate = parseSafeDate(d.routingExpiresAt || d.nextExpansionAt);
      const expiresAtMs = expiresDate ? expiresDate.getTime() : 0;
      const isExpired = expiresAtMs > 0 && expiresAtMs <= nowMs;

      if (isExpired) {
        console.log(`[ROUTING SERVICE] Exclusive timeout expired for donation ${d.id || d._id}. Releasing to OPEN stage.`);

        const updates = {
          routingStage: 'OPEN',
          visibilityStage: 'ALL',
          visibilityRadiusKm: 999999,
          routingExpiresAt: null,
          nextExpansionAt: null,
          releasedAt: now.toISOString(),
          updatedAt: now.toISOString()
        };

        await Donation.findByIdAndUpdate(d.id || d._id, updates);

        // Notify all eligible active NGOs that donation is now open
        try {
          const notifiedSet = new Set((d.notifiedNgoIds || []).map(String));
          const eligibleNgos = allUsers.filter(u => {
            const role = (u.role || '').toLowerCase();
            return (role === 'charity' || role === 'ngo') && u.isActive !== false && !u.isSuspended;
          });

          const ngosToNotify = eligibleNgos
            .map(u => String(u.id || u._id || u.uid))
            .filter(id => !notifiedSet.has(id));

          if (ngosToNotify.length > 0) {
            const newNotifiedList = Array.from(new Set([...Array.from(notifiedSet), ...ngosToNotify]));
            await Donation.findByIdAndUpdate(d.id || d._id, { notifiedNgoIds: newNotifiedList });

            for (const ngoId of ngosToNotify) {
              await db.collection('notifications').add({
                userId: ngoId,
                title: '🌐 Donation Open to All NGOs',
                message: `Surplus food donation is now open to all partners: "${d.title || 'Surplus Food'}" (${d.quantity || ''})`,
                type: 'info',
                donationId: d.id || d._id,
                isRead: false,
                createdAt: now.toISOString()
              });
            }
          }
        } catch (notifErr) {
          console.warn('[ROUTING SERVICE WARN] Failed to dispatch release notifications:', notifErr.message);
        }
      }
    }
  } catch (err) {
    console.error('[ROUTING SERVICE ERROR] Error checking exclusive routing expiration:', err);
  }
}

/**
 * Starts background routing monitor.
 */
export function startRoutingService(intervalMs = 30000) {
  if (intervalId) return;
  console.log(`[ROUTING SERVICE] Starting Exclusive Best-NGO-First routing scheduler (interval: ${intervalMs}ms)...`);
  intervalId = setInterval(() => {
    checkAndReleaseExpiredRouting().catch(e => console.error('[ROUTING SERVICE UNHANDLED]', e));
  }, intervalMs);
  // Initial run
  checkAndReleaseExpiredRouting().catch(e => console.error('[ROUTING SERVICE INITIAL]', e));
}

/**
 * Stops background routing monitor.
 */
export function stopRoutingService() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('[ROUTING SERVICE] Stopped background routing scheduler.');
  }
}
