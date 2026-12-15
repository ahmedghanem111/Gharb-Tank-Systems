import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, error, required, hint, children }: FieldProps) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-slate-700">
        {label}
        {required && <span className="text-rose-500 ms-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/25 disabled:bg-slate-50 disabled:text-slate-400';

export const selectClass =
  'w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/25 disabled:bg-slate-50';
