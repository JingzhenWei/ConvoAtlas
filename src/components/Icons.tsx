import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

export function BrandLogo(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.75" />
      <path d="M10 11.5L16 8.5L22 12L16 16.5L10 11.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M16 16.5L22 21.5M16 16.5L10 21.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10" cy="11.5" r="2.2" fill="currentColor" />
      <circle cx="22" cy="12" r="2.2" fill="currentColor" />
      <circle cx="16" cy="16.5" r="2.5" fill="currentColor" />
      <circle cx="10" cy="21.5" r="2" fill="currentColor" />
      <circle cx="22" cy="21.5" r="2" fill="currentColor" />
    </svg>
  );
}

export function GraphIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <circle cx="5" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="15" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="10.5" cy="14.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 6L12.8 5.6M6.3 7.8L9.2 12.6M13.8 7.4L11.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function SunMoonIcon({ dark, ...props }: IconProps & { dark: boolean }) {
  return dark ? (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function ExpandIcon({ expanded, ...props }: IconProps & { expanded: boolean }) {
  return expanded ? (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <path d="M7.5 3.5V7.5H3.5M12.5 3.5V7.5H16.5M7.5 16.5V12.5H3.5M12.5 16.5V12.5H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <path d="M3.5 7.5V3.5H7.5M16.5 7.5V3.5H12.5M3.5 12.5V16.5H7.5M16.5 12.5V16.5H12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      <circle cx="8.8" cy="8.8" r="5.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12.8 12.8L16.5 16.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
