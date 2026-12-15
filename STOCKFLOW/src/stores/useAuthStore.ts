import { create } from 'zustand';
import { apiClient } from '../services/apiClient';
import { refId, stockflowApi } from '../services/stockflowApi';
import type { Permission, PermissionDef, Role, User } from '../types/domain';

interface AuthMeRole {
  id: string;
  name: string;
  nameAr?: string;
  permissions: Permission[];
}

interface AuthMeResponse {
  id: string;
  companyId: string;
  branchId?: string;
  fullName: string;
  fullNameAr: string;
  email: string;
  roleId?: string;
  roleName?: string;
  role?: AuthMeRole | null;
  scopeType: User['scopeType'];
  scopedWarehouseIds: string[];
  permissions?: Permission[];
}

const EMPTY_USER: User = {
  id: '',
  fullName: 'Guest',
  fullNameAr: 'زائر',
  email: '',
  roleId: '',
  scopeType: 'company',
  scopedWarehouseIds: [],
  status: 'inactive',
  avatarInitials: 'SF',
  lastActiveAt: new Date().toISOString(),
};

const EMPTY_ROLE: Role = {
  id: '',
  name: 'Guest',
  nameAr: 'زائر',
  description: '',
  descriptionAr: '',
  permissions: [],
};

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'SF';
}

function normalizeAuthMe(me: AuthMeResponse): { user: User; permissions: Permission[] } {
  const roleId = me.role?.id ?? me.roleId ?? '';
  const roleName = me.role?.name ?? me.roleName ?? '';
  const permissions = me.role?.permissions ?? me.permissions ?? [];
  return {
    user: {
      id: me.id,
      companyId: me.companyId,
      branchId: me.branchId,
      fullName: me.fullName,
      fullNameAr: me.fullNameAr,
      email: me.email,
      roleId,
      roleName,
      scopeType: me.scopeType,
      scopedWarehouseIds: me.scopedWarehouseIds ?? [],
      status: 'active',
      avatarInitials: initialsFor(me.fullName),
      lastActiveAt: new Date().toISOString(),
    },
    permissions,
  };
}

interface AuthState {
  isInitialized: boolean | null;
  isCheckingSession: boolean;
  isAuthenticated: boolean;
  currentUser: User;
  permissions: Permission[];
  users: User[];
  roles: Role[];
  permissionCatalog: PermissionDef[];
  authError: string | null;

