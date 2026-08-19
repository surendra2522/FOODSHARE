import Donation from '../models/Donation.js';
import User from '../models/User.js';

export const calculateImpact = (donations = []) => {
  let totalMeals = 0;
  donations.forEach(d => {
    if (d && d.quantity) {
      const match = String(d.quantity).match(/(\d+(\.\d+)?)/);
      if (match) totalMeals += parseFloat(match[0]);
    }
  });

  const mealsShared = Math.round(totalMeals);
  const foodWastePreventedKg = mealsShared * 0.4;
  const co2PreventedKg = parseFloat((foodWastePreventedKg * 2.8).toFixed(1));
  const treesPlanted = Math.round(co2PreventedKg / 22);
  const carMilesSaved = Math.round(co2PreventedKg * 2.5);

  return {
    totalMeals: mealsShared,
    wastePreventedKg: parseFloat(foodWastePreventedKg.toFixed(1)),
    co2PreventedKg,
    treesPlanted,
    carMilesSaved
  };
};

export const getGlobalStats = async () => {
  try {
    const donations = (await Donation.find()) || [];
    const impact = calculateImpact(donations);
    
    const totalDonations = donations.length;
    const claimedCount = donations.filter(d => d && ['Accepted', 'Completed', 'claimed', 'completed', 'Delivered', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status)).length;
    const activeMatches = donations.filter(d => d && ['Accepted', 'claimed', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status)).length;
    const redistributionRate = totalDonations > 0 ? Math.round((claimedCount / totalDonations) * 100) : 0;
    
    const users = (await User.find()) || [];
    const activePartners = users.filter(u => u && ['donor', 'charity', 'ngo'].includes(u.role)).length;
    
    const uniqueNgosList = Array.from(new Set(donations.map(d => d?.claimedBy || d?.assignedNgoId).filter(Boolean)));
    const ngosHelped = uniqueNgosList.length;

    let foodTypeBreakdown = {};
    donations.forEach(d => {
      if (d) {
        const rawType = String(d.foodType || 'other').trim();
        const type = rawType ? rawType.charAt(0).toUpperCase() + rawType.slice(1).toLowerCase() : 'Other';
        foodTypeBreakdown[type] = (foodTypeBreakdown[type] || 0) + 1;
      }
    });

    return {
      ...impact,
      totalDonations,
      redistributionRate,
      activePartners,
      ngosHelped,
      activeMatches,
      foodTypeBreakdown
    };
  } catch (err) {
    console.error('Error in getGlobalStats:', err);
    return {
      totalMeals: 0,
      wastePreventedKg: 0,
      co2PreventedKg: 0,
      treesPlanted: 0,
      carMilesSaved: 0,
      totalDonations: 0,
      redistributionRate: 0,
      activePartners: 0,
      ngosHelped: 0,
      activeMatches: 0,
      foodTypeBreakdown: {}
    };
  }
};

const extractId = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') return val._id || val.id || val.uid || '';
  return String(val);
};

export const getPersonalStats = async (userId, role) => {
  try {
    const allDonations = (await Donation.find()) || [];
    let donations = [];
    const uidStr = extractId(userId);

    if (role === 'donor') {
      donations = allDonations.filter(d => {
        const dId = extractId(d.donorId) || extractId(d.donor);
        return dId && dId === uidStr;
      });
    } else if (role === 'charity' || role === 'ngo') {
      donations = allDonations.filter(d => {
        const ngoId = extractId(d.assignedNgoId) || extractId(d.claimedBy);
        return ngoId && ngoId === uidStr;
      });
    } else {
      donations = allDonations;
    }

    const impact = calculateImpact(donations);
    const totalDonations = donations.length;
    const claimedCount = donations.filter(d => d && ['Accepted', 'Completed', 'claimed', 'completed', 'Delivered', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status)).length;
    const activeMissions = donations.filter(d => d && ['Accepted', 'claimed', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status)).length;
    const redistributionRate = totalDonations > 0 ? Math.round((claimedCount / totalDonations) * 100) : 0;
    
    let activePartners = 0;
    if (role === 'donor') {
      const uniqueClaimers = new Set();
      donations.forEach(d => {
        const c = extractId(d?.assignedNgoId) || extractId(d?.claimedBy);
        if (c) uniqueClaimers.add(c);
      });
      activePartners = uniqueClaimers.size;
    } else if (role === 'charity' || role === 'ngo') {
      const uniqueDonors = new Set();
      donations.forEach(d => {
        const donorKey = extractId(d?.donorId) || extractId(d?.donor);
        if (donorKey) uniqueDonors.add(donorKey);
      });
      activePartners = uniqueDonors.size;
    }

    let foodTypeBreakdown = {};
    donations.forEach(d => {
      if (d) {
        const rawType = String(d.foodType || 'other').trim();
        const type = rawType ? rawType.charAt(0).toUpperCase() + rawType.slice(1).toLowerCase() : 'Other';
        foodTypeBreakdown[type] = (foodTypeBreakdown[type] || 0) + 1;
      }
    });

    // Compute 7-day efficiency trend for user's personal activity
    const now = new Date();
    let efficiencyDays = [];
    for (let i = 6; i >= 0; i--) {
      const dStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
      const dayDonations = donations.filter(d => {
        const dt = new Date(d.createdAt || 0);
        return dt >= dStart && dt < dEnd;
      });
      const dayClaimed = dayDonations.filter(d => d && ['Accepted', 'Completed', 'claimed', 'completed', 'Delivered', 'NGO Accepted', 'Picked Up', 'In Transit'].includes(d.status));
      const eff = dayDonations.length > 0 ? Math.round((dayClaimed.length / dayDonations.length) * 100) : 0;
      efficiencyDays.push(eff);
    }

    const liveFeed = donations.slice(0, 5).map(d => ({
      ...d,
      _id: d.id || d._id,
      donor: {
        name: d.donorName || 'Donor',
        organization: d.donorName || 'Donor',
        address: d.pickupAddress || ''
      }
    }));

    return {
      totalMealsSaved: impact.totalMeals,
      totalMeals: impact.totalMeals,
      wastePreventedKg: impact.wastePreventedKg,
      co2Offset: impact.co2PreventedKg,
      co2PreventedKg: impact.co2PreventedKg,
      treesPlanted: impact.treesPlanted,
      carMilesSaved: impact.carMilesSaved,
      totalDonations,
      activeMissions,
      redistributionRate,
      activePartners,
      ngosHelped: role === 'donor' ? activePartners : 0,
      donorsConnected: (role === 'charity' || role === 'ngo') ? activePartners : 0,
      foodTypeBreakdown,
      efficiencyDays,
      liveFeed,
      scope: 'personal'
    };
  } catch (err) {
    console.error('Error in getPersonalStats:', err);
    return {
      totalMealsSaved: 0,
      totalMeals: 0,
      wastePreventedKg: 0,
      co2Offset: 0,
      co2PreventedKg: 0,
      treesPlanted: 0,
      carMilesSaved: 0,
      totalDonations: 0,
      activeMissions: 0,
      redistributionRate: 0,
      activePartners: 0,
      ngosHelped: 0,
      donorsConnected: 0,
      foodTypeBreakdown: {},
      efficiencyDays: [0, 0, 0, 0, 0, 0, 0],
      liveFeed: [],
      scope: 'personal'
    };
  }
};
