import express from 'express';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import { protect, authorize } from '../middleware/auth.js';
import { getGlobalStats, getPersonalStats } from '../services/analyticsService.js';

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
      donations = rawDonations.filter(d => d.donorId === req.user.id || d.donor === req.user.id);
    } else {
      // NGO/Charity sees Pending/available donations OR donations they claimed/accepted
      donations = rawDonations.filter(d => {
        const norm = normalizeStatus(d.status);
        return norm === 'Pending' || d.claimedBy === req.user.id;
      });
    }

    const parseSafeDate = (val) => {
      if (!val) return null;
      if (typeof val?.toDate === 'function') return val.toDate();
      if (val instanceof Date) return val;
      if (typeof val === 'object' && typeof val.seconds === 'number') return new Date(val.seconds * 1000);
      const dt = new Date(val);
      return !isNaN(dt.getTime()) ? dt : null;
    };

    // Sort by createdAt descending using JavaScript
    donations.sort((a, b) => {
      const dateA = parseSafeDate(a.createdAt)?.getTime() || 0;
      const dateB = parseSafeDate(b.createdAt)?.getTime() || 0;
      return dateB - dateA;
    });

    // Ensure donor object exists for frontend compatibility without populate()
    const formatted = donations.map(d => ({
      ...d,
      _id: d.id || d._id,
      status: normalizeStatus(d.status),
      donor: {
        _id: d.donorId || d.donor || '',
        name: d.donorName || 'Local Donor',
        address: d.pickupAddress || '',
      }
    }));

    return res.json(formatted);
  } catch (error) {
    console.error('Error fetching donations:', error);
    return res.status(500).json({ success: false, message: 'Server database fetch error', error: error.message });
  }
});

// @desc    Create a new donation
// @route   POST /api/donations
// @access  Private (Donor only)
router.post('/', protect, authorize('donor'), async (req, res) => {
  const { title, description, foodType, quantity, predictedSurplus, expiryTime, pickupAddress, latitude, longitude } = req.body;

  let resolvedAddress = pickupAddress;
  if (!resolvedAddress && req.user && req.user.address) {
    resolvedAddress = req.user.address;
  }
  if (!resolvedAddress) {
    resolvedAddress = 'Default Donor Location';
  }

  try {
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Title is required.' });
    }

    const numericQty = parseFloat(quantity);
    if (isNaN(numericQty) || numericQty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be a positive number.' });
    }

    if (expiryTime && new Date(expiryTime) <= new Date()) {
      return res.status(400).json({ success: false, message: 'Expiry time must be in the future.' });
    }

    // Validation to prevent quantity anomalies
    if (predictedSurplus && quantity) {
      const p = parseFloat(predictedSurplus);
      const q = parseFloat(String(quantity).match(/(\d+(\.\d+)?)/)?.[0] || 0);
      if (!isNaN(p) && !isNaN(q) && q > p) {
        return res.status(400).json({ success: false, message: 'Quantity cannot exceed predicted surplus or food prepared.' });
      }
      if (!isNaN(p) && p < 0) {
        return res.status(400).json({ success: false, message: 'Predicted surplus cannot be negative.' });
      }
    }

    const nowIso = new Date().toISOString();
    const rawDonationData = {
      title: title.trim(),
      description: description || '',
      foodType: foodType ? foodType.toLowerCase().trim() : 'produce',
      quantity: String(quantity),
      predictedSurplus: predictedSurplus ? String(predictedSurplus) : '',
      pickupAddress: resolvedAddress,
      latitude: latitude ? Number(latitude) : 17.4129,
      longitude: longitude ? Number(longitude) : 78.4452,
      expiryTime: expiryTime ? new Date(expiryTime).toISOString() : new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'Pending',
      donorId: req.user?.id || req.user?._id || '',
      donorName: req.user?.name || 'Donor',
      donorEmail: req.user?.email || '',
      claimedBy: null,
      assignedNgoId: null,
      completedAt: null,
      imageUrl: req.body?.imageUrl || '',
      donor: req.user?.id || req.user?._id || '',
    };

    // Sanitize to remove any undefined fields before Firestore write
    const donationData = {};
    Object.keys(rawDonationData).forEach(key => {
      if (rawDonationData[key] !== undefined) {
        donationData[key] = rawDonationData[key];
      }
    });

    const donation = await Donation.create(donationData);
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
// @route   GET /api/donations/stats/weekly
// @access  Private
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
      userDonations = allDonations.filter(d => {
        const dId = extractId(d.donorId) || extractId(d.donor);
        return dId === userId;
      });
    } else if (userRole === 'charity' || userRole === 'ngo') {
      userDonations = allDonations.filter(d => {
        const ngoId = extractId(d.assignedNgoId) || extractId(d.claimedBy);
        return ngoId === userId;
      });
    }

    const weeklyDonationsList = userDonations.filter(d => new Date(d.createdAt || 0) >= weekAgo);
    const weeklyDonations = weeklyDonationsList.length;

    const weeklySuccessful = weeklyDonationsList.filter(d => {
      const norm = normalizeStatus(d.status);
      return norm === 'Accepted' || norm === 'Completed';
    }).length;

    const efficiency = weeklyDonations > 0 ? Math.round((weeklySuccessful / weeklyDonations) * 100) : 0;
    
    // Transparent AI-Assisted Prediction Logic based on real data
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

// @desc    Get dashboard metrics & impact statistics (Personal)
// @route   GET /api/donations/stats
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const personalStats = await getPersonalStats(req.user.id, req.user.role);
    return res.json(personalStats);
  } catch (error) {
    console.error('Error fetching personal stats:', error);
    return res.status(500).json({ success: false, message: 'Server stats calculation error', error: error.message });
  }
});

