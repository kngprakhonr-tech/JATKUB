import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  ShieldCheck,
  User,
  Key,
  Gamepad2,
  AlertCircle,
  Eye,
  EyeOff
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setError(t('login.supabaseErr'));
      return;
    }
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate('/');
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setInfoMsg(t('login.signupSuccess'));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/' },
      });
      if (error) throw error;
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const resendConfirmation = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
      });
      if (error) throw error;
      setInfoMsg(t('login.resendSuccess'));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-dark flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,rgba(0,212,255,0.05)_0%,transparent_70%)] pointer-events-none" />
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-brand-primary/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-brand-secondary/10 rounded-full blur-[100px] pointer-events-none" />

      <Link to="/" className="flex items-center gap-3 mb-12 relative group">
        <div className="w-12 h-12 bg-brand-primary rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(0,212,255,0.3)] group-hover:scale-110 transition-transform">
          <Gamepad2 className="text-brand-dark w-7 h-7" />
        </div>
        <span className="text-3xl font-display font-black tracking-tighter text-white">JATKUBX</span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative"
      >
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-4 py-2 bg-brand-surface border border-white/10 rounded-xl flex items-center gap-2 shadow-2xl z-10">
          <ShieldCheck className="text-brand-primary w-4 h-4" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-brand-primary">Escrow Protected</span>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl flex items-start gap-3 text-yellow-300 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">{t('login.supabaseTitle')}</p>
              <p className="text-xs text-yellow-400/80 mt-1">{t('login.supabaseBody')}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleAuth} className="bg-brand-surface/50 backdrop-blur-xl border border-white/5 rounded-[40px] p-10 space-y-8 shadow-2xl">
          <div className="space-y-2 text-center">
            <h1 className="text-3xl font-display font-black">
              {isLogin ? t('login.welcomeBack') : t('login.createAcc')}
            </h1>
            <p className="text-sm text-gray-500">
              {isLogin ? t('login.welcomeSub') : t('login.createSub')}
            </p>
          </div>

          {infoMsg && (
            <div className="bg-green-500/10 border border-green-500/20 text-green-400 p-4 rounded-2xl text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {infoMsg}
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-2xl text-sm space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
              {error.includes('Email not confirmed') && (
                <button
                  type="button"
                  onClick={resendConfirmation}
                  className="w-full py-2 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors"
                >
                  {t('login.resendEmail')}
                </button>
              )}
            </div>
          )}

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">{t('login.email')}</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operative@bastion.net"
                  className="w-full bg-brand-dark/50 border border-white/5 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all text-sm font-medium"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center ml-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{t('login.password')}</label>
              </div>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-brand-dark/50 border border-white/5 rounded-2xl py-4 pl-12 pr-12 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all text-sm font-medium"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-primary transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-5 bg-brand-secondary text-white font-display font-black text-xl rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_30px_rgba(0,212,255,0.2)] disabled:opacity-50"
            >
              {loading ? t('login.processing') : (isLogin ? t('login.signIn') : t('login.signUp'))}
            </button>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">หรือ</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {/* Google Login */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-4 bg-white text-gray-900 font-bold rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 shadow-lg disabled:opacity-50"
          >
            <svg width="20" height="20" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            เข้าสู่ระบบด้วย Google
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-xs text-gray-500 hover:text-brand-primary transition-colors"
            >
              {isLogin ? t('login.noAccount') : t('login.hasAccount')}
              {' '}
              <span className="font-bold text-brand-primary underline decoration-brand-primary/30">
                {isLogin ? t('login.createAcc') : t('login.signIn')}
              </span>
            </button>
          </div>
        </form>
      </motion.div>

      <div className="mt-12 flex gap-8 text-[10px] font-bold text-gray-600 uppercase tracking-widest">
        <Link to="/terms"   className="hover:text-gray-400 transition-colors">{t('login.footerTerms')}</Link>
        <Link to="/safety"  className="hover:text-gray-400 transition-colors">{t('login.footerSafety')}</Link>
        <Link to="/support" className="hover:text-gray-400 transition-colors">{t('sidebar.support')}</Link>
      </div>
      <p className="mt-8 text-[10px] text-gray-700 font-bold uppercase tracking-widest">
        {t('login.copyright')}
      </p>
    </div>
  );
}

