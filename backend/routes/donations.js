import express from 'express';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import db from '../config/db.js';
import { protect, authorize } from '../middleware/auth.js';
import { getGlobalStats, getPersonalStats } from '../services/analyticsService.js';
import { initializeExclusiveRouting, isDonationVisibleToNgo, ROUTING_CONFIG, toFirestoreTimestamp, parseSafeDate } from '../config/routingConfig.js';

const router = express.Router();

// Helper to normalize status values to standardized enum
const normalizeStatus = (rawStatus) => {
  if (!rawStatus) return 'Pending';
  const s = String(rawStatus).trim();
  if (['available', 'Pending', 'Posted', 'AI Verified'].includes(s)) return 'Pending';
  if (['claimed', 'Accepted', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(s)) return 'Accepted';
  if (['completed', 'Completed', 'Delivered'].includes(s)) return 'Completed';
  if (['expired', 'Cancelled', 'rejected'].includes(s)) return 'Cancelled';
  return s;
};

// @desc    Get all active donations
// @route   GET /api/donations
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const rawDonations = await Donation.find();
    let donations = [];

    if (req.user.role === 'donor') {
      donations = rawDonations.filter(d => {
        const dId = d.donorId || d.donor?._id || d.donor?.id || d.donor;
        return String(dId) === String(req.user.id || req.user._id);
      });
    } else if (req.user.role === 'charity' || req.user.role === 'ngo') {
      const currentNgoId = String(req.user.id || req.user._id || req.user.uid || '');
      const ngoLat = req.user.latitude ?? req.user.location?.latitude;
      const ngoLng = req.user.longitude ?? req.user.location?.longitude;

      donations = rawDonations.filter(d => {
        return isDonationVisibleToNgo(d, currentNgoId, ngoLat, ngoLng);
      });
    } else {
      // Admin sees all
      donations = rawDonations;
    }

    const formattedDonations = donations.map(d => {
      const donorName = d.donorName || d.donor?.name || d.donor?.displayName || 'Anonymous Donor';
      const donorOrg = d.donorOrganization || d.donor?.organization || 'Individual Donor';
      const donorAddress = d.pickupAddress || d.donor?.address || 'Pickup address provided upon claim';
      const foodType = d.foodType ? d.foodType.toLowerCase() : 'produce';

      return {
        ...d,
        _id: d.id || d._id,
        donorName,
        donorOrganization: donorOrg,
        pickupAddress: donorAddress,
        foodType,
        quantity: d.quantity || '1',
        donor: {
          _id: d.donorId || d.donor?._id || d.donor || '',
          name: donorName,
          organization: donorOrg,
          address: donorAddress
        }
      };
    });

    return res.json(formattedDonations);
  } catch (error) {
    console.error('Error fetching donations:', error);
    return res.status(500).json({ success: false, message: 'Server database query error', error: error.message });
  }
});

// @desc    Get single donation by ID
// @route   GET /api/donations/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }

    if (req.user.role === 'charity' || req.user.role === 'ngo') {
      const currentNgoId = String(req.user.id || req.user._id || req.user.uid || '');
      if (!isDonationVisibleToNgo(donation, currentNgoId)) {
        return res.status(403).json({ success: false, message: 'Donation is not visible or available for your NGO.' });
      }
    }

    return res.json({
      ...donation,
      _id: donation.id || donation._id,
      donorName: donation.donorName || 'Anonymous Donor',
      pickupAddress: donation.pickupAddress || 'Address on file'
    });
  } catch (error) {
    console.error('Error fetching single donation:', error);
    return res.status(500).json({ success: false, message: 'Server database lookup error' });
  }
});

