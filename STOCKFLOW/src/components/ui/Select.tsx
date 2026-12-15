import { Check, ChevronDown, Search } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../stores/useLocaleStore';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  size?: 'xs' | 'sm';
  className?: string;
  ariaLabel?: string;
  error?: boolean;
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  searchable,
  size = 'sm',
  className = '',
  ariaLabel,
  error = false,
}: SelectProps) {
  const { t, isRtl } = useT();
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const showSearch = searchable ?? options.length > 7;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [options, search]);

  const computeCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(280, options.length * 36 + (showSearch ? 46 : 12));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    const minWidth = Math.max(rect.width, 180);
    const maxLeft = window.innerWidth - minWidth - 8;
    const alignedLeft = isRtl ? rect.right - minWidth : rect.left;
    const left = Math.max(8, Math.min(alignedLeft, maxLeft));

    return {
      top: openUpward ? rect.top - 4 : rect.bottom + 4,
      left,
      width: minWidth,
      openUpward,
    };
  }, [isRtl, options.length, showSearch]);

  const openMenu = () => {
    if (disabled) return;
    setSearch('');
    const idx = options.findIndex((o) => o.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);
    setCoords(computeCoords());
    setOpen(true);
    if (showSearch) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleScrollOrResize = () => setCoords(computeCoords());
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open, computeCoords]);

  const selectOption = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(filteredOptions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target) selectOption(target);
    }
  };

  const sizeClasses =
    size === 'xs'
      ? 'px-2.5 py-1 text-[11px] min-h-[28px]'
      : 'px-3 py-1.5 text-xs min-h-[32px]';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        className={`w-full flex items-center justify-between gap-2 rounded-md border bg-white text-start transition-all cursor-pointer disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${sizeClasses} ${
          error
            ? 'border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-200'
            : open
            ? 'border-[#1F4263] ring-2 ring-[#65B9E8]/30 shadow-2xs'
            : 'border-slate-200 hover:border-slate-300 focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/25'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption ? 'text-[#142A43] font-medium' : 'text-slate-400'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder ?? t.common.selectOption}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#142A43]' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            dir={isRtl ? 'rtl' : 'ltr'}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.openUpward ? 'translateY(-100%)' : undefined,
            }}
            onKeyDown={handleKeyDown}
            className="z-[80] bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
          >
            {showSearch && (
              <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={t.common.search}
                    className="w-full ps-7 pe-2.5 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-[#65B9E8]"
                  />
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto py-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400">
                  {t.common.noData}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => selectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-start transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[#142A43] text-white font-medium'
                          : isHighlighted
                          ? 'bg-[#65B9E8]/15 text-[#142A43]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div
                            className={`text-[10px] truncate ${
                              isSelected ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#65B9E8] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
