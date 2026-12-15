import { Plus, Shield } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Permission, User } from '../../types/domain';

export function UsersRolesPage() {
  const { t, locale } = useT();
  const {
    users,
    roles,
    permissionCatalog,
    loadAdminAccessData,
    createUserAccount,
    updateUserAccount,
    createCustomRole,
    toggleRolePermission,
    updateUserScope,
  } = useAuthStore();
  const { warehouses, branches } = useInventoryStore();
  const addToast = useUiStore((s) => s.addToast);

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  const [newUser, setNewUser] = useState({
    fullName: '',
    fullNameAr: '',
    email: '',
    password: '',
    roleId: '',
    scopeType: 'company' as User['scopeType'],
    branchId: '',
    scopedWarehouseIds: [] as string[],
  });

  const [newRole, setNewRole] = useState({
    name: '',
    nameAr: '',
    description: '',
  });

  useEffect(() => {
    void loadAdminAccessData().catch(() => undefined);
  }, [loadAdminAccessData]);

  useEffect(() => {
    if (!selectedRoleId && roles.length > 0) {
      setSelectedRoleId(roles[0].id);
    }
    if (!newUser.roleId && roles.length > 0) {
      setNewUser((u) => ({ ...u, roleId: roles[0].id }));
    }
  }, [roles, selectedRoleId, newUser.roleId]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUserAccount({
        ...newUser,
        branchId: newUser.scopeType === 'branch' && newUser.branchId ? newUser.branchId : undefined,
      });
      setUserModalOpen(false);
      setNewUser({
        fullName: '',
        fullNameAr: '',
        email: '',
        password: '',
        roleId: roles[0]?.id ?? '',
        scopeType: 'company',
        branchId: '',
        scopedWarehouseIds: [],
      });
      addToast({ type: 'success', title: t.common.add });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCustomRole({ ...newRole, permissions: ['dashboard.view'] });
      setRoleModalOpen(false);
      setNewRole({ name: '', nameAr: '', description: '' });
      addToast({ type: 'success', title: t.common.add });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.admin.usersRolesTitle}
        subtitle={t.admin.usersRolesSub}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.usersRoles }]}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRoleModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t.admin.rolesTitle}</span>
            </Button>
            <Button size="sm" onClick={() => setUserModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t.admin.userCol}</span>
            </Button>
          </div>
        }
      />

      {/* Users Table */}
      <Card>
        <CardHeader title={t.admin.scopedUsersTitle} subtitle={t.admin.scopedUsersSub} />
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-2 text-start">{t.admin.userCol}</th>
                <th className="py-2 text-start">{t.admin.roleCol}</th>
                <th className="py-2 text-start">{t.admin.scopeCol}</th>
                <th className="py-2 text-start">{t.admin.facilitiesCol}</th>
                <th className="py-2 text-start">{t.common.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                return (
                  <tr key={u.id}>
                    <td className="py-2.5">
                      <div className="font-medium text-[#142A43]">
                        {locale === 'ar' ? u.fullNameAr : u.fullName}
                      </div>
                      <div className="text-[11px] text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-2.5">
                      <Select
                        size="xs"
                        searchable={false}
                        className="w-44"
                        value={u.roleId}
                        onChange={(roleId) => {
                          void updateUserAccount(u.id, { roleId });
                        }}
                        options={roles.map((r) => ({
                          value: r.id,
                          label: locale === 'ar' ? r.nameAr : r.name,
                        }))}
                      />
                    </td>
                    <td className="py-2.5">
                      <Select
                        size="xs"
                        searchable={false}
                        className="w-36"
                        value={u.scopeType}
                        onChange={(scopeVal) => {
                          const scope = scopeVal as User['scopeType'];
                          void updateUserScope(
                            u.id,
                            scope,
                            scope === 'company' ? [] : warehouses.slice(0, 1).map((w) => w.id)
                          );
                        }}
                        options={[
                          { value: 'company', label: t.enums.scopes.company },
                          { value: 'branch', label: t.enums.scopes.branch },
                          { value: 'warehouse', label: t.enums.scopes.warehouse },
                        ]}
                      />
                    </td>
                    <td className="py-2.5">
                      {u.scopeType === 'company' ? (
                        <Badge tone="info">{t.admin.allWarehouses}</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {warehouses.map((w) => {
                            const active = u.scopedWarehouseIds.includes(w.id);
                            return (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? u.scopedWarehouseIds.filter((x) => x !== w.id)
                                    : [...u.scopedWarehouseIds, w.id];
                                  void updateUserScope(u.id, u.scopeType, next);
                                }}
                                className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                                  active
                                    ? 'bg-[#142A43] text-white border-[#142A43]'
                                    : 'bg-white text-slate-500 border-slate-200'
                                }`}
                              >
                                {w.code}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateUserAccount(u.id, {
                            status: u.status === 'active' ? 'inactive' : 'active',
                          })
                        }
                        className="cursor-pointer"
                      >
                        <Badge tone={u.status === 'active' ? 'success' : 'neutral'}>
                          {u.status === 'active' ? t.common.active : t.common.inactive}
                        </Badge>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Roles & Permission Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <CardHeader title={t.admin.rolesTitle} subtitle={t.admin.rolesSub} />
          <div className="space-y-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`w-full text-start p-3 rounded-md border transition-colors cursor-pointer ${
                  selectedRole?.id === r.id
                    ? 'bg-[#142A43] text-white border-[#142A43]'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-[#142A43]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">
                    {locale === 'ar' ? r.nameAr : r.name}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                      selectedRole?.id === r.id
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {r.permissions.length} {t.admin.permsCount}
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 ${
                    selectedRole?.id === r.id ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {locale === 'ar' ? r.descriptionAr : r.description}
                </p>
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-8">
          {selectedRole && (
            <>
              <CardHeader
                title={`${t.admin.permsTitle} ${
                  locale === 'ar' ? selectedRole.nameAr : selectedRole.name
                }`}
                subtitle={t.admin.permsSub}
                action={
                  <Badge tone="navy">
                    <Shield className="w-3 h-3" />
                    <span>
                      {selectedRole.permissions.length} {t.admin.permsCount}
                    </span>
                  </Badge>
                }
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {permissionCatalog.map((perm) => {
                  const enabled = selectedRole.permissions.includes(perm.key as Permission);
                  return (
                    <label
                      key={perm.key}
                      className={`flex items-center gap-2 p-2.5 rounded border text-xs cursor-pointer transition-colors ${
                        enabled
                          ? 'border-[#1F4263]/40 bg-[#65B9E8]/10 text-[#142A43]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => {
                          void toggleRolePermission(selectedRole.id, perm.key as Permission);
                          addToast({
                            type: 'info',
                            title: perm.key,
                            description: `${
                              locale === 'ar' ? selectedRole.nameAr : selectedRole.name
                            }`,
                          });
                        }}
                        className="h-3.5 w-3.5 accent-[#142A43] rounded"
                      />
                      <span className="text-[11px] font-medium">
                        {locale === 'ar' ? perm.labelAr : perm.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Create User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={`${t.common.add} · ${t.admin.userCol}`}
        size="md"
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.nameEn}>
              <input
                required
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.nameAr}>
              <input
                required
                dir="rtl"
                value={newUser.fullNameAr}
                onChange={(e) => setNewUser({ ...newUser, fullNameAr: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.auth.email}>
              <input
                required
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.auth.password}>
              <input
                required
                minLength={8}
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.admin.roleCol}>
              <Select
                searchable={false}
                value={newUser.roleId}
                onChange={(v) => setNewUser({ ...newUser, roleId: v })}
                options={roles.map((r) => ({
                  value: r.id,
                  label: locale === 'ar' ? r.nameAr : r.name,
                }))}
              />
            </Field>
            <Field label={t.admin.scopeCol}>
              <Select
                searchable={false}
                value={newUser.scopeType}
                onChange={(v) => setNewUser({ ...newUser, scopeType: v as User['scopeType'] })}
                options={[
                  { value: 'company', label: t.enums.scopes.company },
                  { value: 'branch', label: t.enums.scopes.branch },
                  { value: 'warehouse', label: t.enums.scopes.warehouse },
                ]}
              />
            </Field>
          </div>
          {newUser.scopeType === 'branch' && branches.length > 0 && (
            <Field label={t.enums.scopes.branch}>
              <Select
                searchable={false}
                value={newUser.branchId}
                onChange={(v) => setNewUser({ ...newUser, branchId: v })}
                options={branches.map((b) => ({
                  value: b.id,
                  label: locale === 'ar' ? b.nameAr : b.name,
                }))}
              />
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUserModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={`${t.common.add} · ${t.admin.rolesTitle}`}
        size="sm"
      >
        <form onSubmit={handleCreateRole} className="space-y-3">
          <Field label={t.common.nameEn}>
            <input
              required
              value={newRole.name}
              onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={t.common.nameAr}>
            <input
              required
              dir="rtl"
              value={newRole.nameAr}
              onChange={(e) => setNewRole({ ...newRole, nameAr: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRoleModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
