// Exclusive Best-NGO-First Donation Routing (Backend - Admin SDK Timestamps)
import { Timestamp } from 'firebase-admin/firestore';

export const ROUTING_CONFIG = {
  INITIAL_NGO_RADIUS_KM: 5,     // Search radius for initial exclusive matching
  EXCLUSIVE_TIMEOUT_MINUTES: 10, // Exclusive priority window for selected NGO
};

/**
 * Converts a Date, Timestamp, or ISO string to a Firebase Admin Firestore Timestamp object.
 */
export function toFirestoreTimestamp(val) {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return val;
  if (val instanceof Date) return Timestamp.fromDate(val);
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    return new Timestamp(val.seconds, val.nanoseconds || 0);
  }
  const d = new Date(val);
  return !isNaN(d.getTime()) ? Timestamp.fromDate(d) : null;
}

/**
 * Safely parses any date representation (Firestore Timestamp, JS Date, ISO string) into a JS Date object.
 */
export function parseSafeDate(val) {
  if (!val) return null;
  try {
    if (typeof val?.toDate === 'function') return val.toDate();
    if (val instanceof Date) return val;
    if (typeof val === 'object' && typeof val.seconds === 'number') return new Date(val.seconds * 1000);
    const d = new Date(val);
    return !isNaN(d.getTime()) ? d : null;
  } catch (e) {
    return null;
  }
}

/**
 * Calculates straight-line distance between two coordinates in kilometers using the Haversine formula.
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);

  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) {
    return Infinity;
  }
  if (nLat1 < -90 || nLat1 > 90 || nLat2 < -90 || nLat2 > 90) return Infinity;
  if (nLon1 < -180 || nLon1 > 180 || nLon2 < -180 || nLon2 > 180) return Infinity;

  const R = 6371; // Earth's radius in kilometers
  const dLat = (nLat2 - nLat1) * (Math.PI / 180);
  const dLon = (nLon2 - nLon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(nLat1 * (Math.PI / 180)) * Math.cos(nLat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates a weighted match score (0-100) for a given donation and NGO profile.
 * Formula: Distance (40%) + Capacity (25%) + Food Compatibility (20%) + Availability (15%)
 */
export function calculateNgoMatchScore(donation, ngo, distKm = null) {
  if (!donation || !ngo) return 0;

  const dLat = Number(donation.latitude) || 17.3850;
  const dLng = Number(donation.longitude) || 78.4867;
  const nLat = Number(ngo.latitude ?? ngo.location?.latitude ?? ngo.location?.lat ?? ngo.lat ?? 17.3950);
  const nLng = Number(ngo.longitude ?? ngo.location?.longitude ?? ngo.location?.lng ?? ngo.lng ?? 78.4967);

  const distance = distKm !== null ? distKm : calculateDistanceKm(dLat, dLng, nLat, nLng);
  if (!isFinite(distance) || distance > ROUTING_CONFIG.INITIAL_NGO_RADIUS_KM) {
    return 0;
  }

  // 1. Distance Score (40% weight): 100 at 0km, 0 at 5km
  const distScore = Math.max(0, 100 * (1 - distance / ROUTING_CONFIG.INITIAL_NGO_RADIUS_KM));

  // 2. Capacity Score (25% weight)
  const ngoCap = Number(ngo.capacity || ngo.dailyCapacity || 100);
  const activeMissions = Number(ngo.activeMissions || 0);
  const capacityRatio = ngoCap > 0 ? Math.max(0, (ngoCap - activeMissions) / ngoCap) : 0.8;
  const capacityScore = Math.min(100, Math.round(capacityRatio * 100));

  // 3. Food Type Compatibility (20% weight)
  const donationType = String(donation.foodType || 'prepared').toLowerCase();
  const ngoAcceptedTypes = (ngo.acceptedFoodTypes || ['prepared', 'bakery', 'pantry', 'produce']).map(t => String(t).toLowerCase());
  const foodCompScore = ngoAcceptedTypes.includes(donationType) ? 100 : 70;

  // 4. Availability & Active Status (15% weight)
  const isAvailable = ngo.isActive !== false && !ngo.isSuspended && ngo.isAvailable !== false;
  const availabilityScore = isAvailable ? 100 : 0;

  if (availabilityScore === 0) return 0;

  const totalScore = Math.round(
    distScore * 0.40 +
    capacityScore * 0.25 +
    foodCompScore * 0.20 +
    availabilityScore * 0.15
  );

  return Math.min(100, Math.max(1, totalScore));
}

/**
  const ngoCategories = Array.isArray(ngo.foodCategories)
    ? ngo.foodCategories.map(c => String(c).toLowerCase())
    : [];
  const isCompatible = ngoCategories.length === 0 || ngoCategories.includes(donationType) || ngoCategories.includes('all');
  const foodScore = isCompatible ? 100 : 70;

  // 4. Availability Score (15% weight)
  const availScore = (ngo.isActive !== false && !ngo.isSuspended) ? 100 : 0;

  const totalScore = (distScore * 0.40) + (capacityScore * 0.25) + (foodScore * 0.20) + (availScore * 0.15);
  return Math.min(99, Math.max(1, Math.round(totalScore)));
}

/**
 * Evaluates candidate NGO profiles against donor pickup location.
 * ONLY NGOs with valid latitude/longitude and distance <= 5.0 km are candidate matches.
 */
