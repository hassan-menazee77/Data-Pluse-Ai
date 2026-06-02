import React from "react";

interface DataPulseLogoProps {
  className?: string;
  iconOnly?: boolean;
}

export const DataPulseLogo: React.FC<DataPulseLogoProps> = ({ className = "h-7", iconOnly = false }) => {
  return (
    <div className={`flex items-center gap-2 select-none ${className}`}>
      {/* Hand-crafted vector representation matching the uploaded design exactly */}
      <svg 
        viewBox="0 0 100 100" 
        className="h-full w-auto flex-shrink-0" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Highly polished green gradient matching the glow signature in the reference design */}
        <defs>
          <linearGradient id="logoGlow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {/* Floating pulse point above the peak matching the original */}
        <circle cx="65" cy="28" r="9" fill="url(#logoGlow)" />

        {/* Dynamic fluid heartbeat/analytics path */}
        <path 
          d="M 22 72 L 44 44 L 66 72 L 88 52" 
          stroke="url(#logoGlow)" 
          strokeWidth="11" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
        />

        {/* Core pulse junctions */}
        <circle cx="22" cy="72" r="5" fill="#ffffff" className="dark:fill-slate-950" stroke="url(#logoGlow)" strokeWidth="3" />
        <circle cx="88" cy="52" r="5" fill="#ffffff" className="dark:fill-slate-950" stroke="url(#logoGlow)" strokeWidth="3" />
      </svg>
      
      {!iconOnly && (
        <span className="font-display font-extrabold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1">
          <span>DataPulse</span>
          <span className="text-emerald-500 dark:text-emerald-400">AI</span>
        </span>
      )}
    </div>
  );
};
