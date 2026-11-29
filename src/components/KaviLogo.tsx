import React from 'react';

interface KaviLogoProps {
  size?: 'sm' | 'md';
}

export function KaviLogo({ size = 'md' }: KaviLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textClass = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`${iconSize} rounded-xl bg-[#14532D] text-white flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
          <path d="M12 18v4" />
          <path d="M8 22h8" />
        </svg>
      </span>
      <span className={`${textClass} font-display font-bold tracking-tight text-[#14532D]`}>
        KAVI
      </span>
    </span>
  );
}