export function findBestMatchingNgo(donation, allUsers = []) {
  if (!donation) return { bestNgo: null, bestScore: 0, distanceKm: null };

  const dLat = Number(donation.latitude);
  const dLng = Number(donation.longitude);

  if (isNaN(dLat) || isNaN(dLng)) {
    return { bestNgo: null, bestScore: 0, distanceKm: null };
  }

  // Filter active NGO profiles that have REAL valid numeric coordinates in Firestore
  const validNgos = allUsers.filter(u => {
    if (!u) return false;
    const role = String(u.role || '').toLowerCase();
    if (role !== 'charity' && role !== 'ngo') return false;
    if (u.isActive === false || u.isSuspended === true) return false;

    const nLat = Number(u.latitude ?? u.location?.latitude ?? u.location?.lat ?? u.lat);
    const nLng = Number(u.longitude ?? u.location?.longitude ?? u.location?.lng ?? u.lng);

    return !isNaN(nLat) && !isNaN(nLng) && nLat !== 0 && nLng !== 0;
  }).map(u => {
    const nLat = Number(u.latitude ?? u.location?.latitude ?? u.location?.lat ?? u.lat);
    const nLng = Number(u.longitude ?? u.location?.longitude ?? u.location?.lng ?? u.lng);
    const ngoId = String(u.id || u._id || u.uid);
    const ngoName = u.name || u.organization || u.displayName || 'Verified NGO Partner';

    return {
      ...u,
      id: ngoId,
      _id: ngoId,
      uid: ngoId,
      name: ngoName,
      latitude: nLat,
      longitude: nLng
    };
  });

  let bestNgo = null;
  let bestScore = -1;
  let bestDist = Infinity;

  validNgos.forEach(ngo => {
    const dist = calculateDistanceKm(dLat, dLng, ngo.latitude, ngo.longitude);

    // Strictly enforce <= 5.0 km radius rule
    if (dist <= ROUTING_CONFIG.INITIAL_NGO_RADIUS_KM) {
      const score = calculateNgoMatchScore(donation, ngo, dist);
      if (score > bestScore || (score === bestScore && dist < bestDist)) {
        bestScore = score;
        bestNgo = ngo;
        bestDist = dist;
      }
    }
  });

  if (!bestNgo || bestScore <= 0) {
    return { bestNgo: null, bestScore: 0, distanceKm: null };
  }

  return {
    bestNgo,
    bestScore: Math.round(bestScore),
    distanceKm: Number(bestDist.toFixed(2))
  };
}

/**
 * Initializes exclusive donation routing metadata upon donation creation.
 */
export function initializeExclusiveRouting(donation, allUsers = []) {
  const now = new Date();
  const { bestNgo, bestScore, distanceKm } = findBestMatchingNgo(donation, allUsers);

  if (bestNgo) {
    const ngoId = String(bestNgo.id || bestNgo._id || bestNgo.uid);
    const ngoName = bestNgo.name || bestNgo.organization || 'Verified NGO Partner';
    const expiresAt = new Date(now.getTime() + ROUTING_CONFIG.EXCLUSIVE_TIMEOUT_MINUTES * 60 * 1000);

    return {
      routingStage: 'EXCLUSIVE',
      visibilityStage: 'EXCLUSIVE',
      visibilityRadiusKm: ROUTING_CONFIG.INITIAL_NGO_RADIUS_KM,
      assignedNgoId: ngoId,
      recommendedNgoId: ngoId,
      recommendedNgoName: ngoName,
      matchScore: bestScore,
      distanceKm: distanceKm,
      routingStartedAt: toFirestoreTimestamp(now),
      routingExpiresAt: toFirestoreTimestamp(expiresAt),
      nextExpansionAt: toFirestoreTimestamp(expiresAt),
      rejectedNgoIds: [],
      notifiedNgoIds: [ngoId]
    };
  }

  // When no valid NGO exists within 5.0 km -> initialize as OPEN to all eligible partners
  return {
    routingStage: 'OPEN',
    visibilityStage: 'ALL',
    visibilityRadiusKm: 999999,
    assignedNgoId: '',
    recommendedNgoId: '',
    recommendedNgoName: 'No nearby NGO available',
    matchScore: 0,
    distanceKm: null,
    routingStartedAt: toFirestoreTimestamp(now),
    routingExpiresAt: null,
    nextExpansionAt: null,
    rejectedNgoIds: [],
    notifiedNgoIds: []
  };
}

/**
 * Evaluates whether a donation is visible to a specific NGO user.
 */
export function isDonationVisibleToNgo(donation, ngoId, ngoLat = null, ngoLng = null) {
  if (!donation || !ngoId) return false;

  const sNgoId = String(ngoId);
  const status = String(donation.status || 'pending').toLowerCase();
  const isClaimedOrAccepted = ['claimed', 'accepted', 'completed', 'delivered', 'ngo accepted', 'assigned'].includes(status);

  if (isClaimedOrAccepted) {
    const assigned = String(donation.assignedNgoId || donation.acceptedNgoId || donation.claimedBy?._id || donation.claimedBy?.id || donation.claimedBy || '');
    return assigned === sNgoId;
  }

  const rejectedNgoIds = (donation.rejectedNgoIds || []).map(String);
  if (rejectedNgoIds.includes(sNgoId)) {
    return false;
  }

  const stage = (donation.routingStage || donation.visibilityStage || 'OPEN').toUpperCase();

  if (stage === 'EXCLUSIVE') {
    const assigned = String(donation.assignedNgoId || donation.recommendedNgoId || '');

    const expiresDate = parseSafeDate(donation.routingExpiresAt || donation.nextExpansionAt);
    if (expiresDate && expiresDate <= new Date()) {
      return true;
    }

    return assigned === sNgoId;
  }

  return true;
}
