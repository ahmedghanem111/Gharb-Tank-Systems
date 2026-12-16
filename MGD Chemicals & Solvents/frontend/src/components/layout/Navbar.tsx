import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { usePublicCategories, useWebsiteSettings } from '../../hooks/useSettings';
import { useQuotationCart } from '../../context/QuotationCartContext';

export const Navbar: React.FC = () => {
  const { data: settings } = useWebsiteSettings();
  const { data: categories } = usePublicCategories();
  const { items } = useQuotationCart();
  const navigate = useNavigate();
  const location = useLocation();
  const isCategoryRoute = location.pathname.startsWith('/categories/');

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2 py-1.5 transition ${
      isActive ? 'text-[#145333] font-bold' : 'text-[#202B25] hover:text-[#145333]'
    }`;

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `py-2 border-b border-[#E3E9E4] transition ${
      isActive ? 'text-[#145333] font-bold' : 'text-[#202B25]'
    }`;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      navigate(`/products?search=${encodeURIComponent(q)}`);
      setMobileOpen(false);
    } else {
      navigate('/products');
    }
  };

  const whatsappUrl = `https://wa.me/${(settings?.whatsappNumber || '201000000000').replace(/\D/g, '')}?text=${encodeURIComponent(
    'السلام عليكم، أود الاستفسار عن منتجات MGD Chemicals & Solvents.'
  )}`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#E3E9E4] shadow-xs">
      {/* Top Info Strip */}
      <div className="bg-[#0D3828] text-white text-xs py-1.5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4">
            <span>{settings?.companyNameAr || 'MGD للكيماويات والمذيبات'}</span>
            {settings?.workingHoursAr && (
              <span className="hidden md:inline text-emerald-200">{settings.workingHoursAr}</span>
            )}
          </div>
          <div className="flex items-center gap-4">
            {settings?.phone && (
              <a href={`tel:${settings.phone}`} className="ltr-num hover:text-emerald-200 transition">
                {settings.phone}
              </a>
            )}
            {settings?.email && (
              <a href={`mailto:${settings.email}`} className="hidden sm:inline ltr-num hover:text-emerald-200 transition">
                {settings.email}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-20 gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center shrink-0">
            <img
              src={settings?.logoUrl || '/images/mgd-logo.png'}
              alt="MGD Chemicals & Solvents"
              className="h-12 w-auto object-contain"
            />
          </Link>

          {/* Desktop Links */}
          <nav className="hidden lg:flex items-center gap-2 text-sm font-medium text-[#202B25]">
            <NavLink to="/" end className={desktopLinkClass}>
              الرئيسية
            </NavLink>

            <div
              className="relative"
              onMouseEnter={() => setCatDropdownOpen(true)}
              onMouseLeave={() => setCatDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                className={`flex items-center gap-1 px-2 py-1.5 transition ${
                  isCategoryRoute
                    ? 'text-[#145333] font-bold'
                    : 'text-[#202B25] hover:text-[#145333]'
                }`}
              >
                <span>الأقسام</span>
                <ChevronDown className="w-4 h-4" />
              </button>
              {catDropdownOpen && (
                <div className="absolute right-0 top-full w-60 bg-white border border-[#E3E9E4] rounded-lg shadow-lg py-2 z-50">
                  <NavLink
                    to="/products"
                    onClick={() => setCatDropdownOpen(false)}
                    className={({ isActive }) =>
                      `block px-4 py-2 text-sm font-semibold hover:bg-[#EAF2ED] ${
                        isActive ? 'bg-[#EAF2ED] text-[#145333]' : 'text-[#145333]'
                      }`
                    }
                  >
                    جميع المنتجات
                  </NavLink>
                  <div className="my-1 border-t border-[#E3E9E4]" />
                  {categories?.map((cat) => (
                    <NavLink
                      key={cat._id}
                      to={`/categories/${cat.slug}`}
                      onClick={() => setCatDropdownOpen(false)}
                      className={({ isActive }) =>
                        `block px-4 py-2 text-sm hover:bg-[#EAF2ED] hover:text-[#145333] ${
                          isActive ? 'bg-[#EAF2ED] text-[#145333] font-bold' : 'text-[#202B25]'
                        }`
                      }
                    >
                      {cat.nameAr}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            <NavLink to="/products" className={desktopLinkClass}>
              المنتجات
            </NavLink>
            {settings?.pagesVisibility?.about !== false && (
              <NavLink to="/about" className={desktopLinkClass}>
                من نحن
              </NavLink>
            )}
            {settings?.pagesVisibility?.faq !== false && (
              <NavLink to="/faq" className={desktopLinkClass}>
                الأسئلة الشائعة
              </NavLink>
            )}
            {settings?.pagesVisibility?.contact !== false && (
              <NavLink to="/contact" className={desktopLinkClass}>
                تواصل معنا
              </NavLink>
            )}
          </nav>

          {/* Search Bar (Desktop) */}
          {settings?.pagesVisibility?.searchBar !== false && (
            <form onSubmit={handleSearch} className="hidden md:flex items-center flex-1 max-w-xs">
              <div className="relative w-full">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم المنتج أو الكود..."
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg pr-3 pl-9 py-2 text-sm focus:outline-none focus:border-[#145333]"
                />
                <button
                  type="submit"
                  aria-label="بحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#758078] hover:text-[#145333]"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* Actions: Cart + WhatsApp + Mobile Menu */}
          <div className="flex items-center gap-2.5">
            <Link
              to="/cart"
              className="relative inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E3E9E4] bg-[#F5F7F5] hover:bg-[#EAF2ED] text-[#202B25] text-sm font-medium transition"
              aria-label="سلة طلب عرض السعر"
            >
              <ShoppingBag className="w-4 h-4 text-[#145333]" />
              <span className="hidden sm:inline">طلب التسعير</span>
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-bold bg-[#145333] text-white rounded-full">
                {items.length}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[#E3E9E4] text-[#202B25]"
              aria-label="القائمة"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-[#E3E9E4] px-4 py-4 space-y-4">
          {settings?.pagesVisibility?.searchBar !== false && (
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن منتج كيميائي أو مذيب..."
                className="flex-1 bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#145333] text-white rounded-lg text-sm font-medium"
              >
                بحث
              </button>
            </form>
          )}

          <div className="flex flex-col space-y-2 text-sm font-medium">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={mobileLinkClass}>
              الرئيسية
            </NavLink>
            <NavLink to="/products" onClick={() => setMobileOpen(false)} className={mobileLinkClass}>
              جميع المنتجات
            </NavLink>
            <div className="py-1">
              <div className="text-xs text-[#758078] mb-1">الأقسام</div>
              <div className="grid grid-cols-2 gap-2">
                {categories?.map((cat) => (
                  <NavLink
                    key={cat._id}
                    to={`/categories/${cat.slug}`}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `px-3 py-2 rounded-md text-xs font-medium ${
                        isActive ? 'bg-[#EAF2ED] text-[#145333] font-bold' : 'bg-[#F5F7F5] text-[#202B25]'
                      }`
                    }
                  >
                    {cat.nameAr}
                  </NavLink>
                ))}
              </div>
            </div>
            {settings?.pagesVisibility?.about !== false && (
              <NavLink to="/about" onClick={() => setMobileOpen(false)} className={mobileLinkClass}>
                من نحن
              </NavLink>
            )}
            {settings?.pagesVisibility?.faq !== false && (
              <NavLink to="/faq" onClick={() => setMobileOpen(false)} className={mobileLinkClass}>
                الأسئلة الشائعة
              </NavLink>
            )}
            {settings?.pagesVisibility?.contact !== false && (
              <NavLink to="/contact" onClick={() => setMobileOpen(false)} className={mobileLinkClass}>
                تواصل معنا
              </NavLink>
            )}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#145333] text-white font-medium"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل عبر واتساب</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
