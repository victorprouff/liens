interface LogoProps {
  size?: number;
  showText?: boolean;
  textClassName?: string;
  className?: string;
}

export function Logo({ size = 32, showText = true, textClassName, className }: LogoProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className ?? ""}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 520 520"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="liens.app"
        role="img"
        className="shrink-0"
      >
        <rect width="520" height="520" rx="116" fill="#f8fafc"/>
        <line x1="260" y1="260" x2="125" y2="120" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round"/>
        <line x1="260" y1="260" x2="395" y2="120" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round"/>
        <line x1="260" y1="260" x2="105" y2="305" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round"/>
        <line x1="260" y1="260" x2="415" y2="320" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round"/>
        <line x1="260" y1="260" x2="260" y2="425" stroke="#94a3b8" strokeWidth="24" strokeLinecap="round"/>
        <circle cx="125" cy="120" r="44" fill="#3b82f6"/>
        <circle cx="395" cy="120" r="44" fill="#10b981"/>
        <circle cx="105" cy="305" r="44" fill="#ec4899"/>
        <circle cx="415" cy="320" r="44" fill="#f59e0b"/>
        <circle cx="260" cy="425" r="44" fill="#8b5cf6"/>
        <circle cx="260" cy="260" r="62" fill="#1e293b"/>
        <circle cx="260" cy="260" r="28" fill="#f8fafc"/>
      </svg>
      {showText && (
        <span className={`font-semibold tracking-tight ${textClassName ?? ""}`}>
          liens.app
        </span>
      )}
    </div>
  );
}
