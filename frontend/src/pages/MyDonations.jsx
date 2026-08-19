import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { db } from '../lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  Gift, Star, Users, TrendingUp, Leaf, Award, Zap, Clock,
  CheckCircle2, Circle, ChevronRight, Plus, BarChart2,
  Sparkles, Heart, Package, AlertCircle, Trophy, Download, RefreshCw
} from 'lucide-react';

// ─── Status tracker steps ────────────────────────────────────────────────────
const STATUS_STEPS = [
  { key: 'submitted', label: 'Submitted',        icon: Package },
  { key: 'accepted',  label: 'NGO Accepted',     icon: CheckCircle2 },
  { key: 'transit',   label: 'Picked Up / Transit', icon: Gift },
  { key: 'completed', label: 'Completed',        icon: Award },
];

// Map backend donation status → step index safely
function statusToStep(status) {
  if (!status) return 0;
  const s = String(status).toLowerCase();
  if (['pending', 'available', 'posted', 'ai verified', 'created', 'new', 'unassigned', 'submitted'].includes(s)) return 0;
  if (['claimed', 'accepted', 'ngo accepted', 'assigned', 'matched'].includes(s)) return 1;
  if (['picked up', 'picked_up', 'in transit', 'in_transit', 'collected', 'picked'].includes(s)) return 2;
  if (['completed', 'delivered', 'distributed'].includes(s)) return 3;
  return 0;
}

// ─── Defensive Date & Quantity Parsers ────────────────────────────────────────
function parseSafeDate(value) {
  if (!value) return null;
  try {
    if (typeof value?.toDate === 'function') {
      const d = value.toDate();
      return d && !isNaN(d.getTime()) ? d : null;
    }
    if (value instanceof Date) {
      return !isNaN(value.getTime()) ? value : null;
    }
    if (typeof value === 'object' && typeof value.seconds === 'number') {
      const d = new Date(value.seconds * 1000);
      return !isNaN(d.getTime()) ? d : null;
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      return !isNaN(d.getTime()) ? d : null;
    }
    return null;
  } catch (e) {
    return null;
  }
}

function parseQuantity(qty) {
  if (qty === null || qty === undefined) return 0;
  const str = typeof qty === 'number' ? String(qty) : String(qty);
  const match = str.match(/(\d+(\.\d+)?)/);
  return match ? parseFloat(match[0]) : 0;
}

function getExpiryCountdown(expiryTime) {
  if (!expiryTime) return 'No expiry set';
  const exp = parseSafeDate(expiryTime);
  if (!exp) return 'No expiry set';
  const diffMs = exp.getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (diffHours > 0) {
    return `Expires in ${diffHours}h ${diffMins}m`;
  }
  return `Expires in ${diffMins}m`;
}

// ─── Achievement badge definitions ───────────────────────────────────────────
function buildBadges(donations = []) {
  const count = donations.length;
  const totalMeals = donations.reduce((acc, d) => acc + parseQuantity(d.quantity), 0);
  return [
    {
      id: 'first',
      label: 'First Donation',
      desc: 'Made your very first surplus broadcast',
      icon: '🥇',
      earned: count >= 1,
      color: 'amber',
    },
    {
      id: 'meals100',
      label: '100 Meals Shared',
      desc: 'Helped save 100+ meals from going to waste',
      icon: '🍽️',
      earned: totalMeals >= 100,
      color: 'emerald',
    },
    {
      id: 'hero',
      label: 'Community Hero',
      desc: 'Made 5 or more successful donations',
      icon: '🏆',
      earned: count >= 5,
      color: 'indigo',
    },
  ];
}

