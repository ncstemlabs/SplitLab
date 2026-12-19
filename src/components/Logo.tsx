import { useId } from 'react';

export function LogoMark({ size = 32 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="SplitLab logo"
    >
      <defs>
        <linearGradient id={`lg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1A9BDD" />
          <stop offset="1" stopColor="#0768A2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#lg-${id})`} />
      <path
        d="M11 26.5c5.2 0 5.2-4.4 10.5-4.4S26.7 26.5 32 26.5s5.2-4.4 10.5-4.4S47.7 26.5 53 26.5"
        fill="none"
        stroke="#fff"
        strokeWidth="4.3"
        strokeLinecap="round"
      />
      <path
        d="M11 37.5c5.2 0 5.2-4.4 10.5-4.4S26.7 37.5 32 37.5s5.2-4.4 10.5-4.4S47.7 37.5 53 37.5"
        fill="none"
        stroke="#fff"
        strokeOpacity=".72"
        strokeWidth="4.3"
        strokeLinecap="round"
      />
      <path
        d="M11 48.5c5.2 0 5.2-4.4 10.5-4.4S26.7 48.5 32 48.5s5.2-4.4 10.5-4.4S47.7 48.5 53 48.5"
        fill="none"
        stroke="#fff"
        strokeOpacity=".42"
        strokeWidth="4.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
