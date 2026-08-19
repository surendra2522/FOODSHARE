import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Mail, Lock, User, AlertTriangle, ArrowRight, Building2,
  Heart, ShieldCheck, Eye, EyeOff, CheckCircle2,
  Handshake, Sparkles
} from 'lucide-react';

const ROLES = [
  {
    id: 'donor',
    label: 'Donor',
    desc: 'Donate surplus food safely to verified NGOs.',
    icon: Heart,
  },
  {
    id: 'charity',
    label: 'NGO Partner',
    desc: 'Receive and distribute donated food to people in need.',
    icon: Handshake,
  },
  {
    id: 'admin',
    label: 'Administrator',
    desc: 'Manage users, donations, NGOs, and platform operations.',
    icon: ShieldCheck,
  },
];

export default function Register() {
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [organization, setOrganization] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRole) {
      setError('Please select your role before creating an account.');
      addToast('Please select your role.', 'warning');
      return;
    }
    if (!name.trim() || !email.trim()) {
      setError('Please fill in all required fields.');
      addToast('Please fill in all required fields.', 'error');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      addToast('Password must be at least 6 characters long.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      addToast('Passwords do not match.', 'error');
      return;
    }
    setError('');
    setLoading(true);

    const result = await register({
      name: name.trim(),
      email: email.trim(),
      password,
      role: selectedRole,
      organization: organization.trim(),
      address: '',
    });

    if (result.success) {
      setSuccess(true);
      addToast('Registration Successful! Welcome to FoodShareAI.', 'success');
      setTimeout(() => {
        setLoading(false);
        if (selectedRole === 'admin') navigate('/admin/dashboard');
        else if ((selectedRole === 'charity' || selectedRole === 'ngo')) navigate('/ngo-dashboard');
        else navigate('/dashboard');
      }, 800);
    } else {
      setLoading(false);
      setError(result.message);
      addToast(result.message || 'Registration failed.', 'error');
    }
  };

  const getPasswordStrength = () => {
    if (!password) return null;
    if (password.length < 6) return { level: 'weak', color: 'bg-red-500', label: 'Weak (Too short)' };
    if (password.length < 8) return { level: 'fair', color: 'bg-amber-500', label: 'Fair' };
    if (/[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password)) return { level: 'very-strong', color: 'bg-[#10B981]', label: 'Very Strong' };
    if (/[A-Z]/.test(password) && /\d/.test(password)) return { level: 'strong', color: 'bg-blue-600', label: 'Strong' };
    return { level: 'good', color: 'bg-[#10B981]', label: 'Good' };
  };
  const strength = getPasswordStrength();

  return (
    <div className="flex-1 flex min-h-[calc(100vh-73px)] items-center justify-center p-4 sm:p-8 md:p-12 bg-[#F8FAFC] relative overflow-hidden">
      {/* Ambient background glows */}
      <div className="absolute top-1/4 left-1/3 w-[450px] h-[450px] rounded-full bg-[#10B981] blur-[150px] opacity-10 pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 w-[350px] h-[350px] rounded-full bg-teal-400 blur-[130px] opacity-10 pointer-events-none" />

      {/* Main Registration Card */}
      <div className="w-full max-w-[500px] bg-white/95 backdrop-blur-2xl border border-slate-200/80 p-6 sm:p-10 rounded-[24px] shadow-2xl shadow-slate-900/5 relative z-10 flex flex-col gap-7 my-auto animate-fade-in">
          
        {/* Header */}
        <div className="flex flex-col gap-2 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#047857] text-xs font-bold uppercase tracking-wider w-fit mx-auto sm:mx-0">
            <Sparkles size={13} className="text-[#10B981]" />
            Join FoodShareAI
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-1">
            Create Your Account
          </h1>
          <p className="text-sm font-medium text-slate-500 leading-relaxed">
            Join FoodShareAI and help reduce food waste while supporting communities.
          </p>
        </div>

        {/* Error / Success Banners */}
        {error && (
          <div role="alert" className="p-4 rounded-2xl bg-red-50/90 border border-red-200/80 text-red-700 text-sm font-semibold flex items-start gap-3 animate-fade-in">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5 text-red-500" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#047857] text-sm font-semibold flex items-center gap-3 animate-fade-in">
            <CheckCircle2 size={18} className="flex-shrink-0 text-[#10B981]" />
            <span>Account created successfully! Redirecting...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          
          {/* Role Selection */}
          <div className="flex flex-col gap-2.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Select Your Role <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {ROLES.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => { setSelectedRole(role.id); setError(''); }}
                    aria-pressed={isSelected}
                    className={`relative flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border-2 transition-all duration-300 text-center group min-h-[92px] ${
                      isSelected
                        ? 'border-[#10B981] bg-emerald-50/70 shadow-sm shadow-emerald-500/10'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-4 h-4 bg-[#10B981] rounded-full flex items-center justify-center shadow-xs">
                        <CheckCircle2 size={10} className="text-white" strokeWidth={3} />
                      </span>
                    )}
                    <Icon
                      size={22}
                      className={`transition-colors duration-200 ${
                        isSelected ? 'text-[#10B981]' : 'text-slate-400 group-hover:text-slate-600'
                      }`}
                    />
                    <span className={`font-bold text-xs sm:text-xs tracking-tight ${
                      isSelected ? 'text-[#10B981]' : 'text-slate-700'
                    }`}>
                      {role.label}
                    </span>
                  </button>
                );
              })}
            </div>
            
            {/* Role Description */}
            <div className="min-h-[22px] flex items-center justify-center px-1 text-center">
              {selectedRole ? (
                <p className="text-xs font-semibold text-[#047857] bg-emerald-50/80 border border-emerald-100/80 rounded-xl px-3 py-1.5 w-full animate-fade-in">
                  {ROLES.find(r => r.id === selectedRole)?.desc}
                </p>
              ) : (
                <p className="text-xs font-medium text-slate-400">
                  Select a role above to view permissions
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            
            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fullName" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                  <User size={18} />
                </span>
                <input
                  id="fullName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading || success}
                  required
                  className="w-full bg-slate-50/70 border border-slate-200 rounded-2xl px-4 py-3.5 pl-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#10B981]/15 focus:border-[#10B981] focus:bg-white transition-all font-semibold text-sm min-h-[48px]"
                  placeholder="e.g. Alex Morgan"
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Email Address <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                  <Mail size={18} />
                </span>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading || success}
                  required
                  className="w-full bg-slate-50/70 border border-slate-200 rounded-2xl px-4 py-3.5 pl-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#10B981]/15 focus:border-[#10B981] focus:bg-white transition-all font-semibold text-sm min-h-[48px]"
                  placeholder="name@example.com"
                />
              </div>
            </div>
            
            {/* Organization (NGO Partner only) */}
            {(selectedRole === 'charity' || selectedRole === 'ngo') && (
              <div className="flex flex-col gap-1.5 animate-fade-in">
                <label htmlFor="organization" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Organization Name <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                    <Building2 size={18} />
                  </span>
                  <input
                    id="organization"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    disabled={loading || success}
                    className="w-full bg-slate-50/70 border border-slate-200 rounded-2xl px-4 py-3.5 pl-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#10B981]/15 focus:border-[#10B981] focus:bg-white transition-all font-semibold text-sm min-h-[48px]"
                    placeholder="e.g. Hope Shelter Trust"
                  />
                </div>
              </div>
            )}

            {/* Password Field */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                  <Lock size={18} />
                </span>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading || success}
                  required
                  className="w-full bg-slate-50/70 border border-slate-200 rounded-2xl px-4 py-3.5 pl-11 pr-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#10B981]/15 focus:border-[#10B981] focus:bg-white transition-all font-semibold text-sm min-h-[48px]"
                  placeholder="Create a strong password (min. 6 chars)"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-700 transition-colors"
                  tabIndex="-1"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* Password Strength Indicator */}
              {strength && (
                <div className="flex items-center gap-2 px-1 mt-1 animate-fade-in">
                  <div className="flex-1 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${strength.color} ${
                      strength.level === 'weak' ? 'w-1/4' :
                      strength.level === 'fair' ? 'w-2/4' :
                      strength.level === 'good' ? 'w-3/4' : 'w-full'
                    }`} />
                  </div>
                  <span className={`text-[11px] font-bold ${
                    strength.level === 'weak' ? 'text-red-500' :
                    strength.level === 'fair' ? 'text-amber-500' :
                    strength.level === 'good' ? 'text-[#10B981]' : 'text-[#10B981]'
                  }`}>{strength.label}</span>
                </div>
              )}
            </div>

            {/* Confirm Password Field */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="confirmPassword" className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                  <Lock size={18} />
                </span>
                <input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading || success}
                  required
                  className={`w-full bg-slate-50/70 border rounded-2xl px-4 py-3.5 pl-11 pr-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:bg-white transition-all font-semibold text-sm min-h-[48px] ${
                    confirmPassword && password !== confirmPassword
                      ? 'border-red-300 focus:ring-red-400/20 focus:border-red-400'
                      : confirmPassword && password === confirmPassword
                      ? 'border-[#10B981]/50 focus:ring-[#10B981]/15 focus:border-[#10B981]'
                      : 'border-slate-200 focus:ring-[#10B981]/15 focus:border-[#10B981]'
                  }`}
                  placeholder="Re-enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-700 transition-colors"
                  tabIndex="-1"
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
                {confirmPassword && password === confirmPassword && (
                  <span className="absolute inset-y-0 right-10 flex items-center text-[#10B981] animate-fade-in">
                    <CheckCircle2 size={16} />
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || success}
            className={`w-full relative overflow-hidden font-bold py-4 px-6 rounded-2xl transition-all duration-300 flex items-center justify-center gap-2.5 mt-3 text-base shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/35 transform hover:-translate-y-0.5 active:scale-[0.98] btn-ripple bg-[#10B981] hover:bg-[#059669] text-white min-h-[52px] ${
              (!selectedRole || loading || success) ? 'opacity-80 cursor-not-allowed' : ''
            }`}
          >
            {loading && !success ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : success ? (
              <>
                <CheckCircle2 size={18} />
                <span>Success!</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        {/* Secondary Link & Footer */}
        <div className="flex flex-col gap-3 text-center pt-2 border-t border-slate-100">
          <p className="text-sm font-semibold text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="text-[#10B981] hover:text-[#059669] font-bold transition-colors underline-offset-2 hover:underline">
              Sign In
            </Link>
          </p>
          <p className="text-xs text-slate-400 font-medium leading-normal">
            By creating an account, you agree to our{' '}
            <a href="#" onClick={(e) => e.preventDefault()} className="underline hover:text-slate-600 transition-colors">Terms of Service</a>
            {' '}and{' '}
            <a href="#" onClick={(e) => e.preventDefault()} className="underline hover:text-slate-600 transition-colors">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </div>
  );
}

