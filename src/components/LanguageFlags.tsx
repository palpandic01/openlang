import type { LangCode } from '../utils/translatorApi';

interface FlagIconProps {
  code: LangCode;
  className?: string;
}

export function FlagIcon({ code, className = 'h-6 w-6' }: FlagIconProps) {
  if (code === 'en') {
    return (
      <svg viewBox="0 0 36 36" className={`${className} rounded-full shrink-0`} aria-hidden="true">
        <clipPath id="flag-en-circle">
          <circle cx="18" cy="18" r="18" />
        </clipPath>
        <g clipPath="url(#flag-en-circle)">
          <rect width="36" height="36" fill="#242F49" />
          <path d="M0 0 L36 36 M36 0 L0 36" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0 0 L36 36 M36 0 L0 36" stroke="#B51A2B" strokeWidth="2.8" />
          <path d="M18 0 V36 M0 18 H36" stroke="#FFFFFF" strokeWidth="9.5" />
          <path d="M18 0 V36 M0 18 H36" stroke="#B51A2B" strokeWidth="5.4" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 36 36" className={`${className} rounded-full shrink-0`} aria-hidden="true">
      <clipPath id="flag-fr-circle">
        <circle cx="18" cy="18" r="18" />
      </clipPath>
      <g clipPath="url(#flag-fr-circle)">
        <rect x="0" y="0" width="12" height="36" fill="#242F49" />
        <rect x="12" y="0" width="12" height="36" fill="#FFFFFF" />
        <rect x="24" y="0" width="12" height="36" fill="#B51A2B" />
      </g>
    </svg>
  );
}
