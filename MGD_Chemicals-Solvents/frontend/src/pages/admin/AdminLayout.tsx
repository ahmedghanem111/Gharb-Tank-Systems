import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Users,
  X,
  ExternalLink,
} from 'lucide-react';
import { apiRequest, getAdminToken, setAdminToken } from '../../api/client';

interface AdminMe {
  userId: string;
  email: string;
  role: 'super_admin' | 'admin' | 'product_manager' | 'sales_manager';
  name: string;
}

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const token = getAdminToken();

  const { data: me, isLoading, isError } = useQuery({
    queryKey: ['admin-me'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: AdminMe }>('/admin/auth/me', {
        isAdmin: true,
      });
      return res.data;
    },
    enabled: !!token,
    retry: false,
  });

  useEffect(() => {
    if (!token || isError) {
      setAdminToken(null);
      navigate('/admin/login', { replace: true });
    }
  }, [token, isError, navigate]);

  const handleLogout = () => {
    setAdminToken(null);
    navigate('/admin/login');
  };

  if (isLoading || !me) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7F5] text-sm text-[#758078]">
        جاري التحقق من صلاحيات الدخول...
      </div>
    );
  }

  const canProducts = ['super_admin', 'admin', 'product_manager'].includes(me.role);
  const canSales = ['super_admin', 'admin', 'sales_manager'].includes(me.role);
  const canAdmin = ['super_admin', 'admin'].includes(me.role);

  const navItems = [
    { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard, end: true, show: true },
    { to: '/admin/quotations', label: 'طلبات عروض الأسعار', icon: FileSpreadsheet, show: canSales },
    { to: '/admin/products', label: 'المنتجات', icon: Package, show: canProducts },
    { to: '/admin/categories', label: 'الأقسام والعلامات', icon: FolderTree, show: canProducts },
    { to: '/admin/customers', label: 'العملاء والرسائل', icon: Users, show: canSales },
    { to: '/admin/settings', label: 'الإعدادات والصلاحيات', icon: Settings, show: canAdmin },
  ].filter((item) => item.show);

  return (
    <div className="min-h-screen bg-[#F5F7F5] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-64 bg-[#0D3828] text-white flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="relative p-5 border-b border-emerald-900 flex items-center justify-center">
          <div className="bg-white px-3 py-1.5 rounded-lg">
            <img src="/images/mgd-logo.png" alt="MGD" className="h-8 w-auto object-contain" />
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden absolute left-4 text-emerald-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#145333] text-white'
                      : 'text-emerald-100/80 hover:bg-emerald-900/60 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-emerald-900 space-y-3 text-xs">
          <div>
            <div className="font-bold text-white">{me.name}</div>
            <div className="text-emerald-200/75 ltr-num">{me.email}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              target="_blank"
              className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded bg-emerald-900/70 hover:bg-emerald-900 text-emerald-100"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>الموقع</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded bg-red-900/70 hover:bg-red-800 text-white"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E3E9E4] px-4 sm:px-6 h-16 flex items-center justify-between lg:justify-end">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg border border-[#E3E9E4]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-xs text-[#758078]">
            لوحة تحكم MGD للكيماويات والمذيبات
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet context={{ admin: me }} />
        </main>
      </div>
    </div>
  );
};
