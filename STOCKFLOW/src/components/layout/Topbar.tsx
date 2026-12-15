import { Bell, ChevronDown, Globe, LogOut, Menu, Search, Settings, Shield, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useLocaleStore, useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';

export function Topbar() {
  const { t, locale } = useT();
  const toggleLocale = useLocaleStore((s) => s.toggleLocale);
  const { setMobileMenuOpen, setSearchOpen } = useUiStore();
  const { getCurrentUser, getCurrentRole, hasPermission, logout } = useAuthStore();
  const { notifications, warehouses, markNotificationRead, markAllNotificationsRead, settings } =
    useInventoryStore();

  const currentUser = getCurrentUser();
  const currentRole = getCurrentRole();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
      {/* Left: Mobile Menu + Company + Global Search */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden xl:flex items-center gap-2 pe-3 border-e border-slate-200">
          <span className="text-xs font-semibold text-[#142A43] truncate max-w-[200px]">
            {locale === 'ar' ? settings.companyNameAr : settings.companyName}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex items-center justify-between gap-3 w-full max-w-md px-3 py-1.5 text-xs text-slate-400 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-md transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{t.topbar.searchPlaceholder}</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-white border border-slate-200 rounded">
            {t.topbar.shortcut}
          </kbd>
        </button>
      </div>

      {/* Right: Language Switcher + Notifications + User Menu */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={toggleLocale}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-[#1F4263]" />
          <span>{t.topbar.language}</span>
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative p-2.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label={t.topbar.notifications}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold leading-none flex items-center justify-center ring-2 ring-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute end-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden z-40">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-semibold text-[#142A43]">{t.topbar.notifications}</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] text-[#1F4263] hover:underline font-medium cursor-pointer"
                  >
                    {t.topbar.markAllRead}
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.slice(0, 5).map((n) => (
                  <Link
                    key={n.id}
                    to={n.actionLink}
                    onClick={() => {
                      markNotificationRead(n.id);
                      setNotifOpen(false);
                    }}
                    className={`block px-4 py-3 hover:bg-slate-50 transition-colors ${
                      !n.isRead ? 'bg-[#65B9E8]/5' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-[#142A43]">
                        {locale === 'ar' ? n.titleAr : n.title}
                      </p>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#65B9E8] mt-1 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                      {locale === 'ar' ? n.messageAr : n.message}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt, locale)}</p>
                  </Link>
                ))}
              </div>
              <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 text-center">
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-medium text-[#1F4263] hover:underline"
                >
                  {t.topbar.viewAll}
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Profile & Role Switcher */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2 ps-2 pe-2 py-1 rounded-md hover:bg-slate-100 border border-transparent hover:border-slate-200 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-[#142A43] text-white text-[11px] font-semibold flex items-center justify-center">
              {currentUser.avatarInitials}
            </div>
            <div className="hidden md:block text-start">
              <div className="text-xs font-medium text-[#142A43] leading-tight">
                {locale === 'ar' ? currentUser.fullNameAr : currentUser.fullName}
              </div>
              <div className="text-[10px] text-slate-500 leading-tight">
                {locale === 'ar' ? currentRole.nameAr : currentRole.name}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
          </button>

          {profileOpen && (
            <div className="absolute end-0 mt-2 w-72 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  {t.topbar.signedInAs}
                </p>
                <p className="text-xs font-semibold text-[#142A43] mt-0.5">
                  {locale === 'ar' ? currentUser.fullNameAr : currentUser.fullName}
                </p>
                <p className="text-[11px] text-slate-500">{currentUser.email}</p>
              </div>

              <div className="px-4 py-3 border-b border-slate-100 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#1F4263]" />
                    {t.topbar.roleLabel}
                  </span>
                  <span className="font-semibold text-[#142A43]">
                    {locale === 'ar' ? currentRole.nameAr : currentRole.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">{t.topbar.scope}</span>
                  <span className="font-medium text-slate-700">
                    {currentUser.scopeType === 'company'
                      ? t.topbar.companyWide
                      : currentUser.scopedWarehouseIds
                          .map((wid) => warehouses.find((w) => w.id === wid)?.code ?? wid)
                          .join(', ')}
                  </span>
                </div>
              </div>

              <div className="p-1.5 space-y-0.5 text-xs">
                {hasPermission('users.manage') && (
                  <Link
                    to="/users-roles"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100"
                  >
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.nav.usersRoles}</span>
                  </Link>
                )}
                {hasPermission('settings.manage') && (
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100"
                  >
                    <Settings className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.nav.settings}</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    void logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.topbar.signOut}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
