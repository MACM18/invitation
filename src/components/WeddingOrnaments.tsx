export function SacredEmblem({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">
      <circle cx="60" cy="60" r="45" stroke="currentColor" strokeWidth="0.8" opacity="0.5" />
      <circle cx="60" cy="60" r="36" stroke="currentColor" strokeWidth="0.8" opacity="0.32" />
      <path d="M60 27v52M48 43h24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M60 12v7m0 82v7M12 60h7m82 0h7" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
      <path d="M43 91c-13-8-18-20-18-32m18 32c-8-3-11-9-11-15m11 15c-3-8-2-15 1-21m33 21c13-8 18-20 18-32M77 91c8-3 11-9 11-15M77 91c3-8 2-15-1-21" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M29 68c-7-1-10-5-10-10 7 0 10 4 10 10Zm7 13c-8 1-12-2-13-7 7-3 11 0 13 7Zm55-13c7-1 10-5 10-10-7 0-10 4-10 10Zm-7 13c8 1 12-2 13-7-7-3-11 0-13 7Z" fill="currentColor" opacity="0.38" />
      <circle cx="60" cy="85" r="2" fill="currentColor" />
    </svg>
  );
}

export function OliveFlourish({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 46" fill="none" aria-hidden="true" focusable="false">
      <path d="M9 23h38m86 0h38M51 23c12-14 24-14 39 0 15-14 27-14 39 0M51 23c12 14 24 14 39 0 15 14 27 14 39 0" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" opacity="0.65" />
      <path d="M90 11v24M84 18h12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M67 14c-5-7-10-7-13-5 1 6 5 8 13 5Zm-7 17c-7 1-10 5-10 9 6 1 10-2 10-9Zm53-17c5-7 10-7 13-5-1 6-5 8-13 5Zm7 17c7 1 10 5 10 9-6 1-10-2-10-9Z" fill="currentColor" opacity="0.42" />
      <circle cx="9" cy="23" r="2" fill="currentColor" opacity="0.5" />
      <circle cx="171" cy="23" r="2" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

export function Petal({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 28 40" fill="none" aria-hidden="true" focusable="false">
      <path d="M14 38C4 31 1 18 6 9 9 4 14 2 14 2s6 3 9 9c4 9 0 21-9 27Z" fill="currentColor" fillOpacity="0.7" />
      <path d="M14 36c-1-10 1-20 5-27" stroke="currentColor" strokeOpacity="0.55" strokeWidth="0.8" />
    </svg>
  );
}
