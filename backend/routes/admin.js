import express from 'express';
import PDFDocument from 'pdfkit';
import db from '../config/db.js';
import User from '../models/User.js';
import Donation from '../models/Donation.js';
import Announcement from '../models/Announcement.js';
import { protect, authorize } from '../middleware/auth.js';
import { getGlobalStats, calculateImpact } from '../services/analyticsService.js';

const router = express.Router();

// --- PUBLIC ROUTE FOR ANNOUNCEMENTS ---
router.get('/announcements/public', async (req, res) => {
  try {
    const announcements = await Announcement.find();
    const users = await User.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const parseSafeDate = (val) => {
      if (!val) return null;
      if (typeof val?.toDate === 'function') return val.toDate();
      if (val instanceof Date) return val;
      if (typeof val === 'object' && typeof val.seconds === 'number') return new Date(val.seconds * 1000);
      const dt = new Date(val);
      return !isNaN(dt.getTime()) ? dt : null;
    };

    const formatted = announcements.map(a => {
      const creator = userMap.get(String(a.createdBy || ''));
      return {
        ...a,
        createdBy: creator ? { name: creator.name, email: creator.email } : { name: 'Admin' }
      };
    })
    .sort((a, b) => {
      const dateA = parseSafeDate(a.createdAt)?.getTime() || 0;
      const dateB = parseSafeDate(b.createdAt)?.getTime() || 0;
      return dateB - dateA;
    })
    .slice(0, 10);

    res.json(formatted);
  } catch (error) {
    console.error('[DATABASE ERROR] Failed to fetch public announcements:', error);
    res.status(500).json([]);
  }
});

// Apply protect & admin authorize middleware to ALL subsequent routes in this file
router.use(protect);
router.use(authorize('admin'));

// --- USER MANAGEMENT ---

// @desc    Get all users (with optional query filter and search)
// @route   GET /api/admin/users
router.get('/users', async (req, res) => {
  const { search, role } = req.query;
  try {
    let users = await User.find();
    if (role && role !== 'all') {
      users = users.filter(u => u.role === role);
    }
    if (search) {
      const s = search.toLowerCase();
      users = users.filter(u =>
        (u.name && u.name.toLowerCase().includes(s)) ||
        (u.email && u.email.toLowerCase().includes(s)) ||
        (u.organization && u.organization.toLowerCase().includes(s))
      );
    }
    const sanitized = users.map(u => {
      const { password, ...rest } = u;
      return rest;
    });
    res.json(sanitized);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching users', error: error.message });
  }
});

// @desc    Update user status and roles
// @route   PUT /api/admin/users/:id
router.put('/users/:id', async (req, res) => {
  const updateData = req.body;
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (updateData.isSuspended) {
      updateData.isActive = false;
    }

    const updated = await User.findByIdAndUpdate(req.params.id, updateData);
    res.json({ success: true, user: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating user', error: error.message });
  }
});

// @desc    Delete a user
// @route   DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const currentAdminId = String(req.user.id || req.user._id || '');
    const targetUserId = String(user.id || user._id || '');
    if (currentAdminId === targetUserId) {
      return res.status(400).json({ message: 'Admins cannot delete themselves' });
    }
    await db.collection('users').doc(req.params.id).delete();
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error deleting user', error: error.message });
  }
});

// --- DONATION MANAGEMENT ---