// @desc    Create a new donation
// @route   POST /api/donations
// @access  Private (Donor only)
router.post('/', protect, authorize('donor'), async (req, res) => {
  try {
    const {
      title,
      description,
      foodType,
      quantity,
      predictedSurplus,
      pickupAddress,
      latitude,
      longitude,
      expiryTime
    } = req.body;

    if (!title || !quantity) {
      return res.status(400).json({ success: false, message: 'Please provide donation title and quantity' });
    }

    const nowIso = new Date().toISOString();
    const resolvedAddress = pickupAddress || req.user?.address || 'Location on map';
    const donationLat = latitude ? Number(latitude) : (req.user?.latitude || 17.4129);
    const donationLng = longitude ? Number(longitude) : (req.user?.longitude || 78.4452);

    const allUsers = await User.find();

    const tempDoc = {
      title: title.trim(),
      foodType: foodType ? foodType.toLowerCase().trim() : 'produce',
      quantity: String(quantity),
      latitude: donationLat,
      longitude: donationLng
    };

    const routingInfo = initializeExclusiveRouting(tempDoc, allUsers);

    const rawDonationData = {
      title: title.trim(),
      description: description || '',
      foodType: foodType ? foodType.toLowerCase().trim() : 'produce',
      quantity: String(quantity),
      predictedSurplus: predictedSurplus ? String(predictedSurplus) : '',
      pickupAddress: resolvedAddress,
      latitude: donationLat,
      longitude: donationLng,
      expiryTime: expiryTime ? new Date(expiryTime).toISOString() : new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'Pending',
      donorId: req.user?.id || req.user?._id || '',
      donorName: req.user?.name || 'Donor',
      donorEmail: req.user?.email || '',
      claimedBy: null,
      assignedNgoId: routingInfo.assignedNgoId || null,
      completedAt: null,
      imageUrl: req.body?.imageUrl || '',
      donor: req.user?.id || req.user?._id || '',
      ...routingInfo
    };

    // Sanitize undefined fields
    const donationData = {};
    Object.keys(rawDonationData).forEach(key => {
      if (rawDonationData[key] !== undefined) {
        donationData[key] = rawDonationData[key];
      }
    });

    if (donationData.imageUrl && (donationData.imageUrl.startsWith('data:image/') || donationData.imageUrl.length > 2048)) {
      console.warn('[BACKEND SANITIZER WARN] Base64 string detected for imageUrl. Stripping base64 string.');
      donationData.imageUrl = '';
    }

    const donation = await Donation.create(donationData);

    // Notifications: Send ONLY to selected best NGO during EXCLUSIVE stage
    try {
      if (routingInfo.routingStage === 'EXCLUSIVE' && routingInfo.assignedNgoId) {
        await db.collection('notifications').add({
          userId: routingInfo.assignedNgoId,
          title: '🎯 Exclusive Priority Surplus Food Opportunity',
          message: `${rawDonationData.donorName} matched a high-priority surplus donation to your NGO: "${rawDonationData.title}" (${rawDonationData.quantity})`,
          type: 'info',
          donationId: donation.id,
          isRead: false,
          createdAt: nowIso
        });
      } else if (routingInfo.routingStage === 'OPEN') {
        const allNgos = allUsers.filter(u => (u.role === 'charity' || u.role === 'ngo') && u.isActive !== false);
        for (const ngo of allNgos) {
          const ngoUid = String(ngo.id || ngo._id || ngo.uid);
          await db.collection('notifications').add({
            userId: ngoUid,
            title: '🌐 New Surplus Food Donation Open',
            message: `New surplus food donation open to all partners: "${rawDonationData.title}" (${rawDonationData.quantity})`,
            type: 'info',
            donationId: donation.id,
            isRead: false,
            createdAt: nowIso
          });
        }
      }
    } catch (notifErr) {
      console.warn('Failed to dispatch initial routing notifications:', notifErr);
    }

    const result = {
      ...donation,
      _id: donation.id,
      donor: {
        _id: req.user?.id || req.user?._id || '',
        name: req.user?.name || 'Donor',
        address: resolvedAddress,
      }
    };

    return res.status(201).json({ success: true, donation: result });
  } catch (error) {
    console.error('Error creating donation:', error);
    return res.status(500).json({ success: false, message: 'Server database write error', error: error.message });
  }
});

