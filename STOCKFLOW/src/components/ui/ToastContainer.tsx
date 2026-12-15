import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useUiStore } from '../../stores/useUiStore';

const iconMap = {
  success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
  error: <XCircle className="w-4 h-4 text-rose-600 shrink-0" />,
  warning: <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />,
  info: <Info className="w-4 h-4 text-[#3CA0D8] shrink-0" />,
};

export function ToastContainer() {
  const { toasts, removeToast } = useUiStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 end-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 bg-white border border-slate-200 rounded-lg shadow-lg p-3.5"
        >
          <div className="mt-0.5">{iconMap[toast.type]}</div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#142A43]">{toast.title}</p>
            {toast.description && (
              <p className="text-xs text-slate-500 mt-0.5 leading-snug">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
