// Progressive NGO Visibility Constants & Routing Helpers (Backend with Admin SDK Timestamps)
import { Timestamp } from 'firebase-admin/firestore';

export const VISIBILITY_CONFIG = {
  NEARBY_RADIUS_KM: 5,
  EXPANDED_RADIUS_KM: 15,
  NEARBY_WAIT_MINUTES: 15,
  EXPANDED_WAIT_MINUTES: 15,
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
 * Evaluates target NGOs for a donation based on its pickup location and returns nearby/expanded NGO lists.
 */
export function computeNgoLists(donationLat, donationLng, allUsers = []) {
  const nearbyNgoIds = [];
  const expandedNgoIds = [];

  const eligibleNgos = allUsers.filter(u => {
    if (!u) return false;
    const role = (u.role || '').toLowerCase();
    const isNgoRole = role === 'charity' || role === 'ngo';
    const active = u.isActive !== false && !u.isSuspended;
    return isNgoRole && active;
  });

  eligibleNgos.forEach(ngo => {
    const ngoId = String(ngo.id || ngo._id || ngo.uid || '');
    if (!ngoId) return;

    const lat = Number(ngo.latitude ?? ngo.location?.latitude ?? ngo.lat);
    const lng = Number(ngo.longitude ?? ngo.location?.longitude ?? ngo.lng);

    if (isNaN(lat) || isNaN(lng)) return;

    const dist = calculateDistanceKm(donationLat, donationLng, lat, lng);
    if (dist <= VISIBILITY_CONFIG.NEARBY_RADIUS_KM) {
      nearbyNgoIds.push(ngoId);
    } else if (dist <= VISIBILITY_CONFIG.EXPANDED_RADIUS_KM) {
      expandedNgoIds.push(ngoId);
    }
  });

  return { nearbyNgoIds, expandedNgoIds };
}

/**
 * Determines initial visibility stage and next expansion timestamp for a newly created donation.
 */
export function initializeDonationVisibility(donationLat, donationLng, allUsers = []) {
  const now = new Date();
  const { nearbyNgoIds, expandedNgoIds } = computeNgoLists(donationLat, donationLng, allUsers);

  let visibilityStage = 'NEARBY';
  let visibilityRadiusKm = VISIBILITY_CONFIG.NEARBY_RADIUS_KM;
  let nextExpDate = new Date(now.getTime() + VISIBILITY_CONFIG.NEARBY_WAIT_MINUTES * 60 * 1000);

  // Edge case: No nearby NGOs within 5 km
  if (nearbyNgoIds.length === 0) {
    if (expandedNgoIds.length > 0) {
      visibilityStage = 'EXPANDED';
      visibilityRadiusKm = VISIBILITY_CONFIG.EXPANDED_RADIUS_KM;
      nextExpDate = new Date(now.getTime() + VISIBILITY_CONFIG.EXPANDED_WAIT_MINUTES * 60 * 1000);
    } else {
      visibilityStage = 'ALL';
      visibilityRadiusKm = 999999;
      nextExpDate = null;
    }
  }

  return {
    visibilityStage,
    visibilityRadiusKm,
    visibilityStartedAt: toFirestoreTimestamp(now),
    nextExpansionAt: toFirestoreTimestamp(nextExpDate),
    nearbyNgoIds,
    expandedNgoIds,
    notifiedNgoIds: [],
    rejectedNgoIds: []
  };
}

/**
 * Evaluates whether a specific NGO is eligible to view a donation based on current visibility stage, distance, and rejections.
 */
export function isDonationVisibleToNgo(donation, ngoId, ngoLat = null, ngoLng = null) {
  if (!donation || !ngoId) return false;

  const sNgoId = String(ngoId);
  const status = String(donation.status || '').toLowerCase();
  const normStatus = ['available', 'pending', 'posted', 'ai verified', 'unclaimed', 'created', 'new', 'unassigned'].includes(status) ? 'Pending' : status;

  // If already accepted/claimed, only assigned NGO or donor sees it
  if (normStatus !== 'Pending') {
    const assigned = String(donation.assignedNgoId || donation.claimedBy?._id || donation.claimedBy?.id || donation.claimedBy || '');
    return assigned === sNgoId;
  }

  // Check explicit rejections
  const rejectedNgoIds = (donation.rejectedNgoIds || []).map(String);
  if (rejectedNgoIds.includes(sNgoId)) {
    return false;
  }

  let stage = (donation.visibilityStage || 'ALL').toUpperCase();

  // Dynamic time-based expansion fallback check
  const nextExpDate = parseSafeDate(donation.nextExpansionAt);
  if (stage !== 'ALL' && nextExpDate && nextExpDate <= new Date()) {
    if (stage === 'NEARBY') stage = 'EXPANDED';
    else if (stage === 'EXPANDED') stage = 'ALL';
  }

  const nearbyNgoIds = (donation.nearbyNgoIds || []).map(String);
  const expandedNgoIds = (donation.expandedNgoIds || []).map(String);

  if (stage === 'NEARBY') {
    if (nearbyNgoIds.includes(sNgoId)) return true;
    if (ngoLat !== null && ngoLng !== null) {
      const dist = calculateDistanceKm(donation.latitude, donation.longitude, ngoLat, ngoLng);
      return dist <= VISIBILITY_CONFIG.NEARBY_RADIUS_KM;
    }
    return false;
  }

  if (stage === 'EXPANDED') {
    if (nearbyNgoIds.includes(sNgoId) || expandedNgoIds.includes(sNgoId)) return true;
    if (ngoLat !== null && ngoLng !== null) {
      const dist = calculateDistanceKm(donation.latitude, donation.longitude, ngoLat, ngoLng);
      return dist <= VISIBILITY_CONFIG.EXPANDED_RADIUS_KM;
    }
    return false;
  }

  // Stage 'ALL' (also handles existing donations without visibilityStage)
  return true;
}
