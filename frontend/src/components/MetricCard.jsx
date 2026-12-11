import React from 'react';

export default function MetricCard({
  title,
  value,
  unit = '',
  subtitle,
  icon: Icon,
  status = 'normal',
  trend,
  className = ''
}) {
  const statusStyles = {
    normal: 'border-[#1f293d] hover:border-cyan-500/40 text-cyan-400',
    success: 'border-emerald-800/50 hover:border-emerald-600/60 text-emerald-400',
    warning: 'border-amber-800/50 hover:border-amber-600/60 text-amber-400',
    danger: 'border-rose-800/50 hover:border-rose-600/60 text-rose-400',
  };

  return (
    <div className={`bg-[#111827] border rounded-xl p-5 transition-all duration-200 shadow-sm relative overflow-hidden group ${statusStyles[status] || statusStyles.normal} ${className}`}>
      {/* Background ambient gradient */}
      <div className="absolute -top-12 -right-12 w-28 h-28 bg-cyan-500/5 rounded-full blur-2xl group-hover:bg-cyan-500/10 transition-colors pointer-events-none" />

      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            {title}
          </p>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-black tracking-tight text-white font-mono">
              {value}
            </span>
            {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
          </div>
        </div>

        {Icon && (
          <div className="p-2.5 rounded-lg bg-[#161f30] border border-[#1f293d] shrink-0">
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 pt-3 border-t border-[#1a2333] flex items-center justify-between text-xs relative z-10">
          <span className="text-slate-400 truncate mr-2">{subtitle}</span>
          {trend && (
            <span className={`font-semibold shrink-0 ${trend.positive ? 'text-emerald-400' : 'text-amber-400'}`}>
              {trend.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
