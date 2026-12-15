import type { ColumnDef } from '@tanstack/react-table';
import { Building2, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { stockflowApi } from '../../services/stockflowApi';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Branch, Company, CurrencyCode } from '../../types/domain';

export function OrganizationPage() {
  const { t, locale } = useT();
  const { companies, branches, hydrateFromApi } = useInventoryStore();
  const addToast = useUiStore((s) => s.addToast);
  const [tab, setTab] = useState<'companies' | 'branches'>('branches');

  const [companyModal, setCompanyModal] = useState(false);
  const [branchModal, setBranchModal] = useState(false);
  const [companyForm, setCompanyForm] = useState({
    code: '',
    name: '',
    nameAr: '',
    defaultCurrency: 'SAR' as CurrencyCode,
    email: '',
    phone: '',
  });
  const [branchForm, setBranchForm] = useState({
    code: '',
    name: '',
    nameAr: '',
    city: '',
    managerName: '',
    address: '',
  });

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createCompany(companyForm);
      await hydrateFromApi();
      setCompanyModal(false);
      setCompanyForm({ code: '', name: '', nameAr: '', defaultCurrency: 'SAR', email: '', phone: '' });
      addToast({ type: 'success', title: t.common.add });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createBranch(branchForm);
      await hydrateFromApi();
      setBranchModal(false);
      setBranchForm({ code: '', name: '', nameAr: '', city: '', managerName: '', address: '' });
      addToast({ type: 'success', title: t.common.add });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const companyColumns: ColumnDef<Company, unknown>[] = [
    { accessorKey: 'code', header: t.common.code },
    {
      accessorKey: 'name',
      header: t.common.name,
      cell: ({ row }) => (locale === 'ar' ? row.original.nameAr : row.original.name),
    },
    { accessorKey: 'defaultCurrency', header: t.admin.baseCurrency },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'active' ? 'success' : 'neutral'}>
          {t.common[row.original.status]}
        </Badge>
      ),
    },
  ];

  const branchColumns: ColumnDef<Branch, unknown>[] = [
    { accessorKey: 'code', header: t.common.code },
    {
      accessorKey: 'name',
      header: t.common.name,
      cell: ({ row }) => (locale === 'ar' ? row.original.nameAr : row.original.name),
    },
    { accessorKey: 'city', header: locale === 'ar' ? 'المدينة' : 'City' },
    { accessorKey: 'managerName', header: t.warehouses.manager },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'active' ? 'success' : 'neutral'}>
          {t.common[row.original.status]}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.organization}
        subtitle={locale === 'ar' ? 'إدارة الشركات والفروع والوحدات التنظيمية' : 'Manage multi-company tenants and operational branches.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.organization }]}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCompanyModal(true)}>
              <Building2 className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'إضافة شركة' : 'Add Company'}</span>
            </Button>
            <Button size="sm" onClick={() => setBranchModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>{locale === 'ar' ? 'إضافة فرع' : 'Add Branch'}</span>
            </Button>
          </div>
        }
      />

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('branches')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            tab === 'branches' ? 'bg-[#142A43] text-white' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          {locale === 'ar' ? `الفروع (${branches.length})` : `Branches (${branches.length})`}
        </button>
        <button
          type="button"
          onClick={() => setTab('companies')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            tab === 'companies' ? 'bg-[#142A43] text-white' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          {locale === 'ar' ? `الشركات (${companies.length})` : `Companies (${companies.length})`}
        </button>
      </div>

      {tab === 'branches' ? (
        <DataTable data={branches} columns={branchColumns} />
      ) : (
        <DataTable data={companies} columns={companyColumns} />
      )}

      <Modal open={companyModal} onClose={() => setCompanyModal(false)} title={locale === 'ar' ? 'شركة جديدة' : 'Create Company'}>
        <form onSubmit={handleCreateCompany} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.code}>
              <input required value={companyForm.code} onChange={(e) => setCompanyForm({ ...companyForm, code: e.target.value.toUpperCase() })} className={inputClass} />
            </Field>
            <Field label={t.admin.baseCurrency}>
              <Select
                searchable={false}
                value={companyForm.defaultCurrency}
                onChange={(v) => setCompanyForm({ ...companyForm, defaultCurrency: v as CurrencyCode })}
                options={['USD', 'SAR', 'AED', 'EGP', 'EUR'].map((c) => ({ value: c, label: c }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.nameEn}>
              <input required value={companyForm.name} onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr}>
              <input required dir="rtl" value={companyForm.nameAr} onChange={(e) => setCompanyForm({ ...companyForm, nameAr: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCompanyModal(false)}>{t.common.cancel}</Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title={locale === 'ar' ? 'فرع جديد' : 'Create Branch'}>
        <form onSubmit={handleCreateBranch} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.code}>
              <input required value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })} className={inputClass} />
            </Field>
            <Field label={locale === 'ar' ? 'المدينة' : 'City'}>
              <input value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.nameEn}>
              <input required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr}>
              <input required dir="rtl" value={branchForm.nameAr} onChange={(e) => setBranchForm({ ...branchForm, nameAr: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label={t.warehouses.manager}>
            <input value={branchForm.managerName} onChange={(e) => setBranchForm({ ...branchForm, managerName: e.target.value })} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBranchModal(false)}>{t.common.cancel}</Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
