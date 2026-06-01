import { useAppStore } from '../store/useAppStore';
import { X, CheckCircle, AlertTriangle, Info, XCircle } from 'lucide-react';

const icons = {
  success: <CheckCircle className="w-5 h-5 text-emerald-400" />,
  error: <XCircle className="w-5 h-5 text-red-400" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-400" />,
  info: <Info className="w-5 h-5 text-blue-400" />,
};

const borders = {
  success: 'border-l-emerald-500',
  error: 'border-l-red-500',
  warning: 'border-l-amber-500',
  info: 'border-l-blue-500',
};

export default function NotificationToast() {
  const { toasts, removeToast } = useAppStore();

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((n) => (
        <div
          key={n.id}
          className={`pointer-events-auto flex items-start gap-3 bg-gray-900 border border-gray-700 border-l-4 ${borders[n.type]} rounded-xl px-4 py-3 shadow-2xl animate-slide-in`}
        >
          <div className="mt-0.5 flex-shrink-0">{icons[n.type]}</div>
          <p className="text-sm text-gray-200 flex-1">{n.message}</p>
          <button
            onClick={() => removeToast(n.id)}
            className="flex-shrink-0 text-gray-500 hover:text-gray-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
