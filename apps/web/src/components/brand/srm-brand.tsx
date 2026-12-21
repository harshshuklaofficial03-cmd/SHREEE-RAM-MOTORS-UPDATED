import React from 'react';
import { SRM_BRAND } from '@/lib/brand';

export function SrmShieldWatermark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 4L6 14v20c0 17.5 11.1 29.8 26 34 14.9-4.2 26-16.5 26-34V14L32 4z"
        fill={SRM_BRAND.colors.navy}
        stroke={SRM_BRAND.colors.orange}
        strokeWidth="3"
      />
      <text
        x="32"
        y="43"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="18"
        fontWeight="800"
        fontFamily="Manrope, Inter, sans-serif"
      >
        SRM
      </text>
    </svg>
  );
}

export function SrmLogoHorizontal({
  inverted = false,
  className = '',
}: {
  inverted?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <SrmShieldWatermark className="h-9 w-8 shrink-0" />
      <span className="flex flex-col leading-tight">
        <span
          className={`text-sm font-extrabold tracking-wide ${
            inverted ? 'text-white' : 'text-[#10243A]'
          }`}
        >
          {SRM_BRAND.name}
        </span>
        <span
          className={`text-[11px] font-medium ${
            inverted ? 'text-slate-300' : 'text-[#64748B]'
          }`}
        >
          {SRM_BRAND.tagline}
        </span>
      </span>
    </span>
  );
}