// @desc    Get public analytics & impact stats
// @route   GET /api/donations/public-stats
// @access  Public
router.get('/public-stats', async (req, res) => {
  try {
    const globalStats = await getGlobalStats();
    const donations = await Donation.find();
    const now = new Date();

    let efficiencyDays = [];
    for (let i = 6; i >= 0; i--) {
      const dStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
      const dayDonations = donations.filter(d => {
        const dt = new Date(d.createdAt || 0);
        return dt >= dStart && dt < dEnd;
      });
      const dayClaimed = dayDonations.filter(d => {
        const norm = normalizeStatus(d.status);
        return norm === 'Accepted' || norm === 'Completed';
      });
      const eff = dayDonations.length > 0 ? Math.round((dayClaimed.length / dayDonations.length) * 100) : 0;
      efficiencyDays.push(eff);
    }

    // Filter available/Pending donations for liveFeed, sort desc, limit to 5 using slice
    const liveFeed = donations
      .filter(d => normalizeStatus(d.status) === 'Pending')
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5)
      .map(d => ({
        ...d,
        _id: d.id || d._id,
        donor: {
          name: d.donorName || 'Local Donor',
          organization: d.donorName || 'Local Donor',
          address: d.pickupAddress || ''
        }
      }));

    return res.json({
      totalMealsSaved: globalStats.totalMeals,
      redistributionRate: globalStats.redistributionRate,
      activePartners: globalStats.activePartners,
      co2Offset: globalStats.co2PreventedKg,
      treesPlanted: globalStats.treesPlanted,
      carMilesSaved: globalStats.carMilesSaved,
      foodTypeBreakdown: globalStats.foodTypeBreakdown,
      liveFeed,
      efficiencyDays,
    });
  } catch (error) {
    console.error('Error fetching public stats:', error);
    return res.status(500).json({ success: false, message: 'Server error computing public stats', error: error.message });
  }
});

// @desc    Claim a donation
// @route   PUT /api/donations/:id/claim
// @access  Private (Charity only)
router.put('/:id/claim', protect, authorize('charity'), async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }

    const currentStatus = normalizeStatus(donation.status);
    if (currentStatus !== 'Pending') {
      return res.status(400).json({ success: false, message: 'This food item has already been claimed' });
    }

    const nowIso = new Date().toISOString();
    const updated = await Donation.findByIdAndUpdate(req.params.id, {
      status: 'Accepted',
      claimedBy: req.user.id,
      updatedAt: nowIso
    });

    const result = {
      ...updated,
      _id: updated.id,
      status: 'Accepted',
      claimedBy: req.user.id,
    };

    return res.json({ success: true, donation: result });
  } catch (error) {
    console.error('Error claiming donation:', error);
    return res.status(500).json({ success: false, message: 'Server database update error', error: error.message });
  }
});

// @desc    Reject / release a claimed donation
// @route   PUT /api/donations/:id/reject
// @access  Private (Charity only)
router.put('/:id/reject', protect, authorize('charity'), async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation listing not found' });
    }
    const nowIso = new Date().toISOString();
    const updated = await Donation.findByIdAndUpdate(req.params.id, {
      status: 'Pending',
      claimedBy: null,
      assignedNgoId: null,
      updatedAt: nowIso
    });
    return res.json({ success: true, message: 'Donation rejected and released back to feed' });
  } catch (error) {
    console.error('Error rejecting donation:', error);
    return res.status(500).json({ success: false, message: 'Server database update error', error: error.message });
  }
});

// @desc    Update status of a donation
// @route   PUT /api/donations/:id/status
// @access  Private
router.put('/:id/status', protect, async (req, res) => {
  const { status } = req.body;
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation not found' });
    }

    const donorId = String(donation.donorId || donation.donor || '');
    const claimedBy = String(donation.claimedBy || '');
    const userId = String(req.user.id || '');

    const isDonor = donorId === userId;
    const isClaimingCharity = claimedBy === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isDonor && !isClaimingCharity && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this listing' });
    }

    const targetStatus = normalizeStatus(status);
    const nowIso = new Date().toISOString();

    const updated = await Donation.findByIdAndUpdate(req.params.id, {
      status: targetStatus,
      updatedAt: nowIso
    });

    const result = {
      ...updated,
      _id: updated.id,
      status: targetStatus
    };

    return res.json({ success: true, donation: result });
  } catch (error) {
    console.error('Error updating donation status:', error);
    return res.status(500).json({ success: false, message: 'Server database update error', error: error.message });
  }
});

// @desc    Delete a donation (donor: own only | admin: any)
// @route   DELETE /api/donations/:id
// @access  Private
router.delete('/:id', protect, async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation not found' });
    }

    const donorId = String(donation.donorId || donation.donor || '');
    const userId = String(req.user.id || '');
    const isDonorOwner = donorId === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isDonorOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this donation' });
    }

    await Donation.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Donation deleted successfully' });
  } catch (error) {
    console.error('Error deleting donation:', error);
    return res.status(500).json({ success: false, message: 'Server error deleting donation', error: error.message });
  }
});

export default router;

