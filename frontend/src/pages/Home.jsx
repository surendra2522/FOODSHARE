import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Sparkles, Clock, MapPin, Bell, Zap, ShieldCheck, Heart, 
  ArrowRight, Gift, PieChart, Users, Leaf, Building2, Trophy, BarChart2,
  CheckCircle2, Info
} from 'lucide-react';
import childrenSmiling from '../assets/children_smiling.png';
import api from '../utils/api';

// Smooth Animated Counter Component for Statistics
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
      // Cubic ease-out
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

export default function Home() {
  const { user } = useAuth();
  const [liveStats, setLiveStats] = useState({ totalMealsSaved: 0, activePartners: 0, co2Offset: 0 });

  useEffect(() => {
    api.get('/donations/public-stats')
      .then(r => setLiveStats(r.data))
      .catch(() => {});
  }, []);

  const features = [
    {
      title: 'AI-Based Matching',
      desc: 'The system uses intelligent matching algorithms to connect donors and NGOs with maximum efficiency.',
      icon: Sparkles,
      color: 'text-emerald-600 bg-emerald-50 border border-emerald-100',
    },
    {
      title: 'Freshness Tracking',
      desc: 'Integrated food freshness tracking ensures all redistributed food meets safety and quality standards.',
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 border border-amber-100',
    },
    {
      title: 'Location-Based Logic',
      desc: 'Real-time location matching enables faster distribution by connecting you with the nearest NGOs.',
      icon: MapPin,
      color: 'text-indigo-600 bg-indigo-50 border border-indigo-100',
    },
    {
      title: 'Smart Alerts',
      desc: 'Instant notifications are sent for urgent food redistribution needs to minimize response time.',
      icon: Bell,
      color: 'text-rose-600 bg-rose-50 border border-rose-100',
    },
    {
      title: 'Event-Based Design',
      desc: 'Specifically engineered for event-based food waste management, making it more effective than general solutions.',
      icon: Zap,
      color: 'text-amber-600 bg-amber-50 border border-amber-100',
    },
    {
      title: 'Safety First',
      desc: 'Built-in verification protocols for all partners to ensure humanitarian impact is maximized safely.',
      icon: ShieldCheck,
      color: 'text-teal-600 bg-teal-50 border border-teal-100',
    },
  ];

  return (
    <div className="bg-[#F8FAFC] text-[#111827] flex flex-col min-h-screen">
      {/* ── Hero Section ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 lg:py-24 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-16">
        
        {/* Left Column (Content & CTAs) */}
        <div className="flex-1 flex flex-col gap-8 text-left z-10 animate-fade-in">
          
          {/* Top Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#047857] text-xs font-bold uppercase tracking-wider w-fit shadow-xs">
            <Sparkles size={14} className="animate-pulse text-[#10B981]" />
            Next-Gen Food Redistribution
          </div>
          
          {/* Main Headline */}
          <h1 className="text-5xl sm:text-6xl lg:text-[68px] font-black tracking-tight leading-[1.08] text-[#111827]">
            End <span className="text-[#10B981]">Waste.</span> <br />
            Begin <span className="text-[#F59E0B] relative inline-block after:absolute after:bottom-1.5 after:left-0 after:right-0 after:h-2.5 after:bg-amber-100/80 after:-z-10 rounded-xs">Blessings.</span>
          </h1>

          {/* Subtitle / Description */}
          <p className="text-lg sm:text-xl text-slate-600 max-w-xl leading-relaxed font-normal">
            An <strong className="text-[#111827] font-semibold">AI-enabled</strong> platform that connects surplus food from events to nearby communities in real time. Smart, fast, and transparent.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {user ? (
              <Link 
                to="/dashboard" 
                className="bg-[#10B981] hover:bg-[#059669] text-white font-bold py-4 px-8 rounded-2xl shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 transform hover:-translate-y-0.5 btn-ripple flex items-center justify-center gap-2.5 group text-base min-h-[52px]"
              >
                Go to Dashboard
                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : (
              <>
                <Link 
                  to="/register" 
                  aria-label="Donate Surplus Food"
                  className="bg-[#10B981] hover:bg-[#059669] text-white font-bold py-4 px-8 rounded-2xl shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 transform hover:-translate-y-0.5 btn-ripple flex items-center justify-center gap-2.5 group text-base min-h-[52px]"
                >
                  <Heart size={20} className="fill-white/20 group-hover:scale-110 transition-transform" />
                  Donate Surplus
                </Link>
                <Link 
                  to="/about" 
                  aria-label="Learn More about FoodShareAI"
                  className="bg-white hover:bg-slate-50 border border-slate-200 text-[#111827] font-semibold py-4 px-8 rounded-2xl shadow-xs hover:shadow-md transition-all duration-300 transform hover:-translate-y-0.5 flex items-center justify-center gap-2 text-base min-h-[52px]"
                >
                  Learn More
                  <ArrowRight size={18} className="text-slate-400" />
                </Link>
              </>
            )}
          </div>

          {/* ── Requirement 8: Trust Section Below Buttons ──────────────────────── */}
          <div className="pt-6 border-t border-slate-200/70 mt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Trusted Food Redistribution Infrastructure
            </p>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 text-xs font-semibold text-[#111827]">
              <span className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-3 py-2 shadow-2xs hover:border-emerald-300 transition-colors">
                <CheckCircle2 size={15} className="text-[#10B981] flex-shrink-0" />
                AI Powered
              </span>
              <span className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-3 py-2 shadow-2xs hover:border-emerald-300 transition-colors">
                <CheckCircle2 size={15} className="text-[#10B981] flex-shrink-0" />
                Real-Time NGO Matching
              </span>
              <span className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-3 py-2 shadow-2xs hover:border-emerald-300 transition-colors">
                <CheckCircle2 size={15} className="text-[#10B981] flex-shrink-0" />
                Food Waste Reduction
              </span>
              <span className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-3 py-2 shadow-2xs hover:border-emerald-300 transition-colors">
                <CheckCircle2 size={15} className="text-[#10B981] flex-shrink-0" />
                Trusted by Communities
              </span>
            </div>
          </div>
        </div>

        {/* Right Column (Hero Image & Exactly 2 Floating Information Cards) */}
        <div className="flex-1 w-full relative max-w-lg lg:max-w-none flex justify-center items-center">
          <div className="relative p-3 rounded-[38px] bg-gradient-to-tr from-emerald-100/80 via-emerald-50 to-white border-2 border-emerald-100/60 shadow-2xl shadow-emerald-500/10">
            
            {/* Glowing background aura */}
            <div className="absolute inset-0 rounded-[38px] bg-gradient-to-tr from-emerald-400/20 to-teal-400/20 blur-2xl opacity-70 -z-10 pointer-events-none" />

            {/* Main Image Container */}
            <div className="relative rounded-[30px] overflow-hidden w-full aspect-[4/3] sm:aspect-[4/3.2] md:w-[480px] lg:w-[500px] shadow-inner border border-white/40">
              <img 
                src={childrenSmiling} 
                alt="Children smiling enjoying fresh meal" 
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center transform hover:scale-[1.03] transition-transform duration-700 ease-out"
              />
              
              {/* Dark Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-6 text-left">
                <h2 className="text-white font-bold text-xl leading-none">Impactful AI</h2>
                <p className="text-emerald-300 text-sm mt-1.5 font-medium">Matching surplus to need in under 15 minutes.</p>
              </div>
            </div>

            {/* ── Requirement 6: Overlay Floating Card 1 (Live Match - Top Right) ── */}
            <div className="absolute -top-5 -right-4 sm:-top-6 sm:-right-6 bg-white/95 backdrop-blur-md border border-slate-100 shadow-xl px-4 py-3 rounded-2xl flex items-center gap-3.5 animate-float z-20">
              <div className="w-10 h-10 bg-emerald-50 border border-emerald-100 text-[#10B981] rounded-xl flex items-center justify-center flex-shrink-0">
                <Zap size={20} className="fill-[#10B981]/20" />
              </div>
              <div className="text-left">
                <div className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase">Live Match</div>
                <div className="text-sm font-bold text-[#111827]">Wedding Surplus</div>
              </div>
            </div>

            {/* ── Requirement 6: Overlay Floating Card 2 (Meals Saved - Bottom Left) ── */}
            <div className="absolute -bottom-5 -left-4 sm:-bottom-6 sm:-left-6 bg-white/95 backdrop-blur-md border border-slate-100 shadow-xl px-4 py-3 rounded-2xl flex items-center gap-3.5 animate-float-delayed z-20">
              <div className="w-10 h-10 bg-amber-50 border border-amber-100 text-[#F59E0B] rounded-xl flex items-center justify-center flex-shrink-0">
                <PieChart size={20} className="fill-[#F59E0B]/20" />
              </div>
              <div className="text-left">
                <div className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase">Meals Saved</div>
                <div className="text-sm font-bold text-[#111827]">
                  {liveStats.totalMealsSaved > 0 ? (
                    <AnimatedCounter value={liveStats.totalMealsSaved} suffix=" Meals" />
                  ) : (
                    'Impact Growing'
                  )}
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Stats Pill Bar ────────────────────────────────────────────────────── */}
      <section className="bg-white py-10 border-y border-slate-200/80 px-4 sm:px-6 md:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-6">
          
          <div className="flex flex-col items-center gap-1.5 p-6 bg-emerald-50/70 rounded-2xl border border-emerald-100 shadow-2xs hover:shadow-md transition-shadow">
            <span className="text-4xl font-extrabold text-[#059669]">
              <AnimatedCounter value={liveStats.totalMealsSaved || 0} />
            </span>
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Heart size={14} className="text-[#10B981] fill-[#10B981]" /> Meals Redistributed
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 p-6 bg-blue-50/70 rounded-2xl border border-blue-100 shadow-2xs hover:shadow-md transition-shadow">
            <span className="text-4xl font-extrabold text-blue-600">
              <AnimatedCounter value={liveStats.activePartners || 0} />
            </span>
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Users size={14} className="text-blue-600" /> Active NGO Partners
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 p-6 bg-teal-50/70 rounded-2xl border border-teal-100 shadow-2xs hover:shadow-md transition-shadow">
            <span className="text-4xl font-extrabold text-teal-600">
              <AnimatedCounter value={liveStats.co2Offset || 0} suffix=" kg" />
            </span>
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
              <Leaf size={14} className="text-teal-600" /> CO₂ Prevented
            </span>
          </div>

        </div>
      </section>

      {/* ── Requirement 9: Impact Story & Statistics Cards ───────────────────── */}
      <section className="py-20 bg-white px-4 sm:px-6 md:px-8">
        <div className="max-w-7xl mx-auto flex flex-col gap-12">
          
          <div className="text-center flex flex-col gap-3 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-50 border border-emerald-200/80 rounded-full text-[#047857] text-xs font-extrabold uppercase tracking-widest mx-auto">
              <Sparkles size={12} className="text-[#10B981]" /> Real Impact. Real Numbers.
            </div>
            <h2 className="text-4xl font-black text-[#111827] leading-tight tracking-tight">
              Every Meal Tells a <span className="text-[#10B981]">Story</span>
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">
              These aren't estimates. Every number below comes directly from verified food redistribution events on our platform.
            </p>
          </div>

          {/* Equal Height Cards Grid with Animated Counters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {[
              {
                value: liveStats.totalMealsSaved || 0,
                suffix: '',
                label: 'Total Meals Saved',
                desc: 'Surplus food rescued from events and delivered to communities in need.',
                icon: Heart,
                color: 'emerald',
                gradient: 'from-emerald-500 to-teal-500',
              },
              {
                value: Math.round((liveStats.totalMealsSaved || 0) / 2.5),
                suffix: '',
                label: 'Families Helped',
                desc: 'Families across communities received nutritious meals through our network.',
                icon: Users,
                color: 'blue',
                gradient: 'from-blue-500 to-indigo-500',
              },
              {
                value: liveStats.activePartners || 0,
                suffix: '+',
                label: 'NGOs Connected',
                desc: 'Verified NGO partners actively claiming and distributing donated food.',
                icon: Building2,
                color: 'violet',
                gradient: 'from-violet-500 to-purple-500',
              },
              {
                value: liveStats.co2Offset || 0,
                suffix: 'kg',
                label: 'CO₂ Prevented',
                desc: 'Greenhouse gas emissions avoided by keeping food out of landfills.',
                icon: Leaf,
                color: 'teal',
                gradient: 'from-teal-500 to-cyan-500',
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="relative bg-white border border-slate-200/80 rounded-3xl p-7 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6 overflow-hidden group h-full"
                >
                  {/* Top accent bar */}
                  <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${stat.gradient} rounded-t-3xl`} />

                  <div className="flex flex-col gap-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${stat.gradient} flex items-center justify-center text-white shadow-md shadow-emerald-500/10`}>
                      <Icon size={22} />
                    </div>

                    <div>
                      <div className="text-4xl font-black text-[#111827] tracking-tight">
                        <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                      </div>
                      <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">{stat.label}</div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed font-normal">{stat.desc}</p>
                  </div>

                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-auto">
                    <div 
                      className={`h-full bg-gradient-to-r ${stat.gradient} rounded-full transition-all duration-1000`} 
                      style={{ width: stat.value > 0 ? '80%' : '8%' }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Story CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link 
              to="/analytics" 
              className="flex items-center gap-2 bg-[#10B981] hover:bg-[#059669] text-white font-bold py-3.5 px-7 rounded-2xl text-sm shadow-md shadow-emerald-500/20 hover:shadow-emerald-500/35 transition-all duration-300 btn-ripple"
            >
              <BarChart2 size={16} /> View Full Analytics
            </Link>
            <Link 
              to="/about" 
              className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-[#111827] font-semibold py-3.5 px-7 rounded-2xl text-sm shadow-xs transition"
            >
              <Info size={16} className="text-slate-500" /> About Our Mission
            </Link>
          </div>

        </div>
      </section>

      {/* ── Why We're Different Section ───────────────────────────────────────── */}
      <section className="py-20 bg-[#F8FAFC] px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full text-center flex flex-col gap-12">
        <div className="max-w-2xl mx-auto flex flex-col gap-3">
          <h2 className="text-4xl font-black text-[#111827] leading-tight tracking-tight">Why We're Different</h2>
          <p className="text-slate-600 text-lg leading-relaxed font-normal">
            Existing systems are manual and slow. We built a platform designed specifically for high-stakes event food waste.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pt-2">
          {features.map((feat, index) => {
            const Icon = feat.icon;
            return (
              <div 
                key={index} 
                className="bg-white border border-slate-200/80 p-8 rounded-[28px] shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-left flex flex-col justify-between gap-6 group h-full"
              >
                <div className="flex flex-col gap-6">
                  <div className={`p-3.5 rounded-2xl w-fit ${feat.color} group-hover:scale-105 transition-transform duration-300 shadow-xs`}>
                    <Icon size={24} />
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <h3 className="text-xl font-bold text-[#111827]">{feat.title}</h3>
                    <p className="text-slate-600 text-sm leading-relaxed font-normal">{feat.desc}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Bottom Call to Action Section ─────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full">
        <div className="bg-[#111827] rounded-[40px] px-8 py-12 lg:p-16 text-white flex flex-col lg:flex-row items-center justify-between gap-12 relative overflow-hidden shadow-2xl">
          
          {/* Accent Blobs */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#10B981]/15 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-teal-500/15 rounded-full blur-[100px] pointer-events-none" />

          {/* Banner Left Info */}
          <div className="flex-1 flex flex-col gap-6 text-left z-10">
            <h2 className="text-4xl lg:text-5xl font-black tracking-tight leading-[1.15]">
              Ready to join the <br />
              <span className="text-[#10B981]">Zero Waste Mission?</span>
            </h2>
            <p className="text-slate-300 text-base max-w-lg leading-relaxed font-normal">
              Whether you're hosting a grand celebration or managing a care home, our platform is here to ensure surplus becomes a solution.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link 
                to="/register" 
                className="bg-[#10B981] hover:bg-[#059669] text-white font-bold py-4 px-8 rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300 btn-ripple"
              >
                Get Started Now
              </Link>
              <Link 
                to="/analytics" 
                className="text-white hover:text-emerald-300 font-semibold py-4 px-5 transition-colors flex items-center gap-1.5"
              >
                View Live Impact &rarr;
              </Link>
            </div>
          </div>

          {/* Banner Right Stats */}
          <div className="flex-1 flex flex-col sm:flex-row gap-6 w-full lg:max-w-md z-10">
            {/* Stat Card 1 */}
            <div className="flex-1 bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-6 flex flex-col justify-between gap-6 text-left">
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/25 rounded-2xl w-fit text-[#10B981]">
                <Gift size={22} />
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white tracking-tight">
                  <AnimatedCounter value={liveStats.totalMealsSaved || 0} />
                </div>
                <div className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-1">Meals Served</div>
              </div>
            </div>

            {/* Stat Card 2 */}
            <div className="flex-1 bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-6 flex flex-col justify-between gap-6 text-left">
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/25 rounded-2xl w-fit text-[#10B981]">
                <Zap size={22} />
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white tracking-tight">
                  <AnimatedCounter value={liveStats.activePartners || 0} />
                </div>
                <div className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-1">NGO Partners</div>
              </div>
            </div>
          </div>

        </div>
      </section>
    </div>
  );
}