// @desc    Get weekly AI intelligence stats
router.get('/stats/weekly', protect, async (req, res) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const allDonations = await Donation.find();

    const extractId = (val) => {
      if (!val) return '';
      if (typeof val === 'string') return val;
      if (typeof val === 'object') return val._id || val.id || val.uid || '';
      return String(val);
    };

    const userId = extractId(req.user?.id || req.user?._id);
    const userRole = req.user?.role;

    let userDonations = allDonations;
    if (userRole === 'donor') {
      userDonations = allDonations.filter(d => extractId(d.donorId) === userId || extractId(d.donor) === userId);
    } else if (userRole === 'charity' || userRole === 'ngo') {
      userDonations = allDonations.filter(d => extractId(d.assignedNgoId) === userId || extractId(d.claimedBy) === userId);
    }

    const weeklyDonationsList = userDonations.filter(d => new Date(d.createdAt || 0) >= weekAgo);
    const weeklyDonations = weeklyDonationsList.length;

    const weeklySuccessful = weeklyDonationsList.filter(d => {
      const norm = normalizeStatus(d.status);
      return norm === 'Accepted' || norm === 'Completed';
    }).length;

    const efficiency = weeklyDonations > 0 ? Math.round((weeklySuccessful / weeklyDonations) * 100) : 0;
    const baseConfidence = 70;
    const aiConfidence = weeklyDonations > 0 ? Math.min(99, baseConfidence + (efficiency * 0.2) + (weeklySuccessful * 0.5)) : 0;
    const avgPickupTimeMinutes = Math.max(10, 45 - (efficiency * 0.3));

    return res.json({
      weeklyDonations,
      weeklySuccessful,
      efficiency,
      aiConfidence: Math.round(aiConfidence),
      responseRate: efficiency,
      avgPickupTime: `${Math.round(avgPickupTimeMinutes)} min`,
      successProbability: Math.min(99, efficiency + (weeklySuccessful > 5 ? 10 : 0))
    });
  } catch (error) {
    console.error('Error fetching weekly stats:', error);
    return res.status(500).json({ success: false, message: 'Weekly stats error', error: error.message });
  }
});

// @desc    Get dashboard metrics & impact statistics
router.get('/stats', protect, async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    const userRole = req.user.role;

    if (userRole === 'admin') {
      const stats = await getGlobalStats();
      return res.json(stats);
    }

    const stats = await getPersonalStats(userId, userRole);
    return res.json(stats);
  } catch (error) {
    console.error('Error fetching donation stats:', error);
    return res.status(500).json({ success: false, message: 'Failed to calculate impact statistics', error: error.message });
  }
});

// @desc    Claim / Accept a donation
// @route   PUT /api/donations/:id/claim
// @access  Private (Charity/NGO only)
router.put('/:id/claim', protect, authorize('charity'), async (req, res) => {
  try {
    const donationId = req.params.id;
    const ngoId = String(req.user.id || req.user._id || req.user.uid || '');
    const nowIso = new Date().toISOString();

    let updatedDonation = null;
    let claimSuccess = false;

    // Execute atomic Firestore transaction
    try {
      await db.runTransaction(async (transaction) => {
        const docRef = db.collection('donations').doc(donationId);
        const docSnap = await transaction.get(docRef);

        if (!docSnap.exists) {
          throw new Error('Donation listing not found');
        }

        const data = docSnap.data();
        const currentStatus = normalizeStatus(data.status);
        if (currentStatus !== 'Pending') {
          throw new Error('Donation already accepted by another NGO.');
        }

        const currentStage = (data.routingStage || data.visibilityStage || 'OPEN').toUpperCase();
        const assignedNgoId = String(data.assignedNgoId || '');
        const rejectedNgoIds = (data.rejectedNgoIds || []).map(String);

        if (currentStage === 'EXCLUSIVE' && assignedNgoId && assignedNgoId !== ngoId) {
          // Check if exclusive window expired
          const expiresDate = parseSafeDate(data.routingExpiresAt || data.nextExpansionAt);
          if (!expiresDate || expiresDate > new Date()) {
            throw new Error('Donation is currently reserved exclusively for another NGO.');
          }
        }

        if (rejectedNgoIds.includes(ngoId)) {
          throw new Error('Your NGO has previously rejected this donation.');
        }

        const updates = {
          status: 'Accepted',
          claimedBy: ngoId,
          assignedNgoId: ngoId,
          acceptedNgoId: ngoId,
          routingStage: 'COMPLETED',
          visibilityStage: 'ALL',
          routingExpiresAt: null,
          nextExpansionAt: null,
          acceptedAt: nowIso,
          updatedAt: nowIso
        };

        transaction.update(docRef, updates);
        updatedDonation = { id: donationId, _id: donationId, ...data, ...updates };
        claimSuccess = true;
      });
    } catch (txErr) {
      if (txErr.message.includes('already accepted') || txErr.message.includes('reserved exclusively') || txErr.message.includes('not found')) {
        return res.status(400).json({ success: false, message: txErr.message });
      }
      console.warn('[TRANSACTION WARN] Firestore transaction fallback:', txErr.message);

      const donation = await Donation.findById(donationId);
      if (!donation) return res.status(404).json({ success: false, message: 'Donation listing not found' });
      if (normalizeStatus(donation.status) !== 'Pending') {
        return res.status(400).json({ success: false, message: 'Donation already accepted by another NGO.' });
      }

      updatedDonation = await Donation.findByIdAndUpdate(donationId, {
        status: 'Accepted',
        claimedBy: ngoId,
        assignedNgoId: ngoId,
        acceptedNgoId: ngoId,
        routingStage: 'COMPLETED',
        visibilityStage: 'ALL',
        routingExpiresAt: null,
        nextExpansionAt: null,
        acceptedAt: nowIso,
        updatedAt: nowIso
      });
      claimSuccess = true;
    }

    if (claimSuccess) {
      return res.json({ success: true, donation: updatedDonation });
    }
    return res.status(400).json({ success: false, message: 'Could not accept donation' });
  } catch (error) {
    console.error('Error claiming donation:', error);
    return res.status(500).json({ success: false, message: 'Server database update error', error: error.message });
  }
});

