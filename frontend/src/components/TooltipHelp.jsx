import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export default function TooltipHelp({ text }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative inline-block ml-1.5 align-middle">
      <button
        type="button"
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        className="text-slate-500 hover:text-cyan-400 transition-colors focus:outline-none"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {visible && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 rounded-lg bg-[#1a2333] border border-[#2b3954] text-[11px] text-slate-200 shadow-xl z-50 pointer-events-none leading-relaxed">
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1a2333]" />
        </div>
      )}
    </div>
  );
}
