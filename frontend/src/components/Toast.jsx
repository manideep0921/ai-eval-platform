import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, XCircle, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "info", duration = 4000) => {
    const id = Date.now();
    setToasts((prev) => [...prev.slice(-4), { id, message, type, duration }]);
    if (duration > 0) {
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), duration);
    }
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

const TOAST_CONFIG = {
  success: {
    icon: CheckCircle2,
    border: "border-accent-green/30",
    bar:   "bg-accent-green",
    iconCls: "text-accent-green",
  },
  error: {
    icon: XCircle,
    border: "border-accent-red/30",
    bar:   "bg-accent-red",
    iconCls: "text-accent-red",
  },
  info: {
    icon: Info,
    border: "border-accent-blue/30",
    bar:   "bg-accent-blue",
    iconCls: "text-accent-blue",
  },
  warning: {
    icon: AlertCircle,
    border: "border-accent-amber/30",
    bar:   "bg-accent-amber",
    iconCls: "text-accent-amber",
  },
};

function Toast({ toast, onClose }) {
  const cfg = TOAST_CONFIG[toast.type] || TOAST_CONFIG.info;
  const Icon = cfg.icon;
  const dur = toast.duration || 4000;

  return (
    <div
      className={`pointer-events-auto relative overflow-hidden animate-slide-up flex items-start gap-3
                  bg-gh-overlay border ${cfg.border} rounded-lg px-4 py-3 max-w-[340px] w-max`}
    >
      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gh-border overflow-hidden rounded-b-lg">
        <div
          className={`h-full ${cfg.bar} opacity-60 rounded-full`}
          style={{ animation: `shrink ${dur}ms linear forwards` }}
        />
      </div>

      <Icon size={16} className={`${cfg.iconCls} flex-shrink-0 mt-0.5`} />
      <span className="text-sm font-mono text-fg-default flex-1 leading-relaxed">{toast.message}</span>
      <button onClick={onClose} className="btn-icon p-0.5 ml-1 flex-shrink-0 -mr-1">
        <X size={13} />
      </button>
    </div>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
