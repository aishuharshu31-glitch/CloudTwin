import React from 'react';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export default function AlertBanner({ alerts = [], onDismiss }) {
  if (!alerts || alerts.length === 0) return null;

  const styleMap = {
    critical: {
      border: 'border-rose-900/60 bg-rose-950/40 text-rose-200',
      icon: AlertCircle,
      iconColor: 'text-rose-400',
    },
    warning: {
      border: 'border-amber-900/60 bg-amber-950/40 text-amber-200',
      icon: AlertTriangle,
      iconColor: 'text-amber-400',
    },
    info: {
      border: 'border-cyan-900/60 bg-cyan-950/40 text-cyan-200',
      icon: Info,
      iconColor: 'text-cyan-400',
    },
  };

  return (
    <div className="space-y-2 mb-6">
      {alerts.map((alert) => {
        const conf = styleMap[alert.level] || styleMap.info;
        const Icon = conf.icon;
        return (
          <div
            key={alert.id || alert.title}
            className={`flex items-start justify-between p-3.5 rounded-lg border text-xs ${conf.border}`}
          >
            <div className="flex items-start space-x-2.5">
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${conf.iconColor}`} />
              <div>
                <span className="font-bold mr-2 text-white">{alert.title}</span>
                <span className="opacity-90">{alert.message}</span>
                {alert.component && (
                  <span className="ml-2 font-mono text-[10px] uppercase opacity-60">
                    [{alert.component}]
                  </span>
                )}
              </div>
            </div>
            {onDismiss && (
              <button
                onClick={() => onDismiss(alert.id)}
                className="opacity-60 hover:opacity-100 p-0.5 transition-opacity"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
