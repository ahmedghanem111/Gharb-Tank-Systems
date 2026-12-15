import { Globe, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field, inputClass } from '../../components/ui/FormFields';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useLocaleStore, useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';

export function LoginPage() {
  const { t, locale } = useT();
  const toggleLocale = useLocaleStore((s) => s.toggleLocale);
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const { isInitialized, isCheckingSession, bootstrap, login, forgotPassword, resetPassword } =
    useAuthStore();
  const hydrateFromApi = useInventoryStore((s) => s.hydrateFromApi);

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Forgot/reset state
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedDevOtp, setIssuedDevOtp] = useState<string | null>(null);

  // Bootstrap setup state
  const [setupForm, setSetupForm] = useState({
    companyCode: 'SFHQ',
    companyName: '',
    companyNameAr: '',
    fullName: '',
    fullNameAr: '',
    email: '',
    password: '',
  });

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="text-sm text-slate-600 font-medium">{t.common.loading}</div>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      await hydrateFromApi();
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await bootstrap(setupForm);
      await hydrateFromApi();
      addToast({ type: 'success', title: t.auth.setupTitle });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    setIssuedDevOtp(null);
    setResetOtp('');
    try {
      const res = await forgotPassword(email.trim());
      if (res.devOtp) {
        setIssuedDevOtp(res.devOtp);
        setResetOtp(res.devOtp);
      }
      setMode('reset');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await resetPassword(email.trim(), resetOtp.trim(), newPassword);
      addToast({
        type: 'success',
        title: locale === 'ar' ? 'تم تحديث كلمة المرور' : 'Password updated successfully',
      });
      setIssuedDevOtp(null);
      setMode('login');
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setSubmitting(false);
    }
  };

  const needsSetup = isInitialized === false;

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col justify-between">
      <div className="bg-[#142A43] text-white px-6 py-3 flex items-center justify-between border-b border-[#1F4263]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-[#65B9E8]/20 border border-[#65B9E8]/40 flex items-center justify-center text-[#65B9E8]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide">{t.brand.name}</div>
            <div className="text-[11px] text-slate-300">{t.brand.subtitle}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleLocale}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1F4263] hover:bg-[#28547D] rounded-md cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-[#65B9E8]" />
          <span>{t.topbar.language}</span>
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          <Card className="shadow-sm border-slate-200">
            <div className="mb-5">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#142A43] text-[#65B9E8] mb-3">
                {needsSetup ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <h1 className="text-lg font-bold text-[#142A43]">
                {needsSetup ? t.auth.setupTitle : t.auth.signInTitle}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {needsSetup ? t.auth.setupSubtitle : t.auth.signInSubtitle}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 px-3 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs"
              >
                {errorMsg}
              </div>
            )}

            {needsSetup ? (
              <form onSubmit={handleBootstrap} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label={t.auth.companyCode}>
                    <input
                      required
                      value={setupForm.companyCode}
                      onChange={(e) =>
                        setSetupForm({ ...setupForm, companyCode: e.target.value.toUpperCase() })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label={t.auth.email}>
                    <input
                      required
                      type="email"
                      value={setupForm.email}
                      onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label={t.auth.companyNameEn}>
                    <input
                      required
                      value={setupForm.companyName}
                      onChange={(e) => setSetupForm({ ...setupForm, companyName: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label={t.auth.companyNameAr}>
                    <input
                      required
                      dir="rtl"
                      value={setupForm.companyNameAr}
                      onChange={(e) =>
                        setSetupForm({ ...setupForm, companyNameAr: e.target.value })
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label={t.auth.adminNameEn}>
                    <input
                      required
                      value={setupForm.fullName}
                      onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label={t.auth.adminNameAr}>
                    <input
                      required
                      dir="rtl"
                      value={setupForm.fullNameAr}
                      onChange={(e) => setSetupForm({ ...setupForm, fullNameAr: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Field label={t.auth.password}>
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={setupForm.password}
                    onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Button type="submit" disabled={submitting} className="w-full">
                  {t.auth.createWorkspaceBtn}
                </Button>
              </form>
            ) : mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-3.5">
                <Field label={t.auth.email}>
                  <input
                    required
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label={t.auth.password}>
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setMode('forgot');
                    }}
                    className="text-xs text-[#1F4263] hover:underline cursor-pointer"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>
                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? t.auth.signingIn : t.auth.signInBtn}
                </Button>
              </form>
            ) : mode === 'forgot' ? (
              <form onSubmit={handleForgot} className="space-y-3.5">
                <Field label={t.auth.email}>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Button type="submit" disabled={submitting} className="w-full">
                  {t.auth.sendResetToken}
                </Button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-slate-600 hover:underline cursor-pointer"
                >
                  {t.auth.backToLogin}
                </button>
              </form>
            ) : (
              <form onSubmit={handleReset} className="space-y-3.5">
                <p className="text-xs text-slate-600">{t.auth.otpEmailNotice}</p>
                {issuedDevOtp && (
                  <div className="space-y-1 p-2.5 rounded-md bg-sky-50 border border-sky-200 text-[11px] text-[#142A43] break-all">
                    <p>{t.auth.devOtpNotice}</p>
                    <p className="font-mono">{issuedDevOtp}</p>
                  </div>
                )}
                <Field label={t.auth.verificationCode}>
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label={t.auth.newPassword}>
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Button type="submit" disabled={submitting} className="w-full">
                  {t.auth.confirmResetBtn}
                </Button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-slate-600 hover:underline cursor-pointer"
                >
                  {t.auth.backToLogin}
                </button>
              </form>
            )}
          </Card>
        </div>
      </main>

      <footer className="py-3 text-center text-[11px] text-slate-400">
        STOCKFLOW · {t.brand.version}
      </footer>
    </div>
  );
}
