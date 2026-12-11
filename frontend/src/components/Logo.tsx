export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`rounded-lg shadow-[0_1px_2px_rgb(15_23_42/0.2)] ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-indigo-600" />
      <rect x="10" y="8" width="12" height="16" rx="1.5" className="fill-white" />
      <path
        d="M12.5 11.5h7M12.5 14h4.5M12.5 18v3.5M14.2 18v3.5M15.4 18v3.5M17 18v3.5M18.4 18v3.5M19.5 18v3.5"
        className="stroke-indigo-600"
        strokeWidth="1.1"
      />
      <path
        d="M6.5 11V6.5H11M25.5 11V6.5H21M6.5 21v4.5H11M25.5 21v4.5H21"
        fill="none"
        className="stroke-white"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