// @desc    Reject / release a donation
// @route   PUT /api/donations/:id/reject
// @access  Private (Charity only)
router.put('/:id/reject', protect, authorize('charity'), async (req, res) => {
  try {
    const donationId = req.params.id;
    const ngoId = String(req.user.id || req.user._id || req.user.uid || '');
    const donation = await Donation.findById(donationId);

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }

    const nowIso = new Date().toISOString();
    const existingRejected = (donation.rejectedNgoIds || []).map(String);
    const updatedRejected = Array.from(new Set([...existingRejected, ngoId]));

    // Single NGO rejection immediately transitions stage to OPEN for all eligible NGOs
    const updates = {
      status: 'Pending',
      claimedBy: null,
      assignedNgoId: '',
      acceptedNgoId: null,
      rejectedNgoIds: updatedRejected,
      routingStage: 'OPEN',
      visibilityStage: 'ALL',
      visibilityRadiusKm: 999999,
      routingExpiresAt: null,
      nextExpansionAt: null,
      releasedAt: nowIso,
      updatedAt: nowIso
    };

    const updated = await Donation.findByIdAndUpdate(donationId, updates);

    // Notify all eligible active NGOs that donation is now open
    try {
      const allUsers = await User.find();
      const eligibleNgos = allUsers.filter(u => {
        const role = (u.role || '').toLowerCase();
        return (role === 'charity' || role === 'ngo') && u.isActive !== false && !u.isSuspended;
      });

      for (const ngo of eligibleNgos) {
        const targetId = String(ngo.id || ngo._id || ngo.uid);
        if (targetId !== ngoId) {
          await db.collection('notifications').add({
            userId: targetId,
            title: '🌐 Donation Open to All NGOs',
            message: `Surplus food donation released and open to all partners: "${donation.title || 'Surplus Food'}" (${donation.quantity || ''})`,
            type: 'info',
            donationId: donationId,
            isRead: false,
            createdAt: nowIso
          });
        }
      }
    } catch (notifErr) {
      console.warn('Failed to dispatch rejection release notifications:', notifErr);
    }

    return res.json({ success: true, message: 'Donation released and opened to all eligible NGOs.', donation: updated });
  } catch (error) {
    console.error('Error rejecting donation:', error);
    return res.status(500).json({ success: false, message: 'Server error updating donation status' });
  }
});

// @desc    Update donation status (Complete/Cancel)
// @route   PUT /api/donations/:id/status
// @access  Private
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required' });
    }

    const normStatus = normalizeStatus(status);
    const updates = {
      status: normStatus,
      updatedAt: new Date().toISOString()
    };

    if (normStatus === 'Completed') {
      updates.completedAt = new Date().toISOString();
      updates.routingStage = 'COMPLETED';
    }

    const donation = await Donation.findByIdAndUpdate(req.params.id, updates);

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }

    return res.json({ success: true, donation });
  } catch (error) {
    console.error('Error updating donation status:', error);
    return res.status(500).json({ success: false, message: 'Server status update error' });
  }
});

// @desc    Delete donation
// @route   DELETE /api/donations/:id
// @access  Private (Donor owner or Admin)
router.delete('/:id', protect, async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }

    const isOwner = String(donation.donorId || donation.donor) === String(req.user.id || req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this donation' });
    }

    await Donation.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Donation deleted successfully' });
  } catch (error) {
    console.error('Error deleting donation:', error);
    return res.status(500).json({ success: false, message: 'Server deletion error' });
  }
});

export default router;
