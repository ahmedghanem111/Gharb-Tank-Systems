import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, Mail } from 'lucide-react';
import { apiRequest, setAdminToken } from '../../api/client';
import { useToast } from '../../context/ToastContext';

type AuthStep = 'login' | 'forgot' | 'reset';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState<AuthStep>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        data: { token: string; user: { name: string; email: string; role: string } };
      }>('/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setAdminToken(res.data.token);
      showToast(`مرحباً ${res.data.user.name}`);
      navigate('/admin');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل تسجيل الدخول', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>(
        '/admin/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      showToast(res.message);
      setStep('reset');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال رمز التحقق', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>(
        '/admin/auth/reset-password',
        {
          method: 'POST',
          body: JSON.stringify({ email, otp: otp.trim(), newPassword }),
        }
      );
      showToast(res.message);
      setOtp('');
      setNewPassword('');
      setPassword('');
      setStep('login');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إعادة تعيين كلمة المرور', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E3E9E4] rounded-xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <img src="/images/mgd-logo.png" alt="MGD" className="h-12 mx-auto object-contain" />
          <h1 className="text-xl font-bold text-[#202B25] pt-2">
            {step === 'login'
              ? 'لوحة تحكم الإدارة'
              : step === 'forgot'
              ? 'استعادة كلمة المرور'
              : 'إدخال رمز التحقق (OTP)'}
          </h1>
          <p className="text-xs text-[#758078]">MGD Chemicals & Solvents</p>
        </div>

        {step === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                placeholder="admin@mgd-chemicals.example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#202B25]">كلمة المرور</label>
                <button
                  type="button"
                  onClick={() => setStep('forgot')}
                  className="text-xs font-semibold text-[#145333] hover:underline"
                >
                  هل نسيت كلمة المرور؟
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <Lock className="w-4 h-4" />
              <span>{loading ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
            </button>
          </form>
        )}

        {step === 'forgot' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <p className="text-xs text-[#758078] leading-relaxed">
              أدخل البريد الإلكتروني المسجل لحساب الإدارة وسنرسل لك رمز تحقق (OTP) مكون من 6 أرقام.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                placeholder="admin@mgd-chemicals.example.com"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <Mail className="w-4 h-4" />
              <span>{loading ? 'جاري الإرسال...' : 'إرسال رمز التحقق (OTP)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStep('login')}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#758078] hover:text-[#202B25]"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة لتسجيل الدخول</span>
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1">
                رمز التحقق (OTP) — 6 أرقام
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm text-center tracking-widest font-bold ltr-num"
                placeholder="123456"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1">
                كلمة المرور الجديدة (8 أحرف فأكثر)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2.5 text-sm ltr-num"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'جاري التحديث...' : 'تعيين كلمة المرور الجديدة'}</span>
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep('forgot')}
                className="font-semibold text-[#145333] hover:underline"
              >
                إعادة إرسال الرمز
              </button>
              <button
                type="button"
                onClick={() => setStep('login')}
                className="font-semibold text-[#758078] hover:text-[#202B25]"
              >
                العودة لتسجيل الدخول
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