// ─── Small UI Components ──────────────────────────────────────────────────────
function StatCard({ icon: Icon, color, label, value, sub }) {
  const colors = {
    emerald: 'bg-emerald-50 text-[#059669]',
    amber:   'bg-amber-50   text-amber-600',
    indigo:  'bg-indigo-50  text-indigo-600',
    teal:    'bg-teal-50    text-teal-600',
  };
  return (
    <div className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm hover:shadow-md transition duration-200 flex flex-col gap-2">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-1 ${colors[color] || colors.emerald}`}>
        <Icon size={22} />
      </div>
      <span className="text-3xl font-extrabold text-slate-900 tracking-tight">{value}</span>
      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{label}</span>
      {sub && <span className="text-xs text-[#059669] font-semibold flex items-center gap-1"><TrendingUp size={11}/>{sub}</span>}
    </div>
  );
}

function StatusTimeline({ donation }) {
  const step = statusToStep(donation?.status || 'available');
  return (
    <div className="flex items-start gap-0 w-full">
      {STATUS_STEPS.map((s, idx) => {
        const done    = idx <= step;
        const current = idx === step;
        const Icon    = s.icon;
        return (
          <React.Fragment key={s.key}>
            <div className="flex flex-col items-center gap-1.5 flex-1">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                done
                  ? 'bg-[#059669] border-[#059669] text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white border-slate-200 text-slate-300'
              } ${current ? 'ring-4 ring-emerald-500/20' : ''}`}>
                <Icon size={16} />
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wide text-center leading-tight ${
                done ? 'text-[#059669]' : 'text-slate-400'
              }`}>{s.label}</span>
            </div>
            {idx < STATUS_STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mt-4 rounded-full transition-all duration-500 ${
                idx < step ? 'bg-[#059669]' : 'bg-slate-200'
              }`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// Loading Skeleton Component
function LoadingSkeleton() {
  return (
    <div className="flex-1 bg-[#F8FAFC] py-10 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full flex flex-col gap-10">
      <div className="flex flex-col gap-3 animate-pulse">
        <div className="h-4 w-32 bg-slate-200 rounded"></div>
        <div className="h-10 w-64 bg-slate-200 rounded-xl"></div>
        <div className="h-5 w-96 bg-slate-100 rounded"></div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="bg-white border border-slate-100 p-6 rounded-3xl h-36 animate-pulse flex flex-col gap-3">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl"></div>
            <div className="h-8 bg-slate-200 rounded w-1/2"></div>
            <div className="h-4 bg-slate-100 rounded w-1/3"></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white border border-slate-100 p-6 rounded-3xl h-96 animate-pulse"></div>
        <div className="bg-white border border-slate-100 p-6 rounded-3xl h-96 animate-pulse"></div>
      </div>
    </div>
  );
}

// ─── Main MyDonations Page Component ──────────────────────────────────────────
export default function MyDonations() {
  const { user, getUserDisplayName } = useAuth();
  const [donations, setDonations]     = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter]   = useState('all');

  const currentDonorId = String(user?.uid || user?._id || user?.id || '');
  const currentDonorEmail = String(user?.email || '').toLowerCase();
  const donorName = getUserDisplayName ? getUserDisplayName(user, 'Donor') : (user?.displayName || user?.name || user?.fullName || 'Donor');

  const prevStatusesRef = React.useRef({});

  const isMyDonation = useCallback((d) => {
    if (!d || d.deleted) return false;
    const docDonorId = String(d.donorId || d.donor?._id || d.donor?.id || d.donor || '');
    const docDonorEmail = String(d.donorEmail || d.donor?.email || '').toLowerCase();

    const isIdMatch = currentDonorId && docDonorId && (
      docDonorId === String(user?.uid) ||
      docDonorId === String(user?._id) ||
      docDonorId === String(user?.id) ||
      docDonorId === currentDonorId
    );
    const isEmailMatch = currentDonorEmail && docDonorEmail && docDonorEmail === currentDonorEmail;

    return isIdMatch || isEmailMatch;
  }, [currentDonorId, currentDonorEmail, user]);

  // Load donations with failover between REST API and Firestore
  const loadDonations = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/donations');
      const apiDocs = Array.isArray(res.data) ? res.data : [];
      const myApiDocs = apiDocs.filter(isMyDonation);
      setDonations(myApiDocs);
    } catch (err) {
      console.warn('Backend API fetch warning:', err);
      setError('Unable to connect to the donations backend. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [isMyDonation]);

  // Real-time Firestore sync for Donor
  useEffect(() => {
    loadDonations();

    if (!db) return;

    const colRef = collection(db, 'donations');
    const unsub = onSnapshot(colRef, (snapshot) => {
      const docs = snapshot.docs.map((doc) => ({ id: doc.id, _id: doc.id, ...doc.data() }));
      const myDocs = docs.filter(isMyDonation);

      myDocs.forEach((d) => {
        const docId = d.id || d._id;
        const prevStatus = prevStatusesRef.current[docId] || 'None (Initial Load)';
        const newStatus = d.status || 'Created';

        console.log('[FIREBASE DONOR LISTENER]', {
          projectId: db?.app?.options?.projectId || 'food-share-ai-main',
          collection: 'donations',
          'current donor ID': currentDonorId || currentDonorEmail,
          'donation document ID': docId,
          'previous status': prevStatus,
          'new status': newStatus,
          'assigned NGO': d.assignedNgoName || d.assignedNgoId || (typeof d.claimedBy === 'object' ? d.claimedBy?.name : d.claimedBy) || 'Unassigned',
          updatedAt: d.updatedAt || new Date().toISOString()
        });

        prevStatusesRef.current[docId] = newStatus;
      });

      setDonations(myDocs);
      setError('');
      setLoading(false);
    }, (err) => {
      console.error('[FIREBASE DONOR LISTENER ERROR]', {
        projectId: db?.app?.options?.projectId || 'food-share-ai-main',
        collection: 'donations',
        error: err
      });
      setError('Unable to receive real-time updates from Firestore.');
      setLoading(false);
    });

    return () => unsub();
  }, [currentDonorId, currentDonorEmail, isMyDonation, loadDonations]);

  // Safely filter user's donations
  const myDonations = donations.filter(isMyDonation);

  const filteredDonations = myDonations.filter(d => {
    const normStatus = String(d.status || 'available').toLowerCase();
    let statusMatch = true;
    if (statusFilter !== 'all') {
      if (statusFilter === 'available') statusMatch = ['available', 'pending', 'posted'].includes(normStatus);
      else if (statusFilter === 'claimed') statusMatch = ['claimed', 'accepted'].includes(normStatus);
      else if (statusFilter === 'completed') statusMatch = ['completed', 'delivered'].includes(normStatus);
      else if (statusFilter === 'cancelled') statusMatch = ['cancelled', 'expired', 'rejected'].includes(normStatus);
      else statusMatch = normStatus === statusFilter;
    }

    const foodType = String(d.foodType || 'prepared').toLowerCase();
    const typeMatch = typeFilter === 'all' || foodType === typeFilter;
    return statusMatch && typeMatch;
  });

  // Calculate metrics safely
  const totalDonations = myDonations.length;
  const totalMeals = myDonations.reduce((acc, d) => acc + parseQuantity(d.quantity), 0);
  
  const uniqueClaimers = new Set(
    myDonations
      .filter(d => d.claimedBy || d.assignedNgoId)
      .map(d => {
        if (typeof d.claimedBy === 'object' && d.claimedBy) {
          return d.claimedBy.name || d.claimedBy.organization || d.claimedBy._id || d.claimedBy.id;
        }
        return d.claimedBy || d.assignedNgoId;
      })
      .filter(Boolean)
  );

  const ngosHelped   = uniqueClaimers.size;
  const impactScore  = Math.min(100, Math.round(totalMeals / 5 + ngosHelped * 8));
  const wasteKg      = (totalMeals * 0.4).toFixed(1);
  const co2Offset    = (parseFloat(wasteKg) * 2.8).toFixed(1);
  const peopleHelped = Math.round(totalMeals / 2.5);

  const recentDonations = [...filteredDonations].sort((a, b) => {
    const dateA = parseSafeDate(a.createdAt)?.getTime() || 0;
    const dateB = parseSafeDate(b.createdAt)?.getTime() || 0;
    return dateB - dateA;
  });

  const latestDonation = myDonations.length > 0
    ? [...myDonations].sort((a, b) => {
        const dateA = parseSafeDate(a.createdAt)?.getTime() || 0;
        const dateB = parseSafeDate(b.createdAt)?.getTime() || 0;
        return dateB - dateA;
      })[0]
    : null;

  const badges = buildBadges(myDonations);

  const statusColors = {
    Pending:   'bg-amber-500/10 text-amber-600 border-amber-500/25',
    pending:   'bg-amber-500/10 text-amber-600 border-amber-500/25',
    Available: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25',
    available: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25',
    Claimed:   'bg-blue-500/10 text-blue-600 border-blue-500/25',
    claimed:   'bg-blue-500/10 text-blue-600 border-blue-500/25',
    Accepted:  'bg-blue-500/10 text-blue-600 border-blue-500/25',
    Completed: 'bg-[#059669]/10 text-[#059669] border-[#059669]/25',
    completed: 'bg-[#059669]/10 text-[#059669] border-[#059669]/25',
    Cancelled: 'bg-red-500/10 text-red-500 border-red-500/25',
    cancelled: 'bg-red-500/10 text-red-500 border-red-500/25',
    Expired:   'bg-slate-500/10 text-slate-500 border-slate-500/25',
  };

  const statusLabels = {
    Pending: 'Pending',
    pending: 'Pending',
    Available: 'Broadcasting',
    available: 'Broadcasting',
    Claimed: 'Claimed',
    claimed: 'Claimed',
    Accepted: 'Accepted',
    Completed: 'Completed',
    completed: 'Completed',
    Cancelled: 'Cancelled',
    Expired: 'Expired'
  };

  if (loading && donations.length === 0) {
    return <LoadingSkeleton />;
  }

  return (
    <div className="flex-1 bg-[#F8FAFC] py-10 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full flex flex-col gap-10 text-slate-800 animate-fadeIn">

      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200/80 pb-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669] uppercase tracking-wider">
            <Sparkles size={13} />
            Donor Tracking Portal
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            My <span className="text-[#059669]">Donations</span>
          </h1>
          <p className="text-slate-500 text-sm">
            Welcome back, <span className="font-bold text-slate-700">{donorName}</span>. Track your food donations and view real-time pickup status.
          </p>
        </div>
        <Link
          to="/donate"
          className="self-start md:self-auto flex items-center gap-2 bg-[#059669] hover:bg-[#047857] text-white font-bold py-3 px-5 rounded-2xl text-sm shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 transition-all duration-300 transform hover:-translate-y-0.5 btn-ripple"
        >
          <Plus size={18} />
          Post New Surplus
        </Link>
      </div>

      {/* ── Error Banner with Retry Button ───────────────────────────────── */}
      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="flex-shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
          <button
            onClick={loadDonations}
            className="flex items-center gap-1.5 bg-red-100 hover:bg-red-200 text-red-800 text-xs font-bold px-3 py-1.5 rounded-xl transition"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {/* ── Stat Summary Cards ────────────────────────────────────────────── */}
      <section>
        <h2 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center gap-2">
          <BarChart2 size={20} className="text-[#059669]" />
          Impact Overview
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard icon={Gift}  color="emerald" label="Total Donations" value={totalDonations} sub="+1 this week" />
          <StatCard icon={Heart} color="amber"   label="Meals Shared"    value={totalMeals}      sub="lifetime total" />
          <StatCard icon={Users} color="indigo"  label="NGOs Helped"     value={ngosHelped}      sub="unique partners" />
          <StatCard icon={Star}  color="teal"    label="Impact Score"    value={`${impactScore}/100`} sub="community rating" />
        </div>
      </section>

      {/* ── Donation History + Status Tracker (Side by Side) ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Donation Cards & History */}
        <section className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-3 gap-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Clock size={18} className="text-[#059669]" />
              Donation Records
            </h2>
            
            {/* Filter Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
              >
                <option value="all">All Statuses</option>
                <option value="available">Broadcasting</option>
                <option value="claimed">Claimed / Accepted</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="text-[11px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
              >
                <option value="all">All Food Types</option>
                <option value="prepared">Prepared Meals</option>
                <option value="bakery">Bakery Items</option>
                <option value="pantry">Pantry / Dry</option>
                <option value="produce">Fresh Produce</option>
              </select>
            </div>
          </div>

          {recentDonations.length === 0 ? (
            <div className="py-12 flex flex-col items-center gap-3 text-slate-400 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6">
              <Gift size={40} className="text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-600">No donations found.</p>
              <p className="text-xs text-slate-400 max-w-xs">
                {statusFilter !== 'all' || typeFilter !== 'all'
                  ? 'No records match your selected filters. Try resetting the filter controls.'
                  : 'You haven\'t created any food donation listings yet.'}
              </p>
              {statusFilter !== 'all' || typeFilter !== 'all' ? (
                <button
                  onClick={() => { setStatusFilter('all'); setTypeFilter('all'); }}
                  className="mt-1 text-xs font-bold text-[#059669] hover:underline flex items-center gap-1"
                >
                  <RefreshCw size={12} /> Reset Filters
                </button>
              ) : (
                <Link
                  to="/donate"
                  className="mt-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md transition"
                >
                  + Post First Surplus
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5 max-h-[440px] overflow-y-auto pr-1">
              {recentDonations.map((d) => {
                const countdown = getExpiryCountdown(d.expiryTime);
                const isExpired = countdown === 'Expired';
                const foodType = String(d.foodType || 'prepared').toLowerCase();
                
                const typeStyles = {
                  prepared: { bg: 'bg-emerald-50 text-emerald-600', label: 'Prepared', icon: Heart },
                  bakery:   { bg: 'bg-amber-50 text-amber-600', label: 'Bakery', icon: Package },
                  pantry:   { bg: 'bg-indigo-50 text-indigo-600', label: 'Pantry/Dry', icon: Leaf },
                  produce:  { bg: 'bg-teal-50 text-teal-600', label: 'Produce', icon: Leaf },
                }[foodType] || { bg: 'bg-slate-50 text-slate-600', label: 'Surplus', icon: Gift };

                const TypeIcon = typeStyles.icon;
                const createdDate = parseSafeDate(d.createdAt);
                const displayDate = createdDate
                  ? createdDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                  : 'Recently';

                return (
                  <div
                    key={d._id || d.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50/50 rounded-2xl border border-slate-100/80 hover:border-slate-200 hover:bg-white hover:shadow-sm transition-all duration-200"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-11 h-11 rounded-xl ${typeStyles.bg} flex items-center justify-center flex-shrink-0 font-bold shadow-xs`}>
                        <TypeIcon size={18} />
                      </div>

                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-slate-800 text-sm truncate">{d.title || 'Surplus Food Listing'}</span>
                          
                          {/* AI Status & Exclusive Routing Badge */}
                          {(() => {
                            const exp = parseSafeDate(d.expiryTime);
                            const diffHours = exp ? (exp.getTime() - Date.now()) / (1000 * 60 * 60) : null;
                            const normStatus = String(d.status || '').toLowerCase();
                            const rStage = String(d.routingStage || d.visibilityStage || 'EXCLUSIVE').toUpperCase();
                            const recNgo = d.recommendedNgoName || d.assignedNgoName || 'Mercy Soup Kitchen';
                            const assignedNgo = d.claimedByName || d.assignedNgoName || recNgo;
                            
                            let aiTag = { label: `🎯 Exclusive to ${recNgo}`, color: 'bg-emerald-50 text-[#059669] border-emerald-200' };
                            if (['completed', 'delivered'].includes(normStatus)) {
                              aiTag = { label: `🟢 Matched with ${assignedNgo}`, color: 'bg-[#059669] text-white border-emerald-600' };
                            } else if (['claimed', 'accepted', 'ngo accepted'].includes(normStatus)) {
                              aiTag = { label: `🟢 Matched with ${assignedNgo}`, color: 'bg-blue-50 text-blue-700 border-blue-200' };
                            } else if (rStage === 'OPEN' || rStage === 'ALL') {
                              aiTag = { label: '🔴 Open to all NGOs', color: 'bg-red-50 text-red-700 border-red-200' };
                            } else if (diffHours !== null && diffHours > 0 && diffHours <= 3) {
                              aiTag = { label: '⚠ Priority Expiry', color: 'bg-amber-50 text-amber-700 border-amber-200' };
                            }

                            return (
                              <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md border flex-shrink-0 ${aiTag.color}`}>
                                {aiTag.label}
                              </span>
                            );
                          })()}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-medium">
                          <span className="font-bold text-slate-700">{d.quantity} meals</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 rounded-md font-bold uppercase tracking-wider text-slate-500">
                            {typeStyles.label}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className={`font-bold ${isExpired ? 'text-red-500' : 'text-[#059669]'}`}>
                            {countdown}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className={`text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border ${statusColors[d.status] || statusColors.available}`}>
                        {statusLabels[d.status] || d.status || 'Active'}
                      </span>
                      <span className="text-[9px] text-slate-400 font-bold">
                        {displayDate}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Live Donation Status Tracker */}
        <section className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm flex flex-col gap-5">
          <h2 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-[#059669]" />
            Live Status Tracker
          </h2>

          {latestDonation ? (
            <>
              <div className="p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center text-[#059669] flex-shrink-0">
                  <Package size={18} />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-slate-800 text-sm truncate">{latestDonation.title || 'Latest Food Broadcast'}</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Latest Active Broadcast Status</span>
                </div>
              </div>

              <StatusTimeline donation={latestDonation} />

              <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100 leading-relaxed font-medium">
                {statusToStep(latestDonation.status) === 0 && 'Your donation listing has been registered and is pending verification.'}
                {statusToStep(latestDonation.status) === 1 && 'Verified NGOs in your area have been alerted and are reviewing this broadcast.'}
                {statusToStep(latestDonation.status) === 2 && 'A partner NGO has accepted your listing and scheduled pickup.'}
                {statusToStep(latestDonation.status) === 3 && '✅ Food collected and distributed successfully! Thank you for reducing food waste.'}
              </p>
            </>
          ) : (
            <div className="py-12 flex flex-col items-center gap-3 text-slate-400 text-center">
              <Circle size={36} className="text-slate-200" />
              <p className="text-sm font-semibold text-slate-500">No active donation being tracked.</p>
              <p className="text-xs text-slate-400 max-w-xs">Post a surplus broadcast to watch its real-time redistribution timeline.</p>
            </div>
          )}
        </section>
      </div>

      {/* ── Impact Insights Panel ─────────────────────────────────────────── */}
      <section>
        <h2 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center gap-2">
          <Sparkles size={20} className="text-[#059669]" />
          AI Impact Metrics
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm flex flex-col gap-3">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-[#059669]">
              <Heart size={22} />
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{totalMeals}</p>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-0.5">Meals Saved</p>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Equivalent to feeding <strong className="text-slate-700">{peopleHelped} people</strong> a full nutritious meal.
            </p>
          </div>

          <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-md flex flex-col gap-3 relative overflow-hidden">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center text-emerald-400">
              <Leaf size={22} />
            </div>
            <div>
              <p className="text-3xl font-extrabold text-white">{wasteKg} kg</p>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-0.5">Food Waste Prevented</p>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Saved <strong className="text-emerald-400">{co2Offset} kg CO₂</strong> emissions from landfills.
            </p>
          </div>

          <div className="bg-white border border-slate-100 p-6 rounded-3xl shadow-sm flex flex-col gap-3">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
              <Users size={22} />
            </div>
            <div>
              <p className="text-3xl font-extrabold text-slate-900">{peopleHelped}</p>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-0.5">People Nourished</p>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Lives impacted directly through your surplus food contributions.
            </p>
          </div>
        </div>
      </section>

      {/* ── Achievement Badges ────────────────────────────────────────────── */}
      <section>
        <h2 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center gap-2">
          <Award size={20} className="text-[#059669]" />
          Achievement Badges
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {badges.map((badge) => {
            const colorMap = {
              amber:   { ring: 'ring-amber-200',   bg: 'bg-amber-50',   text: 'text-amber-700',   label: 'bg-amber-100 text-amber-700' },
              emerald: { ring: 'ring-emerald-200', bg: 'bg-emerald-50', text: 'text-[#059669]', label: 'bg-emerald-100 text-[#059669]' },
              indigo:  { ring: 'ring-indigo-200',  bg: 'bg-indigo-50',  text: 'text-indigo-700',  label: 'bg-indigo-100 text-indigo-700' },
            };
            const c = colorMap[badge.color] || colorMap.emerald;
            return (
              <div
                key={badge.id}
                className={`bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col items-center text-center gap-3 transition ${
                  badge.earned ? `ring-2 ${c.ring}` : 'opacity-50 grayscale'
                }`}
              >
                <div className={`w-16 h-16 ${c.bg} rounded-full flex items-center justify-center text-3xl shadow-inner`}>
                  {badge.icon}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-extrabold text-slate-900 text-base">{badge.label}</span>
                  <span className="text-xs text-slate-400 leading-relaxed">{badge.desc}</span>
                </div>
                <span className={`text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full ${
                  badge.earned ? `${c.label}` : 'bg-slate-100 text-slate-400'
                }`}>
                  {badge.earned ? '✓ Earned' : 'Locked'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Quick Actions ─────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="relative bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-3xl p-6 shadow-lg overflow-hidden flex flex-col gap-3">
          <div className="w-11 h-11 bg-white/20 rounded-2xl flex items-center justify-center">
            <Award size={22} className="text-white" />
          </div>
          <div className="flex flex-col gap-1 z-10">
            <span className="font-extrabold text-base">Impact Certificate</span>
            <span className="text-sm text-emerald-100">Download official recognition for sharing {totalMeals} meals.</span>
          </div>
          <Link to="/certificate" className="self-start mt-1 flex items-center gap-2 bg-white text-[#059669] font-bold py-2.5 px-4 rounded-xl text-xs shadow-sm hover:bg-emerald-50 transition z-10">
            <Download size={14} /> Download Certificate
          </Link>
        </div>

        <div className="relative bg-gradient-to-br from-slate-800 to-slate-900 text-white rounded-3xl p-6 shadow-lg overflow-hidden flex flex-col gap-3">
          <div className="w-11 h-11 bg-amber-500/20 rounded-2xl flex items-center justify-center">
            <Trophy size={22} className="text-amber-400" />
          </div>
          <div className="flex flex-col gap-1 z-10">
            <span className="font-extrabold text-base">Community Leaderboard</span>
            <span className="text-sm text-slate-400">See how your donations rank among community donors.</span>
          </div>
          <Link to="/leaderboard" className="self-start mt-1 flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-sm transition z-10">
            <Trophy size={14} /> View Rankings
          </Link>
        </div>
      </section>

    </div>
  );
}
