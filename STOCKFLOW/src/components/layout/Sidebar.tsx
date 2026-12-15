import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderTree,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  Package,
  PackageCheck,
  PackageMinus,
  RotateCcw,
  Ruler,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Permission } from '../../types/domain';

interface NavItem {
  to: string;
  labelKey: keyof ReturnType<typeof useT>['t']['nav'];
  icon: ComponentType<{ className?: string }>;
  permission: Permission;
  badgeCount?: number;
}

interface NavGroup {
  sectionKey: keyof ReturnType<typeof useT>['t']['navSections'];
  items: NavItem[];
}

export function Sidebar() {
  const { t, isRtl } = useT();
  const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenuOpen } = useUiStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const unreadNotifications = useInventoryStore(
    (s) => s.notifications.filter((n) => !n.isRead).length
  );

  const navGroups: NavGroup[] = [
    {
      sectionKey: 'main',
      items: [
        { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/products', labelKey: 'products', icon: Package, permission: 'products.view' },
        { to: '/categories', labelKey: 'categories', icon: FolderTree, permission: 'categories.view' },
        { to: '/units', labelKey: 'units', icon: Ruler, permission: 'units.view' },
        { to: '/warehouses', labelKey: 'warehouses', icon: Warehouse, permission: 'warehouses.view' },
        { to: '/inventory', labelKey: 'inventory', icon: Boxes, permission: 'inventory.view' },
        { to: '/batches-serials', labelKey: 'batchesSerials', icon: Layers, permission: 'inventory.view' },
        { to: '/reservations', labelKey: 'reservations', icon: LockKeyhole, permission: 'inventory.view' },
        { to: '/stock-movements', labelKey: 'movements', icon: Activity, permission: 'movements.view' },
      ],
    },
    {
      sectionKey: 'operations',
      items: [
        { to: '/purchase-orders', labelKey: 'purchaseOrders', icon: FileText, permission: 'po.view' },
        { to: '/goods-receiving', labelKey: 'goodsReceiving', icon: PackageCheck, permission: 'receiving.view' },
        { to: '/stock-issues', labelKey: 'stockIssues', icon: PackageMinus, permission: 'issues.view' },
        { to: '/stock-transfers', labelKey: 'stockTransfers', icon: ArrowLeftRight, permission: 'transfers.view' },
        { to: '/stock-adjustments', labelKey: 'stockAdjustments', icon: SlidersHorizontal, permission: 'adjustments.view' },
        { to: '/stocktaking', labelKey: 'stocktaking', icon: ClipboardCheck, permission: 'stocktaking.view' },
        { to: '/returns', labelKey: 'returns', icon: RotateCcw, permission: 'returns.view' },
      ],
    },
    {
      sectionKey: 'management',
      items: [
        { to: '/suppliers', labelKey: 'suppliers', icon: Truck, permission: 'suppliers.view' },
        { to: '/reports', labelKey: 'reports', icon: BarChart3, permission: 'reports.view' },
        {
          to: '/notifications',
          labelKey: 'notifications',
          icon: Bell,
          permission: 'notifications.view',
          badgeCount: unreadNotifications,
        },
      ],
    },
    {
      sectionKey: 'administration',
      items: [
        { to: '/organization', labelKey: 'organization', icon: Building2, permission: 'org.manage' },
        { to: '/users-roles', labelKey: 'usersRoles', icon: Users, permission: 'users.manage' },
        { to: '/audit-logs', labelKey: 'auditLogs', icon: ShieldCheck, permission: 'audit.view' },
        { to: '/settings', labelKey: 'settings', icon: Settings, permission: 'settings.manage' },
      ],
    },
  ];

  const renderContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <div className="flex flex-col h-full bg-[#142A43] text-slate-200 select-none">
        {/* Brand Header */}
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#1F4263] border border-[#65B9E8]/40 flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4 text-[#65B9E8]" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-wider text-white leading-tight truncate">
                  {t.brand.name}
                </div>
                <div className="text-[10px] text-[#65B9E8]/90 truncate">{t.brand.subtitle}</div>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleSidebar}
              className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              title="Toggle sidebar"
            >
              {collapsed ? (
                isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
              ) : isRtl ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {navGroups.map((group) => {
            const visibleItems = group.items.filter((item) => hasPermission(item.permission));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.sectionKey}>
                {!collapsed && (
                  <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {t.navSections[group.sectionKey]}
                  </div>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => isMobile && setMobileMenuOpen(false)}
                        title={collapsed ? t.nav[item.labelKey] : undefined}
                        className={({ isActive }) =>
                          `group flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition-colors relative ${
                            isActive
                              ? 'bg-[#1F4263] text-white shadow-2xs'
                              : 'text-slate-300 hover:bg-white/8 hover:text-white'
                          } ${collapsed ? 'justify-center' : ''}`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span className="absolute start-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#65B9E8]" />
                            )}
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-[#65B9E8]' : 'text-slate-400 group-hover:text-slate-200'
                              }`}
                            />
                            {!collapsed && (
                              <span className="truncate flex-1">{t.nav[item.labelKey]}</span>
                            )}
                            {!collapsed && item.badgeCount !== undefined && item.badgeCount > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#65B9E8] text-[#142A43] tabular-nums">
                                {item.badgeCount}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom environment badge */}
        {!collapsed && (
          <div className="p-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
            <span>{t.brand.version}</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {t.brand.ledgerReady}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-e border-slate-200 transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-64 h-full">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
}
