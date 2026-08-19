import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../utils/api';
import {
  Menu, X, LogOut, LayoutDashboard, Gift, HandHelping,
  Utensils, BarChart2, LogIn, UserPlus, Star, Bell,
  ChevronDown, User, Settings, ClipboardList, AlertCircle, TrendingUp, Trophy, Award, Activity, BrainCircuit
} from 'lucide-react';

import { db } from '../lib/firebase';
import { collection, onSnapshot, updateDoc, deleteDoc, doc } from 'firebase/firestore';

export default function Navbar() {
  const { user, logout, getUserDisplayName } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen]   = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen]     = useState(false);
  const [notifications, setNotifications] = useState([]);

  const profileRef = useRef(null);
  const notifRef   = useRef(null);

  const navDisplayName = getUserDisplayName ? getUserDisplayName(user) : (user?.displayName || user?.name || user?.fullName || 'User');

  // Safe Date conversion helper
  const parseSafeDate = (value) => {
    if (!value) return null;
    try {
      let d = null;
      if (typeof value?.toDate === 'function') {
        d = value.toDate();
      } else if (value instanceof Date) {
        d = value;
      } else if (typeof value === 'object' && typeof value.seconds === 'number') {
        d = new Date(value.seconds * 1000);
      } else if (typeof value === 'string' || typeof value === 'number') {
        d = new Date(value);
      }
      return d && !isNaN(d.getTime()) ? d : null;
    } catch (e) {
      return null;
    }
  };

  const isHome = location.pathname === '/';
  const isActive = (path) => location.pathname === path;

  // ── Firestore Realtime Listener for Notifications ─────────────────────────
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    const currentUserId = String(user.uid || user._id || user.id || '');
    const userRole = String(user.role || '').toLowerCase();
    const colRef = collection(db, 'notifications');

    const unsub = onSnapshot(colRef, (snapshot) => {
      const allNotifs = snapshot.docs.map(d => {
        const data = d.data();
        const readBy = Array.isArray(data.readBy) ? data.readBy.map(String) : [];
        const nUserId = String(data.userId || '');

        const isForUser = nUserId === currentUserId ||
                          nUserId === 'all' ||
                          (nUserId === 'ngo' && (userRole === 'charity' || userRole === 'ngo')) ||
                          (nUserId === 'donor' && userRole === 'donor') ||
                          (nUserId === 'admin' && userRole === 'admin');

        const isRead = !!(data.isRead || data.read || (currentUserId && readBy.includes(currentUserId)));

        return {
          id: d.id,
          _id: d.id,
          ...data,
          isForUser,
          isRead,
          read: isRead,
          readBy
        };
      });

      const userNotifs = allNotifs
        .filter(n => n.isForUser)
        .sort((a, b) => {
          const dateA = parseSafeDate(a.createdAt) || new Date(0);
          const dateB = parseSafeDate(b.createdAt) || new Date(0);
          return dateB - dateA;
        });

      setNotifications(userNotifs);
    }, (err) => {
      console.error('Firestore notification listener error:', err);
    });

    return () => unsub();
  }, [user]);

  const unreadCount = notifications.filter(n => !n.isRead && !n.read).length;

  // Close dropdowns on outside click
  useEffect(() => {
    const handle = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current   && !notifRef.current.contains(e.target))   setNotifOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const markAllRead = async () => {
    if (notifications.length === 0 || unreadCount === 0 || isMarkingAll) return;
    const currentUserId = String(user?.uid || user?._id || user?.id || '');
    const userRole = String(user?.role || '').toLowerCase();
    if (!currentUserId) return;

    setIsMarkingAll(true);
    const previousNotifications = [...notifications];
    const nowIso = new Date().toISOString();

    setNotifications(prev => prev.map(n => ({
      ...n,
      isRead: true,
      read: true,
      readBy: Array.from(new Set([...(n.readBy || []).map(String), currentUserId]))
    })));

    try {
      const updatePromises = notifications.map(async (n) => {
        const notifId = n.id || n._id;
        if (!notifId) return;
        const docRef = doc(db, 'notifications', notifId);
        const existingReadBy = Array.isArray(n.readBy) ? n.readBy.map(String) : [];
        const updatedReadBy = Array.from(new Set([...existingReadBy, currentUserId]));

        await updateDoc(docRef, {
          isRead: true,
          read: true,
          readAt: nowIso,
          updatedAt: nowIso,
          readBy: updatedReadBy
        });
      });

      await Promise.all(updatePromises);

      try {
        await api.patch('/notifications/read-all', { userId: currentUserId, userRole });
      } catch (backendErr) {
        console.warn('Backend patch read-all warning:', backendErr);
      }

      addToast('All notifications marked as read.', 'success');
    } catch (e) {
      console.error('Error marking all as read:', e);
      setNotifications(previousNotifications);
      addToast('Unable to mark notifications as read. Please try again.', 'error');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const markSingleRead = async (id) => {
    const target = notifications.find(n => n.id === id || n._id === id);
    if (!target || target.isRead || target.read) return;

    const currentUserId = String(user?.uid || user?._id || user?.id || '');
    if (!currentUserId) return;

    const previousNotifications = [...notifications];

    // Optimistic UI update
    setNotifications(prev => prev.map(n => (n.id === id || n._id === id) ? {
      ...n,
      isRead: true,
      read: true,
      readBy: Array.from(new Set([...(n.readBy || []).map(String), currentUserId]))
    } : n));

    try {
      const nowIso = new Date().toISOString();
      const docRef = doc(db, 'notifications', id);
      const existingReadBy = Array.isArray(target.readBy) ? target.readBy.map(String) : [];
      const updatedReadBy = Array.from(new Set([...existingReadBy, currentUserId]));

      await updateDoc(docRef, {
        isRead: true,
        read: true,
        readAt: nowIso,
        updatedAt: nowIso,
        readBy: updatedReadBy
      });

      try {
        await api.patch(`/notifications/${id}/read`);
      } catch (err) {
        console.warn('Backend single read patch error:', err);
      }
    } catch (e) {
      console.error('Error marking single notification as read:', e);
      setNotifications(previousNotifications);
      addToast('Unable to mark notification as read.', 'error');
    }
  };

  const deleteNotification = async (id, e) => {
    if (e) e.stopPropagation();
    if (!id) return;

    const previousNotifications = [...notifications];

    // Optimistic UI removal
    setNotifications(prev => prev.filter(n => (n.id || n._id) !== id));

    try {
      // Delete document directly from Firestore
      const docRef = doc(db, 'notifications', id);
      await deleteDoc(docRef);

      // Call Backend API endpoint
      try {
        await api.delete(`/notifications/${id}`);
      } catch (apiErr) {
        console.warn('Backend notification delete API warning:', apiErr);
      }

      addToast('Notification deleted', 'info');
    } catch (err) {
      console.error('Error deleting notification:', err);
      setNotifications(previousNotifications);
      addToast('Unable to delete notification.', 'error');
    }
  };

  const navLinks = [
    { name: 'Dashboard',    path: '/dashboard',    icon: LayoutDashboard, show: !!user && user.role !== 'admin' },
    { name: 'Admin Console',path: '/admin/dashboard', icon: LayoutDashboard, show: !!user && user.role === 'admin' },
    { name: 'Donate Food',  path: '/donate',       icon: Gift,            show: user?.role === 'donor' },
    { name: 'My Donations', path: '/my-donations', icon: ClipboardList,   show: user?.role === 'donor' },
    { name: 'Platform Impact', path: '/impact',       icon: TrendingUp,      show: !!user && user.role !== 'admin' },
    { name: 'AI Insights',  path: '/ngo/ai-insights', icon: BrainCircuit,   show: !!user && (user.role === 'charity' || user.role === 'ngo') },
  ];

  const handleLogout = () => {
    logout();
    addToast('Logged out successfully. See you soon!', 'success');
    navigate('/');
    setProfileOpen(false);
    setMobileOpen(false);
  };

  const notifTypeColor = (type) => ({
    success: 'bg-emerald-50 text-[#059669] border-emerald-100',
    info:    'bg-blue-50 text-blue-600 border-blue-100',
    achievement: 'bg-amber-50 text-amber-600 border-amber-100',
  }[type] || 'bg-slate-50 text-slate-600 border-slate-100');

  return (
    <nav className={`sticky top-0 z-50 transition-all duration-300 px-4 sm:px-6 md:px-8 h-[70px] flex items-center ${
      isHome
        ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs'
        : 'bg-slate-950/95 backdrop-blur-md border-b border-white/10'
    }`}>
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 w-full">

        {/* ── Logo ─────────────────────────────────────────────────────── */}
        <Link to="/" className="flex items-center gap-2.5 group flex-shrink-0">
          <div className="bg-[#10B981] p-2 rounded-xl text-white flex items-center justify-center shadow-md shadow-emerald-500/10 group-hover:scale-105 transition-transform">
            <Utensils size={20} />
          </div>
          <div className="flex flex-col leading-none">
            <div className="flex items-baseline gap-0.5">
              <span className={`font-extrabold text-xl tracking-tight transition-colors ${isHome ? 'text-slate-900' : 'text-white'}`}>
                FoodShare
              </span>
              <span className="text-[#10B981] font-bold text-xl">AI</span>
            </div>
            <span className={`text-[8px] font-bold tracking-wider mt-0.5 hidden sm:block ${isHome ? 'text-slate-400' : 'text-slate-500'}`}>
              SMART REDISTRIBUTION
            </span>
          </div>
        </Link>

        {/* ── Desktop Nav Links ─────────────────────────────────────────── */}
        <div className="hidden md:flex items-center gap-1.5">
          {user ? (
            navLinks.filter(l => l.show).map(link => {
              const Icon = link.icon;
              const active = isActive(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-sm font-bold transition-all duration-200 nav-link-hover ${
                    active
                      ? isHome
                        ? 'text-[#10B981] bg-emerald-50 border border-emerald-200/80 shadow-2xs'
                        : 'text-emerald-400 bg-emerald-500/15 border border-emerald-500/30'
                      : isHome
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60 border border-transparent'
                        : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon size={15} />
                  {link.name}
                </Link>
              );
            })
          ) : (
            <div className="flex items-center gap-6">
              <Link to="/" className={`text-sm font-semibold transition-colors nav-link-hover ${isHome ? 'text-slate-700 hover:text-[#10B981]' : 'text-slate-300 hover:text-white'}`}>
                Home
              </Link>
              <Link to="/analytics" className={`text-sm font-semibold transition-colors nav-link-hover ${isHome ? 'text-slate-700 hover:text-[#10B981]' : 'text-slate-300 hover:text-white'}`}>
                Impact
              </Link>
              <Link to="/about" className={`text-sm font-semibold transition-colors nav-link-hover ${isHome ? 'text-slate-700 hover:text-[#10B981]' : 'text-slate-300 hover:text-white'}`}>
                About
              </Link>
              <Link to="/login" className={`text-sm font-semibold transition-colors nav-link-hover ${isHome ? 'text-slate-700 hover:text-[#10B981]' : 'text-slate-300 hover:text-white'}`}>
                Sign In
              </Link>
              <Link 
                to="/register" 
                className="bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold py-2.5 px-5 rounded-xl shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 transform hover:-translate-y-0.5 btn-ripple flex items-center gap-2"
              >
                Donate
              </Link>
            </div>
          )}
        </div>

        {/* ── Desktop Right Side: Notifs + Profile ─────────────────────── */}
        {user && (
          <div className="hidden md:flex items-center gap-2">

            {/* Notification Bell */}
            {user && (
              <div ref={notifRef} className="relative">
              <button
                onClick={() => { setNotifOpen(!notifOpen); setProfileOpen(false); }}
                className={`relative p-2.5 rounded-xl border transition-all ${
                  isHome
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4.5 h-4.5 min-w-[18px] bg-red-500 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center leading-none px-1">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {notifOpen && (
                <div 
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-100 rounded-2xl shadow-xl shadow-slate-950/10 overflow-hidden z-50 animate-fadeIn"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-50">
                    <span className="font-extrabold text-slate-900 text-sm">Notifications</span>
                    {unreadCount > 0 && (
                      <button 
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          markAllRead();
                        }} 
                        disabled={isMarkingAll}
                        className="text-[11px] font-bold text-[#10B981] hover:text-[#059669] hover:underline disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-1"
                      >
                        {isMarkingAll ? 'Marking...' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="py-10 px-4 text-center text-xs font-semibold text-slate-400">
                      You're all caught up.
                    </div>
                  ) : (
                    <div className="flex flex-col divide-y divide-slate-50 max-h-72 overflow-y-auto">
                      {notifications.map(n => {
                        const isUnread = !n.isRead && !n.read;
                        return (
                          <div 
                            key={n.id || n._id} 
                            onClick={() => markSingleRead(n.id || n._id)}
                            className={`px-4 py-3 flex gap-3 items-start transition hover:bg-slate-50 cursor-pointer relative group ${isUnread ? 'bg-emerald-50/40' : ''}`}
                          >
                            <span className={`mt-0.5 text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md border flex-shrink-0 ${notifTypeColor(n.type)}`}>
                              {n.type || 'info'}
                            </span>
                            <div className="flex flex-col gap-0.5 flex-1 min-w-0 pr-6">
                              {n.title && <p className="text-xs text-slate-900 font-bold leading-tight pr-4">{n.title}</p>}
                              <p className="text-xs text-slate-600 font-medium leading-snug pr-4">{n.message || n.text}</p>
                              <span className="text-[10px] text-slate-400">
                                {(() => {
                                  const parsed = parseSafeDate(n.createdAt);
                                  return parsed ? parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (n.time || 'Just now');
                                })()}
                              </span>
                            </div>
                            {isUnread && <span className="w-2 h-2 rounded-full bg-[#10B981] flex-shrink-0 mt-1.5 mr-6" />}

                            {/* Individual Delete Button (X) */}
                            <button
                              type="button"
                              onClick={(e) => deleteNotification(n.id || n._id, e)}
                              className="absolute top-2.5 right-2.5 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer z-10"
                              title="Delete notification"
                              aria-label="Delete notification"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => { setProfileOpen(!profileOpen); setNotifOpen(false); }}
                className={`flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-xl border transition-all ${
                  isHome
                    ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[#10B981] text-xs font-extrabold uppercase">
                  {navDisplayName.charAt(0)}
                </div>
                <div className="text-left hidden lg:block">
                  <div className={`text-xs font-bold leading-none ${isHome ? 'text-slate-800' : 'text-white'}`}>
                    {navDisplayName}
                  </div>
                  <div className="text-[10px] text-slate-400 capitalize mt-0.5">
                    {user.role}
                  </div>
                </div>
                <ChevronDown
                  size={14}
                  className={`transition-transform ${profileOpen ? 'rotate-180' : ''} ${
                    isHome ? 'text-slate-500' : 'text-slate-400'
                  }`}
                />
              </button>

              {/* Profile Dropdown Menu */}
              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-100 rounded-2xl shadow-xl shadow-slate-950/10 overflow-hidden z-50 animate-slide-down">
                  <div className="px-4 py-3 border-b border-slate-50 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#10B981]/20 flex items-center justify-center text-[#10B981] text-sm font-extrabold uppercase">
                      {navDisplayName.charAt(0)}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{navDisplayName}</p>
                      <p className="text-[10px] text-slate-400 capitalize">{user.role} Account</p>
                    </div>
                  </div>

                  <div className="py-1.5">
                    {user.role === 'donor' && (
                      <>
                        <Link to="/my-donations" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                          <ClipboardList size={15} className="text-slate-400" /> My Donations
                        </Link>
                        <Link to="/certificate" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                          <Award size={15} className="text-slate-400" /> My Certificate
                        </Link>
                        <Link to="/donate" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                          <Gift size={15} className="text-slate-400" /> Post Surplus
                        </Link>
                      </>
                    )}
                    <Link to="/dashboard" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                      <LayoutDashboard size={15} className="text-slate-400" /> Dashboard
                    </Link>
                    <Link to="/analytics" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                      <BarChart2 size={15} className="text-slate-400" /> Impact Analytics
                    </Link>
                    <Link to="/leaderboard" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                      <Trophy size={15} className="text-slate-400" /> Leaderboard
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 py-1.5">
                    <Link to="/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-medium">
                      <Settings size={15} className="text-slate-400" /> Account Settings
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 py-1.5">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition font-medium"
                    >
                      <LogOut size={15} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Mobile: Bell + Hamburger ──────────────────────────────────── */}
        <div className="flex md:hidden items-center gap-2">
          {user && (
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className={`relative p-2 rounded-xl border transition-all ${isHome ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-white/5 border-white/10 text-slate-400'}`}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[8px] font-extrabold rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-slate-100 rounded-2xl shadow-xl z-50">
                  <div className="px-4 py-3 border-b border-slate-50 flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-sm">Notifications</span>
                    {unreadCount > 0 && (
                      <button 
                        onClick={markAllRead} 
                        disabled={isMarkingAll}
                        className="text-[11px] font-bold text-[#10B981] hover:text-[#059669] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isMarkingAll ? 'Marking...' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center text-xs font-semibold text-slate-400">
                      You're all caught up.
                    </div>
                  ) : (
                    <div className="flex flex-col divide-y divide-slate-50 max-h-60 overflow-y-auto">
                      {notifications.map(n => {
                        const isUnread = !n.isRead && !n.read;
                        return (
                          <div 
                            key={n.id || n._id} 
                            onClick={() => markSingleRead(n.id || n._id)}
                            className={`px-4 py-3 flex gap-3 items-start cursor-pointer ${isUnread ? 'bg-emerald-50/40' : ''}`}
                          >
                            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                              {n.title && <p className="text-xs text-slate-900 font-bold leading-tight">{n.title}</p>}
                              <p className="text-xs text-slate-600 font-medium leading-snug">{n.message || n.text}</p>
                              <span className="text-[10px] text-slate-400">{n.time || 'Just now'}</span>
                            </div>
                            {isUnread && <span className="w-2 h-2 rounded-full bg-[#10B981] flex-shrink-0 mt-1.5" />}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className={`p-2 rounded-xl transition-colors ${isHome ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300 hover:bg-white/5'}`}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* ── Mobile Menu ───────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div className={`md:hidden mt-3 pt-4 border-t flex flex-col gap-1 ${isHome ? 'border-slate-100' : 'border-white/10'}`}>
          {user ? (
            <>
              {/* User header */}
              <div className={`mx-2 mb-2 flex items-center gap-3 p-3 rounded-2xl ${isHome ? 'bg-slate-50' : 'bg-white/5'}`}>
                <div className="w-10 h-10 rounded-full bg-[#059669]/20 flex items-center justify-center text-[#059669] text-sm font-extrabold uppercase">
                  {navDisplayName.charAt(0)}
                </div>
                <div>
                  <p className={`text-sm font-bold ${isHome ? 'text-slate-900' : 'text-white'}`}>{navDisplayName}</p>
                  <p className="text-xs text-slate-400 capitalize">{user.role}</p>
                </div>
              </div>

              {navLinks.filter(l => l.show).map(link => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`flex items-center gap-3 mx-2 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                      isActive(link.path)
                        ? 'bg-[#059669] text-white shadow-md shadow-emerald-500/20'
                        : isHome
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon size={18} />
                    {link.name}
                  </Link>
                );
              })}

              <Link to="/analytics" className={`flex items-center gap-3 mx-2 px-4 py-3 rounded-xl text-sm font-semibold ${isHome ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300 hover:bg-white/5'}`}>
                <BarChart2 size={18} /> Impact Analytics
              </Link>
              <Link to="/profile" className={`flex items-center gap-3 mx-2 px-4 py-3 rounded-xl text-sm font-semibold ${isHome ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300 hover:bg-white/5'}`}>
                <Settings size={18} /> Account Settings
              </Link>

              <div className="mx-2 mt-2 pt-3 border-t border-slate-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm font-bold hover:bg-red-100 transition"
                >
                  <LogOut size={16} /> Sign Out
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2 mx-2 pb-2">
              <Link to="/" className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold ${isHome ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'border-white/10 text-slate-300 hover:bg-white/5'}`}>
                Home
              </Link>
              <Link to="/analytics" className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold ${isHome ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'border-white/10 text-slate-300 hover:bg-white/5'}`}>
                Impact
              </Link>
              <Link to="/about" className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold ${isHome ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'border-white/10 text-slate-300 hover:bg-white/5'}`}>
                About
              </Link>
              <Link to="/login" className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold ${isHome ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'border-white/10 text-slate-300 hover:bg-white/5'}`}>
                Sign In
              </Link>
              <Link to="/register" className="flex items-center justify-center gap-2 py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold shadow-lg shadow-emerald-500/20 btn-ripple">
                Donate
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
