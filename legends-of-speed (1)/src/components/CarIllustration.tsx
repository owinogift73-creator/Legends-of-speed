import React, { useId } from 'react';
import { CarSpec } from '../types/game';

interface CarIllustrationProps {
  car: CarSpec;
  className?: string;
  showFloorReflection?: boolean;
}

export const CarIllustration: React.FC<CarIllustrationProps> = ({
  car,
  className = '',
  showFloorReflection = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const { bodyShape, primaryColor, secondaryColor, accentColor, spoilerSize } = car;

  const bodyGradId = `body-${uid}`;
  const glassGradId = `glass-${uid}`;
  const floorGradId = `floor-${uid}`;
  const discGradId = `disc-${uid}`;
  const sheenGradId = `sheen-${uid}`;

  const renderBodyPath = () => {
    switch (bodyShape) {
      case 'hatch':
        return (
          <>
            <path
              d="M 24 95 C 24 80, 30 74, 52 69 L 82 44 Q 118 41, 155 45 L 182 70 C 192 74, 196 84, 195 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 85 48 L 148 48 L 168 69 L 66 69 Z" fill={`url(#${glassGradId})`} />
            <line x1="115" y1="48" x2="115" y2="69" stroke="#1E293B" strokeWidth="2.5" />
            <rect x="30" y="86" width="160" height="7" rx="2" fill={secondaryColor} />
            <rect x="40" y="75" width="142" height="2.2" fill={accentColor} opacity="0.85" />
          </>
        );
      case 'rally':
        return (
          <>
            <path
              d="M 20 95 C 21 80, 28 73, 58 67 L 88 44 Q 118 42, 148 45 L 176 69 L 198 74 L 196 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 91 48 L 144 48 L 165 68 L 70 68 Z" fill={`url(#${glassGradId})`} />
            <line x1="117" y1="48" x2="117" y2="68" stroke="#1E293B" strokeWidth="2.5" />
            <path d="M 46 80 L 180 74 L 182 81 L 44 85 Z" fill={accentColor} opacity="0.9" />
            <rect x="22" y="88" width="172" height="7" rx="2" fill={secondaryColor} />
          </>
        );
      case 'muscle':
        return (
          <>
            <path
              d="M 18 95 C 18 78, 22 72, 64 66 L 94 46 Q 118 44, 142 46 L 186 67 L 200 72 L 198 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 96 50 L 138 50 L 166 67 L 76 67 Z" fill={`url(#${glassGradId})`} />
            <line x1="118" y1="50" x2="118" y2="67" stroke="#1E293B" strokeWidth="2.2" />
            <rect x="26" y="74" width="166" height="3" fill={accentColor} opacity="0.85" />
            <rect x="20" y="87" width="176" height="8" rx="2" fill={secondaryColor} />
          </>
        );
      case 'roadster':
        return (
          <>
            <path
              d="M 20 95 C 21 79, 25 74, 68 68 L 93 53 L 105 53 L 112 68 L 154 68 L 194 72 L 198 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 91 53 L 101 53 L 114 68 L 104 68 Z" fill="#38BDF8" opacity="0.72" />
            <rect x="131" y="56" width="9" height="12" rx="4" fill="#1E293B" />
            <rect x="30" y="78" width="162" height="2.8" fill={accentColor} opacity="0.88" />
            <rect x="22" y="88" width="174" height="7" rx="2" fill={secondaryColor} />
          </>
        );
      case 'coupe':
      case 'gt':
        return (
          <>
            <path
              d="M 16 95 C 17 80, 24 74, 66 65 L 100 44 Q 124 42, 147 45 L 186 67 L 202 74 L 198 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 102 48 L 142 48 L 172 67 L 78 67 Z" fill={`url(#${glassGradId})`} />
            <line x1="122" y1="48" x2="122" y2="67" stroke="#1E293B" strokeWidth="2" />
            <path d="M 30 78 L 190 78 L 188 81 L 28 81 Z" fill={accentColor} opacity="0.85" />
            <rect x="18" y="89" width="180" height="6" rx="2" fill={secondaryColor} />
          </>
        );
      case 'supercar':
        return (
          <>
            <path
              d="M 12 95 C 13 83, 22 77, 74 62 L 106 45 Q 130 43, 152 47 L 184 65 L 206 72 L 202 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 108 49 L 146 49 L 172 65 L 84 65 Z" fill={`url(#${glassGradId})`} />
            <path d="M 124 72 L 158 67 L 152 84 L 122 84 Z" fill="#0F172A" />
            <rect x="24" y="81" width="174" height="2.5" fill={accentColor} opacity="0.85" />
            <rect x="14" y="90" width="188" height="5" rx="2" fill={secondaryColor} />
          </>
        );
      case 'prototype':
        return (
          <>
            <path
              d="M 10 95 C 12 80, 20 74, 68 67 L 96 42 Q 120 40, 144 43 L 172 64 L 206 68 L 204 95 Z"
              fill={`url(#${bodyGradId})`}
            />
            <path d="M 98 46 L 138 46 L 160 64 L 80 64 Z" fill={`url(#${glassGradId})`} />
            <path d="M 142 45 L 186 52 L 186 66 L 148 64 Z" fill={secondaryColor} />
            <rect x="18" y="80" width="182" height="2.8" fill={accentColor} opacity="0.9" />
            <rect x="12" y="90" width="192" height="5" rx="2" fill={secondaryColor} />
          </>
        );
      case 'formula':
        return (
          <>
            <path d="M 8 92 L 38 87 L 38 95 L 8 95 Z" fill="#18181B" />
            <path
              d="M 20 86 L 76 73 L 102 63 L 116 47 L 134 47 L 178 72 L 194 78 L 190 92 L 32 92 Z"
              fill={`url(#${bodyGradId})`}
            />
            <circle cx="114" cy="59" r="5.5" fill={accentColor} />
            <path d="M 98 66 Q 114 50 132 64" fill="none" stroke="#09090B" strokeWidth="3" />
            <path d="M 78 80 L 166 76 L 164 82 L 76 85 Z" fill={accentColor} opacity="0.9" />
          </>
        );
    }
  };

  const renderSpoiler = () => {
    if (spoilerSize === 'none') return null;
    if (spoilerSize === 'lip') {
      return <path d="M 184 68 L 198 63 L 200 69 L 186 72 Z" fill={secondaryColor} />;
    }
    if (spoilerSize === 'wing') {
      return (
        <>
          <rect x="184" y="54" width="3.5" height="16" fill="#09090B" />
          <path d="M 174 52 L 202 48 L 202 55 L 174 57 Z" fill={secondaryColor} />
        </>
      );
    }
    return (
      <>
        <rect x="186" y="46" width="3.5" height="24" fill="#09090B" />
        <path d="M 176 42 L 208 38 L 208 48 L 176 50 Z" fill="#18181B" />
        <rect x="202" y="37" width="6" height="13" rx="1" fill={accentColor} />
      </>
    );
  };

  return (
    <svg
      viewBox="0 0 220 124"
      className={`w-full h-auto ${className}`}
      role="img"
      aria-label={`${car.name} side profile`}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.92" />
          <stop offset="16%" stopColor={accentColor} />
          <stop offset="36%" stopColor={primaryColor} />
          <stop offset="82%" stopColor={primaryColor} />
          <stop offset="100%" stopColor={secondaryColor} />
        </linearGradient>
        <linearGradient id={glassGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="40%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <radialGradient id={floorGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.88)" />
          <stop offset="68%" stopColor="rgba(0,0,0,0.45)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <linearGradient id={discGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      {showFloorReflection && (
        <ellipse cx="110" cy="113" rx="88" ry="6" fill={`url(#${sheenGradId})`} />
      )}
      <ellipse cx="110" cy="107" rx="96" ry="8" fill={`url(#${floorGradId})`} />

      {renderSpoiler()}
      {renderBodyPath()}

      <line x1="72" y1="67" x2="174" y2="67" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      {bodyShape !== 'formula' && (
        <>
          <line x1="128" y1="68" x2="124" y2="89" stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
          <rect x="78" y="64" width="8" height="4.5" rx="2" fill={secondaryColor} />
          <rect x="112" y="72" width="7" height="2" rx="1" fill="rgba(255,255,255,0.45)" />
          {/* Front carbon splitter & rear diffuser */}
          <rect x="16" y="93" width="16" height="2.2" rx="1" fill="#09090B" />
          <rect x="184" y="92" width="15" height="2.5" rx="1" fill="#09090B" />
        </>
      )}

      <path d="M 18 78 L 28 77 L 26 82 L 18 82 Z" fill="#FEF9C3" />
      <rect x="193" y="74" width="6" height="5.5" rx="1" fill="#DC2626" />

      {[
        { cx: 56, cy: 96 },
        { cx: 164, cy: 96 },
      ].map((w, i) => (
        <g key={i}>
          <circle cx={w.cx} cy={w.cy} r="17.5" fill="#05070B" />
          <circle cx={w.cx} cy={w.cy} r="15.5" fill="#09090B" />
          <circle cx={w.cx} cy={w.cy} r="11.5" fill={`url(#${discGradId})`} opacity="0.45" />
          <circle cx={w.cx} cy={w.cy} r="10.2" fill="#1E293B" />
          <path
            d={`M ${w.cx - 8} ${w.cy - 3} A 8.5 8.5 0 0 1 ${w.cx - 1} ${w.cy - 8}`}
            stroke="#EF4444"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <line x1={w.cx - 9.5} y1={w.cy} x2={w.cx + 9.5} y2={w.cy} stroke="#E2E8F0" strokeWidth="1.4" />
          <line x1={w.cx} y1={w.cy - 9.5} x2={w.cx} y2={w.cy + 9.5} stroke="#E2E8F0" strokeWidth="1.4" />
          <line x1={w.cx - 6.8} y1={w.cy - 6.8} x2={w.cx + 6.8} y2={w.cy + 6.8} stroke="#CBD5E1" strokeWidth="1.3" />
          <line x1={w.cx - 6.8} y1={w.cy + 6.8} x2={w.cx + 6.8} y2={w.cy - 6.8} stroke="#CBD5E1" strokeWidth="1.3" />
          <circle cx={w.cx} cy={w.cy} r="3.5" fill="#09090B" />
          <circle cx={w.cx} cy={w.cy} r="2" fill={accentColor} />
        </g>
      ))}
    </svg>
  );
};
