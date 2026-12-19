interface EmblemProps {
  className?: string;
  monochrome?: boolean;
}

export function SchoolCrest({ className = 'w-10 h-10', monochrome = false }: EmblemProps) {
  const stroke = monochrome ? '#000000' : '#10b981';
  const fillBg = monochrome ? '#ffffff' : '#0f172a';
  const detail = monochrome ? '#000000' : '#f8fafc';
  const accent = monochrome ? '#000000' : '#34d399';

  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Pentagonal Indonesian school shield */}
      <path
        d="M60 6L108 28L96 86L60 114L24 86L12 28L60 6Z"
        fill={fillBg}
        stroke={stroke}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M60 14L100 32.5L89.8 81.5L60 105L30.2 81.5L20 32.5L60 14Z"
        fill="none"
        stroke={detail}
        strokeWidth="1.5"
        strokeOpacity={monochrome ? 1 : 0.35}
        strokeLinejoin="round"
      />
      {/* Nine-star subtle motif (An-Nahdliyah inspired) */}
      <polygon
        points="60,24 62.4,30.5 69.2,30.8 63.8,35 65.7,41.6 60,37.8 54.3,41.6 56.2,35 50.8,30.8 57.6,30.5"
        fill={accent}
      />
      <circle cx="42" cy="37" r="2.2" fill={detail} />
      <circle cx="78" cy="37" r="2.2" fill={detail} />
      <circle cx="34" cy="48" r="1.8" fill={detail} />
      <circle cx="86" cy="48" r="1.8" fill={detail} />
      {/* Open book representing knowledge */}
      <path
        d="M34 62C42 58 52 59 60 64C68 59 78 58 86 62V82C78 78 68 79 60 84C52 79 42 78 34 82V62Z"
        fill="none"
        stroke={detail}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <line x1="60" y1="64" x2="60" y2="84" stroke={detail} strokeWidth="2.5" />
      <path d="M40 68C45 66.5 51 67 55 69.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M40 74C45 72.5 51 73 55 75.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M80 68C75 66.5 69 67 65 69.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M80 74C75 72.5 69 73 65 75.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      {/* Pen nib / torch apex */}
      <path
        d="M60 45L65 54L60 58L55 54L60 45Z"
        fill={detail}
      />
      {/* Base ribbon bar */}
      <text
        x="60"
        y="96"
        textAnchor="middle"
        fill={detail}
        fontSize="8.5"
        fontWeight="700"
        fontFamily="serif"
        letterSpacing="1.2"
      >
        SMK AN
      </text>
    </svg>
  );
}