// @desc    Get all donations
// @route   GET /api/admin/donations
router.get('/donations', async (req, res) => {
  try {
    const donations = await Donation.find();
    const users = await User.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const formatted = donations.map(d => {
      const donorObj = userMap.get(String(d.donorId || d.donor || ''));
      const claimedObj = userMap.get(String(d.claimedBy || d.assignedNgoId || ''));
      return {
        ...d,
        donor: donorObj ? { _id: donorObj.id || donorObj._id, name: donorObj.name, email: donorObj.email, organization: donorObj.organization } : null,
        claimedBy: claimedObj ? { _id: claimedObj.id || claimedObj._id, name: claimedObj.name, email: claimedObj.email, organization: claimedObj.organization } : null
      };
    }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching donations', error: error.message });
  }
});

// @desc    Update a donation's status
// @route   PUT /api/admin/donations/:id/status
router.put('/donations/:id/status', async (req, res) => {
  const { status } = req.body;
  try {
    const updated = await Donation.findByIdAndUpdate(req.params.id, { status, updatedAt: new Date().toISOString() });
    if (!updated) {
      return res.status(404).json({ message: 'Donation not found' });
    }
    res.json({ success: true, donation: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating donation status', error: error.message });
  }
});

// @desc    Flag expired donations dynamically
// @route   POST /api/admin/donations/flag-expired
router.post('/donations/flag-expired', async (req, res) => {
  try {
    const now = new Date();
    const donations = await Donation.find();
    let modifiedCount = 0;
    for (const d of donations) {
      if (d.status === 'available' && d.expiryTime && new Date(d.expiryTime) < now) {
        await Donation.findByIdAndUpdate(d.id || d._id, { status: 'expired', updatedAt: now.toISOString() });
        modifiedCount++;
      }
    }
    res.json({ 
      success: true, 
      message: `Successfully flagged ${modifiedCount} expired donations.`,
      modifiedCount 
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error flagging expired donations', error: error.message });
  }
});

// @desc    Delete a donation listing
// @route   DELETE /api/admin/donations/:id
router.delete('/donations/:id', async (req, res) => {
  try {
    await Donation.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Donation listing deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error deleting donation', error: error.message });
  }
});

// --- CLAIM/REQUESTS MANAGEMENT ---

// @desc    Get all claimed request matches
// @route   GET /api/admin/requests
router.get('/requests', async (req, res) => {
  try {
    const donations = await Donation.find();
    const requests = donations.filter(d => ['claimed', 'Accepted', 'NGO Accepted', 'Completed', 'completed', 'Delivered'].includes(d.status));
    const users = await User.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const formatted = requests.map(d => {
      const donorObj = userMap.get(String(d.donorId || d.donor || ''));
      const claimedObj = userMap.get(String(d.claimedBy || d.assignedNgoId || ''));
      return {
        ...d,
        donor: donorObj ? { _id: donorObj.id || donorObj._id, name: donorObj.name, email: donorObj.email, organization: donorObj.organization } : null,
        claimedBy: claimedObj ? { _id: claimedObj.id || claimedObj._id, name: claimedObj.name, email: claimedObj.email, organization: claimedObj.organization } : null
      };
    }).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching requests', error: error.message });
  }
});

// @desc    Cancel a claim (reset status to available)
// @route   PUT /api/admin/requests/:id/cancel
router.put('/requests/:id/cancel', async (req, res) => {
  try {
    const updated = await Donation.findByIdAndUpdate(req.params.id, {
      status: 'Pending',
      claimedBy: null,
      assignedNgoId: null,
      updatedAt: new Date().toISOString()
    });
    res.json({ success: true, donation: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error updating request', error: error.message });
  }
});

// --- NOTIFICATION & ANNOUNCEMENT MANAGEMENT ---

// @desc    Get all announcements (admin panel)
// @route   GET /api/admin/announcements
router.get('/announcements', async (req, res) => {
  try {
    const list = await Announcement.find();
    const users = await User.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const formatted = list.map(a => {
      const creator = userMap.get(String(a.createdBy || ''));
      return {
        ...a,
        createdBy: creator ? { name: creator.name, email: creator.email } : { name: 'Admin' }
      };
    }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching announcements', error: error.message });
  }
});

// @desc    Create a new announcement
// @route   POST /api/admin/announcements
router.post('/announcements', async (req, res) => {
  const { title, content, type, targetAudience } = req.body;
  try {
    const announcement = await Announcement.create({
      title,
      content,
      type: type || 'info',
      targetAudience: targetAudience || 'all',
      createdBy: String(req.user.id || req.user._id || ''),
    });
    res.status(201).json({ success: true, announcement });
  } catch (error) {
    res.status(500).json({ message: 'Server error creating announcement', error: error.message });
  }
});

// @desc    Delete an announcement
// @route   DELETE /api/admin/announcements/:id
router.delete('/announcements/:id', async (req, res) => {
  try {
    await db.collection('announcements').doc(req.params.id).delete();
    res.json({ success: true, message: 'Announcement deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error deleting announcement', error: error.message });
  }
});

// --- ANALYTICS AND REPORTS ---

// @desc    Get aggregated stats and charts data for Admin Dashboard
// @route   GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const users = await User.find();
    const donations = await Donation.find();

    const totalUsers = users.length;
    const donorCount = users.filter(u => u.role === 'donor').length;
    const charityCount = users.filter(u => u.role === 'charity' || u.role === 'ngo').length;
    const adminCount = users.filter(u => u.role === 'admin').length;

    const availableDonations = donations.filter(d => ['available', 'Pending', 'pending', 'Posted', 'AI Verified'].includes(d.status)).length;
    const claimedDonations = donations.filter(d => ['claimed', 'Accepted', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status)).length;
    const completedDonations = donations.filter(d => ['completed', 'Completed', 'Delivered'].includes(d.status)).length;
    const expiredDonations = donations.filter(d => d.status === 'expired' || d.status === 'Cancelled').length;

    const globalStats = await getGlobalStats();

    // Generate monthly donations aggregation in JS
    const monthCounts = {};
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    donations.forEach(d => {
      if (d.createdAt) {
        const m = new Date(d.createdAt).getMonth();
        if (!isNaN(m)) {
          const monthName = months[m];
          monthCounts[monthName] = (monthCounts[monthName] || 0) + 1;
        }
      }
    });

    const monthlyDonations = Object.keys(monthCounts).map(name => ({
      name,
      donations: monthCounts[name]
    }));

    // Top Donors list
    const donorCounts = {};
    donations.forEach(d => {
      const dId = String(d.donorId || d.donor || '');
      if (dId) donorCounts[dId] = (donorCounts[dId] || 0) + 1;
    });

    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const topDonors = Object.keys(donorCounts)
      .map(id => {
        const u = userMap.get(id);
        return {
          id,
          name: u?.name || 'Anonymous Donor',
          email: u?.email || '',
          organization: u?.organization || 'Individual',
          donationsCount: donorCounts[id]
        };
      })
      .sort((a, b) => b.donationsCount - a.donationsCount)
      .slice(0, 5);

    // Most Active NGOs
    const ngoCounts = {};
    donations.forEach(d => {
      const ngoId = String(d.claimedBy || d.assignedNgoId || '');
      if (ngoId) ngoCounts[ngoId] = (ngoCounts[ngoId] || 0) + 1;
    });

    const activeNGOs = Object.keys(ngoCounts)
      .map(id => {
        const u = userMap.get(id);
        return {
          id,
          name: u?.name || 'NGO Partner',
          email: u?.email || '',
          organization: u?.organization || 'Charity Org',
          claimsCount: ngoCounts[id]
        };
      })
      .sort((a, b) => b.claimsCount - a.claimsCount)
      .slice(0, 5);

    res.json({
      users: { total: totalUsers, donors: donorCount, NGOs: charityCount, admins: adminCount },
      donations: { 
        total: globalStats.totalDonations, 
        available: availableDonations, 
        claimed: claimedDonations, 
        completed: completedDonations, 
        expired: expiredDonations,
        totalMeals: globalStats.totalMeals 
      },
      mealsShared: globalStats.totalMeals,
      co2Prevented: globalStats.co2PreventedKg,
      foodWastePrevented: globalStats.wastePreventedKg,
      monthlyDonations,
      topDonors,
      activeNGOs
    });
  } catch (error) {
    console.error('Error computing admin analytics:', error);
    res.status(500).json({ message: 'Server error computing stats', error: error.message });
  }
});

// --- SYSTEM DIAGNOSTIC MONITORING ---

// @desc    Get system diagnostic and health checks
// @route   GET /api/admin/system
// @access  Private (Admin)
router.get('/system', async (req, res) => {
  const sysUptime = process.uptime();
  const memoryUsed = process.memoryUsage();

  let dbStatus = 'Connected';
  let dbLatency = 'N/A';
  let dbLatencyRaw = 0;
  try {
    const start = Date.now();
    await db.collection('users').limit(1).get();
    dbLatencyRaw = Date.now() - start;
    dbLatency = `${dbLatencyRaw}ms`;
  } catch (err) {
    dbStatus = 'Error';
  }

  res.json({
    uptime: `${Math.floor(sysUptime / 3600)}h ${Math.floor((sysUptime % 3600) / 60)}m ${Math.floor(sysUptime % 60)}s`,
    uptimeSeconds: Math.floor(sysUptime),
    memory: {
      rss: `${Math.round(memoryUsed.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(memoryUsed.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(memoryUsed.heapUsed / 1024 / 1024)} MB`,
    },
    database: {
      status: dbStatus,
      latency: dbLatency,
      latencyMs: dbLatencyRaw,
      engine: 'Firebase Cloud Firestore',
    },
    server: {
      status: 'Healthy',
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
    },
    checkedAt: new Date().toISOString(),
  });
});

// --- EXPORT ROUTES ---

// @desc    Export System Data as CSV
// @route   GET /api/admin/export/csv
router.get('/export/csv', async (req, res) => {
  try {
    const users = await User.find();
    const totalDonors = users.filter(u => u.role === 'donor').length;
    const totalNGOs = users.filter(u => u.role === 'charity' || u.role === 'ngo').length;
    
    const donations = await Donation.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const totalDonations = donations.length;
    const impact = calculateImpact(donations);
    const mealsShared = impact.totalMeals;
    const co2Saved = impact.co2PreventedKg;

    let csvOutput = `FOODSHARE AI EXPORT REPORT\n\n`;
    csvOutput += `EXECUTIVE SUMMARY\n`;
    csvOutput += `Total Donations,${totalDonations}\n`;
    csvOutput += `Total Meals Shared,${mealsShared}\n`;
    csvOutput += `Total NGOs,${totalNGOs}\n`;
    csvOutput += `Total Donors,${totalDonors}\n`;
    csvOutput += `CO2 Saved (kg),${co2Saved}\n\n`;

    csvOutput += `DONATION HISTORY\n`;
    csvOutput += `ID,Title,Status,Donor,Claimed By,Date\n`;
    
    donations.forEach(d => {
      const donorObj = userMap.get(String(d.donorId || d.donor || ''));
      const claimedObj = userMap.get(String(d.claimedBy || d.assignedNgoId || ''));
      csvOutput += `"${d.id || d._id}","${d.title || ''}","${d.status || ''}","${donorObj ? donorObj.name : 'Unknown'}","${claimedObj ? claimedObj.name : 'None'}","${new Date(d.createdAt || 0).toLocaleDateString()}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="foodshare_report.csv"');
    res.send(csvOutput);
  } catch (error) {
    res.status(500).json({ message: 'Server error generating CSV', error: error.message });
  }
});

// @desc    Export System Data as PDF
// @route   GET /api/admin/export/pdf
router.get('/export/pdf', async (req, res) => {
  try {
    const users = await User.find();
    const totalUsers = users.length;
    const donors = users.filter(u => u.role === 'donor').length;
    const ngos = users.filter(u => u.role === 'charity' || u.role === 'ngo').length;
    
    const donations = await Donation.find();
    const userMap = new Map();
    users.forEach(u => userMap.set(String(u.id || u._id), u));

    const totalDonations = donations.length;
    const completedDonations = donations.filter(d => ['claimed', 'Accepted', 'NGO Accepted', 'Completed', 'completed', 'Delivered'].includes(d.status)).length;
    const impact = calculateImpact(donations);
    const mealsShared = impact.totalMeals;
    const co2Saved = impact.co2PreventedKg;
    const efficiency = totalDonations > 0 ? Math.round((completedDonations / totalDonations) * 100) : 0;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="foodshare_report.pdf"');

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Page 1: Executive Summary
    doc.fontSize(28).fillColor('#16A34A').text('FoodShareAI', { align: 'center' });
    doc.fontSize(16).fillColor('#64748b').text('Smart Surplus Food Redistribution', { align: 'center' });
    doc.moveDown(3);
    
    doc.fontSize(20).fillColor('#0f172a').text('Executive Summary', { underline: true });
    doc.moveDown();
    doc.fontSize(12).fillColor('#334155');
    doc.text(`Generated Date: ${new Date().toLocaleDateString()}`);
    doc.moveDown();
    doc.text(`Total Users on Platform: ${totalUsers}`);
    doc.text(`Active Donors: ${donors}`);
    doc.text(`Verified NGOs: ${ngos}`);
    doc.text(`Total Donations Created: ${totalDonations}`);
    
    // Page 2: Statistics
    doc.addPage();
    doc.fontSize(20).fillColor('#0f172a').text('Impact & Statistics', { underline: true });
    doc.moveDown();
    doc.fontSize(14).fillColor('#16A34A').text(`Meals Shared: ${mealsShared}`);
    doc.fillColor('#F97316').text(`CO2 Emissions Prevented: ${co2Saved} kg`);
    doc.fillColor('#0f172a').text(`Redistribution Efficiency: ${efficiency}%`);
    doc.moveDown(2);
    
    // Page 3: History & NGO Performance
    doc.addPage();
    doc.fontSize(20).fillColor('#0f172a').text('NGO Performance & Recent Donations', { underline: true });
    doc.moveDown();
    
    doc.fontSize(14).text('Recent Donations (Top 10)');
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#475569');
    
    donations.slice(0, 10).forEach((d, i) => {
      const donorObj = userMap.get(String(d.donorId || d.donor || ''));
      doc.text(`${i + 1}. ${d.title} - ${String(d.status).toUpperCase()} (Donor: ${donorObj?.name || 'Unknown'})`);
    });
    
    doc.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: 'Server error generating PDF', error: error.message });
    }
  }
});

export default router;
