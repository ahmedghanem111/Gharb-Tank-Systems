import { useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { CurrencyCode } from '../../types/domain';

export function SettingsPage() {
  const { t, locale } = useT();
  const { settings, updateSettings } = useInventoryStore();
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const changePassword = useAuthStore((s) => s.changePassword);
  const verifyPasswordChange = useAuthStore((s) => s.verifyPasswordChange);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const addToast = useUiStore((s) => s.addToast);

  const [form, setForm] = useState(settings);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [updatingPw, setUpdatingPw] = useState(false);
  const [passwordOtp, setPasswordOtp] = useState('');
  const [passwordOtpSent, setPasswordOtpSent] = useState(false);
  const [issuedDevOtp, setIssuedDevOtp] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form, currentUser.fullName);
    addToast({ type: 'success', title: t.common.save });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingPw(true);
    try {
      if (!passwordOtpSent) {
        const result = await changePassword(pwForm.currentPassword, pwForm.newPassword);
        setPasswordOtpSent(true);
        setIssuedDevOtp(result.devOtp ?? null);
        setPasswordOtp(result.devOtp ?? '');
        addToast({
          type: 'success',
          title: result.otpSent
            ? locale === 'ar'
              ? 'تم إرسال رمز التحقق إلى بريدك'
              : 'Verification code sent to your email'
            : t.auth.devOtpNotice,
        });
      } else {
        await verifyPasswordChange(passwordOtp.trim());
        setPwForm({ currentPassword: '', newPassword: '' });
        setPasswordOtp('');
        setPasswordOtpSent(false);
        setIssuedDevOtp(null);
        addToast({
          type: 'success',
          title: locale === 'ar' ? 'تم تحديث كلمة المرور' : 'Password updated',
        });
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Update failed',
      });
    } finally {
      setUpdatingPw(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title={t.admin.settingsTitle}
        subtitle={t.admin.settingsSub}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.settings }]}
      />

      <form onSubmit={handleSave} className="space-y-4">
        <Card>
          <CardHeader title={t.admin.orgSection} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label={t.admin.companyNameEn}>
              <input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.admin.companyNameAr}>
              <input
                value={form.companyNameAr}
                dir="rtl"
                onChange={(e) => setForm({ ...form, companyNameAr: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.admin.baseCurrency}>
              <Select
                searchable={false}
                value={form.currency}
                onChange={(val) => setForm({ ...form, currency: val as CurrencyCode })}
                options={[
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'SAR', label: 'SAR (ر.س)' },
                  { value: 'AED', label: 'AED (د.إ)' },
                  { value: 'EGP', label: 'EGP (ج.م)' },
                  { value: 'EUR', label: 'EUR (€)' },
                ]}
              />
            </Field>
            <Field label={t.admin.expiryLeadDays}>
              <input
                type="number"
                min={1}
                max={365}
                value={form.expiryAlertDays}
                onChange={(e) =>
                  setForm({ ...form, expiryAlertDays: Math.max(1, Number(e.target.value) || 1) })
                }
                className={inputClass}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.admin.policySection} subtitle={t.admin.policySectionSub} />
          <div className="space-y-3 text-xs">
            <Field label={t.admin.allocationRule}>
              <Select
                searchable={false}
                className="max-w-xs"
                value={form.allocationStrategy}
                onChange={(val) => setForm({ ...form, allocationStrategy: val as 'FIFO' | 'FEFO' })}
                options={[
                  { value: 'FEFO', label: t.admin.fefoLabel },
                  { value: 'FIFO', label: t.admin.fifoLabel },
                ]}
              />
            </Field>

            <label className="flex items-center justify-between p-3 rounded border border-slate-200 cursor-pointer">
              <div>
                <div className="font-medium text-[#142A43]">{t.admin.autoReserveTitle}</div>
                <div className="text-[11px] text-slate-500">{t.admin.autoReserveDesc}</div>
              </div>
              <input
                type="checkbox"
                checked={form.autoReserveOnApproval}
                onChange={(e) => setForm({ ...form, autoReserveOnApproval: e.target.checked })}
                className="h-4 w-4 accent-[#142A43]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded border border-slate-200 cursor-pointer">
              <div>
                <div className="font-medium text-[#142A43]">{t.admin.negativeStockTitle}</div>
                <div className="text-[11px] text-slate-500">{t.admin.negativeStockDesc}</div>
              </div>
              <input
                type="checkbox"
                checked={form.allowNegativeStock}
                onChange={(e) => setForm({ ...form, allowNegativeStock: e.target.checked })}
                className="h-4 w-4 accent-[#142A43]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded border border-slate-200 cursor-pointer">
              <div className="font-medium text-[#142A43]">
                {locale === 'ar'
                  ? 'السماح باستلام كميات تتجاوز أمر الشراء'
                  : 'Allow Over-Receiving Against PO'}
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.allowOverReceiving)}
                onChange={(e) => setForm({ ...form, allowOverReceiving: e.target.checked })}
                className="h-4 w-4 accent-[#142A43]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded border border-slate-200 cursor-pointer">
              <div className="font-medium text-[#142A43]">
                {locale === 'ar'
                  ? 'اشتراط اعتماد تسويات المخزون قبل الترحيل'
                  : 'Require Approval Before Posting Stock Adjustments'}
              </div>
              <input
                type="checkbox"
                checked={form.requireAdjustmentApproval ?? true}
                onChange={(e) => setForm({ ...form, requireAdjustmentApproval: e.target.checked })}
                className="h-4 w-4 accent-[#142A43]"
              />
            </label>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit">{t.common.save}</Button>
        </div>
      </form>

      <Card>
        <CardHeader title={t.auth.changePasswordTitle} />
        <form onSubmit={handlePasswordChange} className="space-y-3">
          {!passwordOtpSent ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t.auth.currentPassword}>
                <input
                  required
                  type="password"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label={t.auth.newPassword}>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
          ) : (
            <>
              {issuedDevOtp && (
                <div className="space-y-1 rounded-md border border-sky-200 bg-sky-50 p-2.5 text-xs text-[#142A43]">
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
                  value={passwordOtp}
                  onChange={(e) => setPasswordOtp(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button type="button" variant="danger" size="sm" onClick={() => void logoutAll()}>
              {t.auth.logoutAllBtn}
            </Button>
            <Button type="submit" size="sm" disabled={updatingPw}>
              {passwordOtpSent ? t.auth.verifyPasswordCode : t.auth.updatePasswordBtn}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
