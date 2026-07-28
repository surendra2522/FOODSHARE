import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Mail, AlertTriangle, ArrowRight, CheckCircle2, Leaf, KeyRound } from 'lucide-react';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const { addToast } = useToast();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      addToast('Please enter your email address.', 'error');
      return;
    }
    setError('');
    setLoading(true);

    const result = await resetPassword(email.trim());
    setLoading(false);

    if (result.success) {
      setSuccess(true);
      addToast('Password reset link sent to your email!', 'success');
    } else {
      setError(result.message || 'Failed to send password reset email.');
      addToast(result.message || 'Failed to send password reset email.', 'error');
    }
  };

  return (
    <div className="flex-1 flex min-h-[calc(100vh-73px)] items-center justify-center p-6 sm:p-12 bg-slate-50 relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] rounded-full bg-[#16A34A] blur-[140px] opacity-10 pointer-events-none" />
      
      <div className="w-full max-w-[480px] bg-white/80 backdrop-blur-xl border border-white p-8 sm:p-10 rounded-[32px] shadow-2xl shadow-slate-200/50 relative z-10 flex flex-col gap-7 my-auto">
        
        {/* Header */}
        <div className="flex flex-col gap-2">
          <div className="w-12 h-12 bg-emerald-50 text-[#16A34A] rounded-2xl flex items-center justify-center mb-1">
            <KeyRound size={24} />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Reset Password</h2>
          <p className="text-slate-500 font-medium text-sm">
            Enter the email address associated with your FoodShareAI account and we'll send you a password reset link.
          </p>
        </div>

        {/* Banners */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-sm font-medium flex items-start gap-3 animate-[fadeIn_0.3s_ease]">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-sm font-medium flex flex-col gap-4 animate-[fadeIn_0.3s_ease]">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={24} className="text-[#16A34A] flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-base text-emerald-900">Check your inbox</h4>
                <p className="mt-1 text-xs text-emerald-700 leading-relaxed">
                  We've sent a password reset email to <span className="font-bold">{email}</span>. Please follow the instructions in the email to set a new password.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="w-full bg-[#16A34A] hover:bg-[#15803d] text-white font-bold py-3 px-4 rounded-xl text-center text-sm transition shadow-md shadow-green-500/20 mt-2"
            >
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider" htmlFor="reset-email">Email Address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400 pointer-events-none">
                  <Mail size={18} />
                </span>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full bg-slate-50/50 border border-slate-200 rounded-2xl px-4 py-3.5 pl-11 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:border-transparent focus:bg-white transition-all font-medium text-sm"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full font-bold py-4 px-6 rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803d] text-white shadow-xl shadow-green-500/20 active:scale-[0.98] text-sm ${
                loading ? 'opacity-80 cursor-not-allowed' : ''
              }`}
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Sending Email...</span>
                </>
              ) : (
                <>
                  Send Reset Link
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        {/* Footer */}
        <div className="text-center text-sm font-medium text-slate-500 pt-2 border-t border-slate-100">
          Remember your password?{' '}
          <Link to="/login" className="text-[#16A34A] hover:text-[#15803d] font-bold transition-colors">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