  initializeAuth: () => Promise<void>;
  bootstrap: (payload: {
    companyCode: string;
    companyName: string;
    companyNameAr: string;
    fullName: string;
    fullNameAr: string;
    email: string;
    password: string;
  }) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ otpSent: boolean; devOtp?: string }>;
  verifyPasswordChange: (otp: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<{ devOtp?: string }>;
  resetPassword: (email: string, otp: string, newPassword: string) => Promise<void>;

  loadAdminAccessData: () => Promise<void>;
  createUserAccount: (payload: Record<string, unknown>) => Promise<void>;
  updateUserAccount: (userId: string, payload: Record<string, unknown>) => Promise<void>;
  createCustomRole: (payload: Record<string, unknown>) => Promise<void>;
  toggleRolePermission: (roleId: string, permission: Permission) => Promise<void>;
  updateUserScope: (
    userId: string,
    scopeType: User['scopeType'],
    warehouseIds: string[]
  ) => Promise<void>;

  getCurrentUser: () => User;
  getCurrentRole: () => Role;
  hasPermission: (permission: Permission) => boolean;
  canAccessWarehouse: (warehouseId: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => {
  apiClient.setUnauthorizedHandler(() => {
    set({
      isAuthenticated: false,
      currentUser: EMPTY_USER,
      permissions: [],
    });
  });

  return {
    isInitialized: null,
    isCheckingSession: true,
    isAuthenticated: false,
    currentUser: EMPTY_USER,
    permissions: [],
    users: [],
    roles: [],
    permissionCatalog: [],
    authError: null,

    initializeAuth: async () => {
      set({ isCheckingSession: true, authError: null });
      try {
        const statusRes = await apiClient.get<{ initialized: boolean }>('/auth/status', {
          skipAuthRefresh: true,
        });
        const initialized = Boolean(statusRes.data.initialized);
        set({ isInitialized: initialized });

        if (!initialized) {
          set({ isCheckingSession: false, isAuthenticated: false });
          return;
        }

        const refreshRes = await apiClient.post<{
          accessToken: string;
          user?: AuthMeResponse;
        }>('/auth/refresh', undefined, { skipAuthRefresh: true });

        apiClient.setAuthToken(refreshRes.data.accessToken);

        const meRes = await apiClient.get<AuthMeResponse>('/auth/me');
        apiClient.setCompanyId(meRes.data.companyId);
        const { user, permissions } = normalizeAuthMe(meRes.data);
        set({
          isAuthenticated: true,
          isCheckingSession: false,
          currentUser: user,
          permissions,
        });
      } catch {
        apiClient.setAuthToken(null);
        set({
          isAuthenticated: false,
          isCheckingSession: false,
          currentUser: EMPTY_USER,
          permissions: [],
        });
      }
    },

    bootstrap: async (payload) => {
      set({ authError: null });
      await apiClient.post('/auth/bootstrap', payload, { skipAuthRefresh: true });
      set({ isInitialized: true });
      await get().login(payload.email, payload.password);
    },

    login: async (email, password) => {
      set({ authError: null });
      try {
        const res = await apiClient.post<{
          accessToken: string;
          user: AuthMeResponse;
        }>('/auth/login', { email, password }, { skipAuthRefresh: true });

        apiClient.setAuthToken(res.data.accessToken);
        apiClient.setCompanyId(res.data.user.companyId);

        const meRes = await apiClient.get<AuthMeResponse>('/auth/me');
        const { user, permissions } = normalizeAuthMe(meRes.data);
        set({
          isInitialized: true,
          isAuthenticated: true,
          isCheckingSession: false,
          currentUser: user,
          permissions,
          authError: null,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Login failed';
        set({ authError: msg });
        throw err;
      }
    },

    logout: async () => {
      try {
        await apiClient.post('/auth/logout', undefined, { skipAuthRefresh: true });
      } catch {
        // Always clear client session even if server cookie already expired
      } finally {
        apiClient.setAuthToken(null);
        apiClient.setCompanyId(null);
        set({
          isAuthenticated: false,
          currentUser: EMPTY_USER,
          permissions: [],
          users: [],
          roles: [],
        });
      }
    },

    logoutAll: async () => {
      try {
        await apiClient.post('/auth/logout-all', undefined, { skipAuthRefresh: true });
      } finally {
        apiClient.setAuthToken(null);
        apiClient.setCompanyId(null);
        set({
          isAuthenticated: false,
          currentUser: EMPTY_USER,
          permissions: [],
          users: [],
          roles: [],
        });
      }
    },

    changePassword: async (currentPassword, newPassword) => {
      const res = await apiClient.post<{ otpSent: boolean; devOtp?: string }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      return res.data;
    },

    verifyPasswordChange: async (otp) => {
      await apiClient.post('/auth/change-password/verify', { otp });
    },

    forgotPassword: async (email) => {
      const res = await apiClient.post<{ devOtp?: string }>(
        '/auth/forgot-password',
        { email },
        { skipAuthRefresh: true }
      );
      return res.data;
    },

    resetPassword: async (email, otp, newPassword) => {
      await apiClient.post(
        '/auth/reset-password',
        { email, otp, newPassword },
        { skipAuthRefresh: true }
      );
    },

    loadAdminAccessData: async () => {
      const [usersRes, rolesRes, permsRes] = await Promise.all([
        stockflowApi.listUsers(),
        stockflowApi.listRoles(),
        stockflowApi.listPermissions(),
      ]);

      const mappedUsers: User[] = (usersRes.data as unknown as Record<string, unknown>[]).map(
        (u) => {
          const roleObj = typeof u.roleId === 'object' ? (u.roleId as Record<string, unknown>) : null;
          const name = String(u.fullName ?? '');
          return {
            id: String(u.id ?? u._id),
            companyId: u.companyId ? String(u.companyId) : undefined,
            branchId: refId(u.branchId) || undefined,
            fullName: name,
            fullNameAr: String(u.fullNameAr ?? name),
            email: String(u.email ?? ''),
            roleId: roleObj ? String(roleObj.id ?? roleObj._id) : String(u.roleId ?? ''),
            roleName: roleObj ? String(roleObj.name ?? '') : undefined,
            scopeType: (u.scopeType as User['scopeType']) ?? 'company',
            scopedWarehouseIds: Array.isArray(u.scopedWarehouseIds)
              ? u.scopedWarehouseIds.map((w) => refId(w)).filter(Boolean)
              : [],
            status: (u.status as User['status']) ?? 'active',
            avatarInitials: initialsFor(name),
            lastActiveAt: String(u.lastActiveAt ?? u.updatedAt ?? new Date().toISOString()),
          };
        }
      );

      set({
        users: mappedUsers,
        roles: rolesRes.data,
        permissionCatalog: permsRes.data,
      });
    },

    createUserAccount: async (payload) => {
      await stockflowApi.createUser(payload);
      await get().loadAdminAccessData();
    },

    updateUserAccount: async (userId, payload) => {
      await stockflowApi.updateUser(userId, payload);
      await get().loadAdminAccessData();
    },

    createCustomRole: async (payload) => {
      await stockflowApi.createRole(payload);
      await get().loadAdminAccessData();
    },

    toggleRolePermission: async (roleId, permission) => {
      const role = get().roles.find((r) => r.id === roleId);
      if (!role) return;
      const exists = role.permissions.includes(permission);
      const nextPermissions = exists
        ? role.permissions.filter((p) => p !== permission)
        : [...role.permissions, permission];
      await stockflowApi.updateRole(roleId, { permissions: nextPermissions });
      set((s) => ({
        roles: s.roles.map((r) =>
          r.id === roleId ? { ...r, permissions: nextPermissions } : r
        ),
        permissions:
          get().currentUser.roleId === roleId ? nextPermissions : s.permissions,
      }));
    },

    updateUserScope: async (userId, scopeType, scopedWarehouseIds) => {
      await stockflowApi.updateUser(userId, { scopeType, scopedWarehouseIds });
      set((s) => ({
        users: s.users.map((u) =>
          u.id === userId ? { ...u, scopeType, scopedWarehouseIds } : u
        ),
      }));
    },

    getCurrentUser: () => get().currentUser,

    getCurrentRole: () => {
      const { currentUser, roles, permissions } = get();
      const matched = roles.find((r) => r.id === currentUser.roleId);
      if (matched) return matched;
      return {
        ...EMPTY_ROLE,
        id: currentUser.roleId,
        name: currentUser.roleName || 'Authenticated User',
        nameAr: currentUser.roleName || 'مستخدم مسجل',
        permissions,
      };
    },

    hasPermission: (permission) => get().permissions.includes(permission),

    canAccessWarehouse: (warehouseId) => {
      const user = get().currentUser;
      if (user.scopeType === 'company' || user.roleName === 'Super Admin') return true;
      return user.scopedWarehouseIds.includes(warehouseId);
    },
  };
});
