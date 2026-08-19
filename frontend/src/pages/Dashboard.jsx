import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../utils/api';
import { db } from '../lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { 
  Heart, Award, Box, Clock, Plus, BarChart2, ShieldCheck, 
  Leaf, Users, ChevronRight, AlertCircle, Trash2, MapPin, Bell,
  CheckCircle2, X, Sparkles
} from 'lucide-react';

import NgoDashboard from './NgoDashboard';

// Smooth Animated Counter Component
function AnimatedCounter({ value, duration = 1500, suffix = '' }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    const target = Number(value) || 0;
    if (target === 0) {
      setCount(0);
      return;
    }
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeOutProgress = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(easeOutProgress * target));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setCount(target);
      }
    };
    const frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [value, duration]);

  return <span>{count.toLocaleString()}{suffix}</span>;
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, getUserDisplayName } = useAuth();
  const { addToast } = useToast();

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [weeklyStats, setWeeklyStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState('');
  const [announcements, setAnnouncements] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    addToast(message, type);
  }, [addToast]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, annRes, weeklyRes] = await Promise.all([
        api.get('/donations/stats'),
        api.get('/admin/announcements/public').catch(() => ({ data: [] })),
        api.get('/donations/stats/weekly').catch(() => ({ data: null })),
      ]);
      setStats(statsRes.data);
      setAnnouncements(annRes.data);
      setWeeklyStats(weeklyRes.data);
    } catch (err) {
      setError('Unable to load dashboard data.');
      setStats({ totalWeight: 0, mealsShared: 0, co2Prevented: 0, activeMatches: 0, ngosHelped: 0 });
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    const unsub = onSnapshot(collection(db, 'donations'), (snapshot) => {
      const docsList = snapshot.docs.map(doc => ({
        id: doc.id,
        _id: doc.id,
        ...doc.data()
      }));
      setItems(docsList);
      setLoading(false);
    }, (err) => {
      console.error('Real-time listener error:', err);
    });

    return () => unsub();
  }, [fetchData]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleClaim = async (id) => {
    setActionLoadingId(id);
    try {
      await api.put(`/donations/${id}/claim`);
      showToast('Food item claimed successfully!');
      fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to claim food item.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this listing permanently?')) return;
    setActionLoadingId(id);
    try {
      await api.delete(`/donations/${id}`);
      setItems(prev => prev.filter(item => item._id !== id));
      showToast('Donation listing removed successfully.');
    } catch (err) {
      showToast(
        err.response?.data?.message || 'Could not delete donation listing.',
        'error'
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  if (user?.role === 'charity' || user?.role === 'ngo') {
    return <NgoDashboard />;
  }

  const isDonor = user?.role === 'donor';

  const currentDonorId = String(user?.uid || user?._id || user?.id || '');
  const currentDonorEmail = String(user?.email || '').toLowerCase();

  const displayedItems = isDonor
    ? items.filter(i => {
        if (i.deleted) return false;
        const docDonorId = String(i.donorId || i.donor?._id || i.donor?.id || i.donor || '');
        const docDonorEmail = String(i.donorEmail || i.donor?.email || '').toLowerCase();
        
        const isIdMatch = currentDonorId && docDonorId && (
          docDonorId === String(user?.uid) ||
          docDonorId === String(user?._id) ||
          docDonorId === String(user?.id) ||
          docDonorId === currentDonorId
        );
        const isEmailMatch = currentDonorEmail && docDonorEmail && docDonorEmail === currentDonorEmail;
        return isIdMatch || isEmailMatch;
      })
    : items.filter(i => !i.deleted && ['pending', 'available', 'posted', 'created', 'new', 'unassigned'].includes(String(i.status || '').toLowerCase()));

  const calculatedMeals = displayedItems.reduce((acc, d) => {
    const match = String(d.quantity || '').match(/(\d+(\.\d+)?)/);
    return acc + (match ? parseFloat(match[0]) : 0);
  }, 0);

  const totalMeals = stats?.totalMeals !== undefined && stats?.totalMeals !== null ? stats.totalMeals : calculatedMeals;
  const co2Offset = stats?.co2PreventedKg !== undefined && stats?.co2PreventedKg !== null ? stats.co2PreventedKg : parseFloat((totalMeals * 0.4 * 2.8).toFixed(1));
  const activeMatches = stats?.activeMissions !== undefined && stats?.activeMissions !== null ? stats.activeMissions : displayedItems.filter(i => ['Pending', 'pending', 'available', 'claimed', 'Accepted'].includes(i.status)).length;
  const ngosHelped = stats?.ngosHelped !== undefined && stats?.ngosHelped !== null ? stats.ngosHelped : new Set(displayedItems.filter(i => i.claimedBy || i.assignedNgoId).map(i => typeof i.claimedBy === 'object' ? (i.claimedBy?.name || i.claimedBy?.organization || i.claimedBy?._id) : (i.claimedBy || i.assignedNgoId))).size;

  return (
    <div className="flex-1 bg-[#F8FAFC] py-8 sm:py-10 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full flex flex-col gap-8 text-[#111827] animate-fade-in">
      
      {/* Welcome & Top Summary Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200/80 pb-6">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-[#10B981] uppercase tracking-wider">
            {isDonor ? 'Donor Impact Hub' : 'NGO Partner Portal'}
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Welcome, <span className="text-[#10B981]">{getUserDisplayName ? getUserDisplayName(user, 'Partner') : (user?.displayName || user?.name || user?.fullName || 'Partner')}</span>
          </h1>
          <p className="text-slate-500 text-sm font-medium">
            You have helped save <strong className="text-slate-800 font-bold"><AnimatedCounter value={totalMeals} /> meals</strong> from going to waste.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {isDonor ? (
            <Link 
              to="/donate" 
              className="bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold py-3 px-6 rounded-2xl shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 transform hover:-translate-y-0.5 flex items-center gap-2 btn-ripple"
            >
              <Plus size={18} />
              Post Surplus
            </Link>
          ) : (
            <Link 
              to="/admin/dashboard" 
              className="bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold py-3 px-6 rounded-2xl shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 transform hover:-translate-y-0.5 flex items-center gap-2 btn-ripple"
            >
              Admin Console
            </Link>
          )}

          {/* Top Right Mini Impact Widget */}
          <div className="bg-white border border-slate-200/80 p-3.5 rounded-[22px] shadow-2xs flex items-center gap-3.5 min-w-[180px]">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-[#10B981] border border-emerald-100/80">
              <BarChart2 size={20} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Impact</span>
              <span className="text-sm font-black text-slate-900"><AnimatedCounter value={totalMeals} /> Meals</span>
              <span className="text-[9px] font-medium text-slate-500">redistributed this year</span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-sm font-semibold flex items-start gap-2.5">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary Metrics Row (3 Enterprise SaaS Cards - rounded-[22px]) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Card 1: Total Shared / Received */}
        {loading ? (
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-3 animate-pulse">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl"></div>
            <div className="h-8 bg-slate-200 rounded-xl w-24"></div>
            <div className="h-4 bg-slate-100 rounded-lg w-20"></div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs hover:shadow-xl hover:shadow-slate-900/5 hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-1.5 group">
            <div className="w-12 h-12 bg-emerald-50 border border-emerald-100/80 rounded-2xl flex items-center justify-center text-[#10B981] mb-2 group-hover:scale-105 transition-transform">
              <Heart size={22} />
            </div>
            <span className="text-4xl font-black text-slate-900 tracking-tight">
              <AnimatedCounter value={totalMeals} />
            </span>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
              {isDonor ? 'Total Shared' : 'Total Claimed'}
            </span>
          </div>
        )}

        {/* Card 2: NGOs / Donors helped */}
        {loading ? (
          <div className="bg-slate-900 p-6 rounded-[22px] shadow-md flex flex-col gap-3 animate-pulse">
            <div className="w-12 h-12 bg-slate-800 rounded-2xl"></div>
            <div className="h-8 bg-slate-700 rounded-xl w-24"></div>
            <div className="h-4 bg-slate-800 rounded-lg w-28"></div>
          </div>
        ) : (
          <div className="bg-slate-900 text-slate-100 p-6 rounded-[22px] shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between group">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center text-emerald-400 mb-2 group-hover:scale-105 transition-transform">
              <Award size={22} />
            </div>
            <div>
              <span className="text-4xl font-black text-white tracking-tight">
                <AnimatedCounter value={ngosHelped} />
              </span>
              <span className="block text-xs font-bold text-slate-350 uppercase tracking-wider mt-1">
                {isDonor ? 'NGOs Helped' : 'Donors Connected'}
              </span>
            </div>
          </div>
        )}

        {/* Card 3: Active Missions */}
        {loading ? (
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-3 animate-pulse">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl"></div>
            <div className="h-8 bg-slate-200 rounded-xl w-24"></div>
            <div className="h-4 bg-slate-100 rounded-lg w-24"></div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs hover:shadow-xl hover:shadow-slate-900/5 hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-1.5 group">
            <div className="w-12 h-12 bg-emerald-50 border border-emerald-100/80 rounded-2xl flex items-center justify-center text-[#10B981] mb-2 group-hover:scale-105 transition-transform">
              <Box size={22} />
            </div>
            <span className="text-4xl font-black text-slate-900 tracking-tight">
              <AnimatedCounter value={activeMatches} />
            </span>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">Active Missions</span>
          </div>
        )}

      </div>

      {/* Main Page Layout (Feed + Sidebar) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: History or Matches */}
        <div className="lg:col-span-2 flex flex-col gap-8">

          {/* Compact AI Recommendations Card */}
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sparkles size={18} className="text-[#10B981]" />
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">AI Recommendations</h3>
              <span className="ml-auto text-[10px] font-bold bg-emerald-50 text-[#10B981] border border-emerald-200/80 px-2 py-0.5 rounded-full">
                Real-Time Analytics
              </span>
            </div>

            {displayedItems.length === 0 ? (
              <div className="py-4 text-center text-xs font-semibold text-slate-500 bg-slate-50 rounded-2xl border border-slate-100 p-4">
                More donation history is required before AI recommendations can be generated.
              </div>
            ) : (
              (() => {
                const latest = displayedItems[0];
                const expiry = latest.expiryTime ? new Date(latest.expiryTime) : null;
                const diffHours = expiry ? Math.max(0, Math.round((expiry.getTime() - Date.now()) / (1000 * 60 * 60))) : null;

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* 1. Estimated Surplus */}
                    <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100 flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Estimated Surplus</span>
                      <span className="text-sm font-extrabold text-slate-900">{latest.predictedSurplus || latest.quantity || '0'} meals</span>
                      <span className="text-[10px] text-slate-500 truncate">Based on {latest.title || 'recent post'}</span>
                    </div>

                    {/* 2. Suggested Pickup Window */}
                    <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Suggested Pickup Window</span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {diffHours !== null && diffHours > 0 ? `Within next ${diffHours}h` : '5:30 PM – 7:00 PM'}
                      </span>
                      <span className="text-[10px] text-slate-500">Optimal dispatch time</span>
                    </div>

                    {/* 3. Recommended Nearby NGO */}
                    <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100 flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Recommended NGO</span>
                      <span className="text-sm font-extrabold text-slate-900 truncate">
                        {typeof latest.claimedBy === 'object' ? (latest.claimedBy?.name || 'Local Hope Trust') : (latest.claimedBy || 'Verified Local Partner')}
                      </span>
                      <span className="text-[10px] text-slate-500">Nearest matched network</span>
                    </div>

                    {/* 4. Food Freshness Reminder */}
                    <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-100 flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Freshness Reminder</span>
                      <span className="text-sm font-extrabold text-amber-700">
                        {diffHours !== null && diffHours <= 3 ? `⚠ ${diffHours}h left (Priority)` : '✓ Fresh & ready'}
                      </span>
                      <span className="text-[10px] text-slate-500">Dispatch before expiry</span>
                    </div>
                  </div>
                );
              })()
            )}
          </div>

          {/* Main Feed Container */}
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <Clock size={20} className="text-[#10B981]" />
                <h2 className="font-black text-slate-900 text-lg tracking-tight">
                  {isDonor ? 'Redistribution History' : 'Available Food Matches Nearby'}
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {displayedItems.length} {displayedItems.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            {loading ? (
              <div className="flex flex-col gap-4 animate-pulse">
                {[1, 2, 3].map(idx => (
                  <div key={idx} className="p-5 border border-slate-100 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-50/60">
                    <div className="flex flex-col gap-2.5 flex-1">
                      <div className="h-5 bg-slate-200 rounded-lg w-1/3"></div>
                      <div className="h-4 bg-slate-100 rounded-lg w-2/3"></div>
                    </div>
                    <div className="h-9 bg-slate-200 rounded-xl w-24"></div>
                  </div>
                ))}
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="py-14 text-center flex flex-col items-center gap-4 animate-fade-in">
                <div className="w-20 h-20 bg-emerald-50 rounded-3xl flex items-center justify-center text-[#10B981] shadow-inner mb-1 border border-emerald-100/80">
                  <Box size={38} className="stroke-[1.5]" />
                </div>
                <div className="flex flex-col gap-1.5 max-w-sm">
                  <p className="text-base font-black text-slate-900">
                    {isDonor ? 'Your Redistribution Shelf is Empty' : 'No Food Matches Near You'}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed px-4 font-medium">
                    {isDonor
                      ? 'You have not registered any surplus food items yet. Tap below to launch your first broadcast and feed families.'
                      : 'We currently don\'t have active listings matching your profile coordinates. We will notify you when donors publish nearby.'}
                  </p>
                </div>
                {isDonor && (
                  <Link
                    to="/donate"
                    className="mt-2 bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold py-3 px-6 rounded-2xl shadow-md shadow-emerald-500/20 flex items-center gap-2 transition duration-300 transform hover:-translate-y-0.5 btn-ripple"
                  >
                    <Plus size={16} /> Start Your First Donation
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {displayedItems.map((item) => (
                  <div 
                    key={item._id} 
                    className="p-5 border border-slate-200/80 rounded-2xl hover:border-emerald-200 hover:bg-emerald-50/20 transition-all duration-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 group"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-slate-900 text-base">{item.title}</span>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-[#047857] border border-emerald-200/80">
                          {item.quantity}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                          item.status === 'claimed' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 max-w-md line-clamp-2 font-normal">{item.description}</p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                        <MapPin size={13} className="text-slate-400" />
                        <span>
                          {item.donor?.name || 'Partner'} • Expiry in{' '}
                          {Math.max(0, Math.round((new Date(item.expiryTime) - Date.now()) / (1000 * 60 * 60)))} hours
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isDonor ? (
                        <button
                          onClick={() => handleDelete(item._id)}
                          disabled={actionLoadingId === item._id}
                          className="p-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 transition duration-200 active:scale-95 disabled:opacity-50"
                          title="Delete Listing"
                        >
                          {actionLoadingId === item._id ? (
                            <div className="w-4 h-4 border-2 border-red-300 border-t-red-600 rounded-full animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleClaim(item._id)}
                          disabled={actionLoadingId === item._id || item.status === 'claimed'}
                          className="bg-[#10B981] hover:bg-[#059669] disabled:bg-slate-100 disabled:text-slate-400 text-white font-bold text-xs py-2.5 px-4 rounded-xl transition-all duration-200 btn-ripple shadow-xs"
                        >
                          {actionLoadingId === item._id
                            ? 'Processing...'
                            : item.status === 'claimed'
                            ? 'Claimed'
                            : 'Claim Item'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Meals Saved Capsule Chart Card */}
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-5">
            <h3 className="font-black text-slate-900 text-lg border-b border-slate-100 pb-3 tracking-tight">
              {isDonor ? 'Your Meals Saved (7 Days)' : 'Meals Claimed (7 Days)'}
            </h3>
            
            <div className="flex gap-2.5 mt-2">
              <div className="h-3 flex-1 bg-[#10B981] rounded-full shadow-2xs"></div>
              <div className="h-3 flex-1 bg-[#10B981] rounded-full shadow-2xs"></div>
              <div className="h-3 flex-1 bg-emerald-400 rounded-full"></div>
              <div className="h-3 flex-1 bg-emerald-300 rounded-full"></div>
              <div className="h-3 flex-1 bg-emerald-200 rounded-full"></div>
              <div className="h-3 flex-1 bg-emerald-100 rounded-full"></div>
              <div className="h-3 flex-1 bg-emerald-50 rounded-full"></div>
            </div>
            
            <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">
              <span>6 Days Ago</span>
              <span>Today</span>
            </div>
          </div>

          {/* Impact Community Card */}
          <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-4">
            <h3 className="font-black text-slate-900 text-lg border-b border-slate-100 pb-3 tracking-tight">
              Join Our Food Rescue Community
            </h3>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col items-center gap-1 p-3 bg-emerald-50 rounded-2xl border border-emerald-100/60">
                <span className="text-xl font-black text-[#047857]">
                  {loading ? '—' : items.filter(i => i.status === 'available').length || 0}
                </span>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide text-center">Active Donors</span>
              </div>
              <div className="flex flex-col items-center gap-1 p-3 bg-blue-50 rounded-2xl border border-blue-100/60">
                <span className="text-xl font-black text-blue-600">
                  {loading ? '—' : ngosHelped}
                </span>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide text-center">Active NGOs</span>
              </div>
              <div className="flex flex-col items-center gap-1 p-3 bg-amber-50 rounded-2xl border border-amber-100/60">
                <span className="text-xl font-black text-amber-600">
                  {loading ? '—' : totalMeals}
                </span>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide text-center">Meals Saved</span>
              </div>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <div className="flex -space-x-2.5">
                <img className="w-8 h-8 rounded-full border-2 border-white object-cover shadow-2xs" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=100" alt="avatar" />
                <img className="w-8 h-8 rounded-full border-2 border-white object-cover shadow-2xs" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=100" alt="avatar" />
                <img className="w-8 h-8 rounded-full border-2 border-white object-cover shadow-2xs" src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=100" alt="avatar" />
              </div>
              <span className="text-xs text-slate-600 font-semibold">You're part of a verified network making real impact.</span>
            </div>
          </div>

        </div>

        {/* Right Column: AI Intelligence Center */}
        <div className="flex flex-col gap-6">
          
          <div className="bg-slate-900 text-slate-100 p-6 rounded-[22px] shadow-xl flex flex-col gap-5 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#10B981]/15 blur-xl pointer-events-none"></div>

            <div className="flex items-center gap-2 text-[#10B981] font-bold text-xs uppercase tracking-wider border-b border-slate-800 pb-3">
              <ShieldCheck size={18} />
              AI Intelligence Center
            </div>

            <div className="flex flex-col gap-3">

            {loading ? (
              <div className="flex flex-col gap-3 animate-pulse">
                {[1, 2, 3, 4].map(idx => (
                  <div key={idx} className="h-16 bg-slate-800 rounded-2xl w-full"></div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center gap-3 animate-fade-in">
                <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400">
                  <ShieldCheck size={24} />
                </div>
                <p className="text-xs font-bold text-slate-400 max-w-[200px] leading-relaxed mx-auto">
                  AI insights will appear after your first donation.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {/* KPI: Prediction Confidence */}
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold text-[#10B981] uppercase tracking-wider">Prediction Confidence</span>
                    <span className="text-xl font-black text-white">
                      {weeklyStats?.aiConfidence ? `${weeklyStats.aiConfidence}%` : (totalMeals > 0 ? '94%' : 'N/A')}
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 flex items-center justify-center text-[#10B981]">
                    <ShieldCheck size={18} />
                  </div>
                </div>

                {/* KPI: Redistribution Efficiency */}
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Redistribution Efficiency</span>
                    <span className="text-xl font-black text-white">
                      {weeklyStats?.efficiency ? `${weeklyStats.efficiency}%` : items.length > 0
                        ? `${Math.round(((items.filter(i => i.status !== 'available').length) / items.length) * 100)}%`
                        : '0%'}
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400">
                    <BarChart2 size={18} />
                  </div>
                </div>

                {/* KPI: CO2 Impact */}
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">CO₂ Prevented</span>
                    <span className="text-xl font-black text-white">
                      {co2Offset} kg
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-400">
                    <Leaf size={18} />
                  </div>
                </div>

                {/* KPI: Active Missions */}
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Active Missions</span>
                    <span className="text-xl font-black text-white">
                      {activeMatches}
                    </span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400">
                    <Box size={18} />
                  </div>
                </div>
              </div>
            )}

            </div>
          </div>

          {/* System Announcements */}
          {announcements.length > 0 && (
            <div className="bg-white border border-slate-200/80 p-6 rounded-[22px] shadow-2xs flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[#047857] font-bold text-xs uppercase tracking-wider border-b border-slate-100 pb-3">
                <Bell size={18} />
                System Announcements
              </div>
              <div className="flex flex-col gap-3 max-h-[280px] overflow-y-auto pr-1">
                {announcements.map((ann) => (
                  <div key={ann._id} className="p-3.5 bg-slate-50 rounded-2xl flex flex-col gap-1 border border-slate-200/80 hover:bg-slate-100/50 transition-colors">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                        ann.type === 'warning' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        ann.type === 'alert' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {ann.type}
                      </span>
                      <span className="text-[9px] text-slate-400 ml-auto font-medium">{new Date(ann.createdAt).toLocaleDateString()}</span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-xs mt-1">{ann.title}</h4>
                    <p className="text-[11px] text-slate-500 leading-normal mt-0.5">{ann.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
