import {useMemo} from 'react';
import type {SeasonId} from '../types/store';

interface SeasonalBackdropProps {
  season: SeasonId;
}

type GlyphKind =
  | 'heart'
  | 'petal'
  | 'egg'
  | 'star'
  | 'spark'
  | 'diamond'
  | 'crown'
  | 'snowflake'
  | 'leaf'
  | 'moon'
  | 'bat';

interface ParticleSpec {
  id: string;
  left: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  opacity: number;
  color: string;
  kind: GlyphKind;
  animationName: 'seasonal-float-down' | 'seasonal-gentle-drift' | 'seasonal-ember-rise';
}

interface BurstSpec {
  id: string;
  left: number;
  top: number;
  size: number;
  color: string;
  duration: number;
  delay: number;
}

const SEASON_TINT: Record<SeasonId, string> = {
  'new-year': 'radial-gradient(circle at 18% 12%, rgba(250,204,21,0.14), transparent 42%), radial-gradient(circle at 82% 20%, rgba(204,255,0,0.10), transparent 40%)',
  valentines: 'radial-gradient(circle at 20% 10%, rgba(244,63,94,0.16), transparent 42%), radial-gradient(circle at 82% 22%, rgba(251,113,133,0.12), transparent 38%)',
  'winter-luxe': 'radial-gradient(circle at 22% 10%, rgba(56,189,248,0.12), transparent 42%), radial-gradient(circle at 80% 24%, rgba(226,232,240,0.10), transparent 40%)',
  'mothers-day': 'radial-gradient(circle at 22% 12%, rgba(244,114,182,0.15), transparent 42%), radial-gradient(circle at 78% 18%, rgba(192,132,252,0.13), transparent 40%)',
  easter: 'radial-gradient(circle at 20% 12%, rgba(52,211,153,0.13), transparent 40%), radial-gradient(circle at 80% 20%, rgba(253,224,71,0.11), transparent 38%), radial-gradient(circle at 50% 60%, rgba(196,181,253,0.09), transparent 42%)',
  'spring-bloom': 'radial-gradient(circle at 20% 12%, rgba(163,230,53,0.12), transparent 42%), radial-gradient(circle at 80% 18%, rgba(249,168,212,0.11), transparent 40%)',
  'fathers-day': 'radial-gradient(circle at 18% 10%, rgba(245,158,11,0.14), transparent 42%), radial-gradient(circle at 82% 18%, rgba(148,163,184,0.12), transparent 40%)',
  'summer-vibes': 'radial-gradient(circle at 20% 8%, rgba(250,204,21,0.15), transparent 42%), radial-gradient(circle at 80% 20%, rgba(251,146,60,0.12), transparent 40%)',
  'autumn-gold': 'radial-gradient(circle at 20% 10%, rgba(234,88,12,0.14), transparent 42%), radial-gradient(circle at 82% 18%, rgba(217,119,6,0.12), transparent 40%)',
  halloween: 'radial-gradient(circle at 20% 12%, rgba(168,85,247,0.16), transparent 42%), radial-gradient(circle at 82% 20%, rgba(249,115,22,0.13), transparent 40%)',
  fireworks: 'radial-gradient(circle at 20% 15%, rgba(251,146,60,0.15), transparent 38%), radial-gradient(circle at 75% 16%, rgba(56,189,248,0.13), transparent 38%), radial-gradient(circle at 50% 30%, rgba(232,121,249,0.09), transparent 42%)',
  christmas: 'radial-gradient(circle at 20% 12%, rgba(220,38,38,0.15), transparent 42%), radial-gradient(circle at 80% 18%, rgba(22,163,74,0.13), transparent 40%), radial-gradient(circle at 50% 8%, rgba(250,204,21,0.10), transparent 44%)',
  'all-seasons': 'radial-gradient(circle at 22% 10%, rgba(245,158,11,0.11), transparent 40%), radial-gradient(circle at 80% 20%, rgba(244,63,94,0.08), transparent 38%), radial-gradient(circle at 50% 55%, rgba(204,255,0,0.06), transparent 45%)',
};

function ParticleGlyph({kind, color, size}: {kind: GlyphKind; color: string; size: number}) {
  switch (kind) {
    case 'heart':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 21s-7.2-4.6-9.5-8.9C.7 8.6 2.5 4.8 6.5 4.3c2.2-.3 4.2.9 5.5 2.7 1.3-1.8 3.3-3 5.5-2.7 4 .5 5.8 4.3 4 7.8C19.2 16.4 12 21 12 21Z"
            fill="currentColor"
            fillOpacity="0.68"
          />
        </svg>
      );
    case 'petal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 2c4.5 3.6 7 8.2 7 12.2 0 4-3.1 7.3-7 7.8-3.9-.5-7-3.8-7-7.8C5 10.2 7.5 5.6 12 2Z"
            fill="currentColor"
            fillOpacity="0.6"
          />
          <path d="M12 6v14" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1" />
        </svg>
      );
    case 'leaf':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 2c1.2 3 3.2 4.2 5.2 3.2-.6 2.4.6 4.2 3.8 4.8-2.4 1.6-3.2 3.4-2.2 5.8-2.5-.6-4.5.2-5.8 2.4V22h-2v-3.8C9.7 16 7.7 15.2 5.2 15.8c1-2.4.2-4.2-2.2-5.8 3.2-.6 4.4-2.4 3.8-4.8C8.8 6.2 10.8 5 12 2Z"
            fill="currentColor"
            fillOpacity="0.62"
          />
        </svg>
      );
    case 'moon':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M19.5 14.5A8.5 8.5 0 0 1 9.5 4.5a7 7 0 1 0 10 10Z"
            fill="currentColor"
            fillOpacity="0.58"
          />
        </svg>
      );
    case 'bat':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M2 12c2.5-3 5-3.5 7-1l1.5-3 1.5 2 1.5-2 1.5 3c2-2.5 4.5-2 7 1-2.4.3-4 1.5-5 3.5-1.5-1.2-2.6-1-3.5.3-.5-.8-1-1-1.5-1s-1 .2-1.5 1c-.9-1.3-2-1.5-3.5-.3C6 13.5 4.4 12.3 2 12Z"
            fill="currentColor"
            fillOpacity="0.65"
          />
        </svg>
      );
    case 'egg':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 2.5c-4.2 0-7.5 6.4-7.5 11.4C4.5 18.4 7.8 21.5 12 21.5s7.5-3.1 7.5-7.6c0-5-3.3-11.4-7.5-11.4Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M5.4 12.5 8 10.5l2.5 2 2.5-2 2.5 2 2.1-1.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.7" />
        </svg>
      );
    case 'crown':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M3 18h18l-1.5-9-4.2 4-3.3-7-3.3 7-4.2-4L3 18Z"
            fill="currentColor"
            fillOpacity="0.34"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'star':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 2l2.6 6.7L21.5 9l-5.3 4.4 1.7 6.8L12 16.5 6.1 20.2l1.7-6.8L2.5 9l6.9-.3L12 2Z"
            fill="currentColor"
            fillOpacity="0.56"
          />
        </svg>
      );
    case 'snowflake':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none">
            <line x1="12" y1="2" x2="12" y2="22" />
            <line x1="3.3" y1="7" x2="20.7" y2="17" />
            <line x1="20.7" y1="7" x2="3.3" y2="17" />
            <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
          </g>
        </svg>
      );
    case 'spark':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{color}}>
          <circle cx="8" cy="8" r="3" fill="currentColor" />
          <circle cx="8" cy="8" r="6.5" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{color}}>
          <path
            d="M12 2 20 12 12 22 4 12 12 2Z"
            fill="currentColor"
            fillOpacity="0.35"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      );
  }
}

function FireworkBurst({burst}: {burst: BurstSpec}) {
  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <div
      className="seasonal-burst"
      style={{
        left: `${burst.left}%`,
        top: `${burst.top}%`,
        width: `${burst.size}px`,
        height: `${burst.size}px`,
        animationDuration: `${burst.duration}s`,
        animationDelay: `${burst.delay}s`,
      }}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible" aria-hidden="true">
        {rays.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 60 60)`}>
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="14"
              stroke={burst.color}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="6 6 22 8"
              opacity="0.92"
            />
            <circle cx="60" cy="10" r="2.6" fill={burst.color} />
          </g>
        ))}
        <circle cx="60" cy="60" r="4" fill="#ffffff" opacity="0.92" />
      </svg>
    </div>
  );
}

export function SeasonalBackdrop({season}: SeasonalBackdropProps) {
  const {particles, bursts} = useMemo(() => {
    const specs: ParticleSpec[] = [];
    const fwBursts: BurstSpec[] = [];

    if (season === 'new-year') {
      const palette = ['#FACC15', '#CCFF00', '#F4F4F5', '#38BDF8', '#F59E0B'];
      for (let i = 0; i < 28; i++) {
        specs.push({
          id: `ny-${i}`,
          left: ((i * 15 + (i % 4) * 6) % 94) + 2,
          size: 11 + (i % 4) * 4,
          duration: 11 + (i % 5) * 2.1,
          delay: -((i * 1.4) % 14),
          sway: (i % 2 === 0 ? 1 : -1) * (2.2 + (i % 3) * 0.9),
          opacity: 0.42 + (i % 4) * 0.11,
          color: palette[i % palette.length],
          kind: i % 3 === 0 ? 'star' : i % 2 === 0 ? 'spark' : 'diamond',
          animationName: i % 2 === 0 ? 'seasonal-ember-rise' : 'seasonal-gentle-drift',
        });
      }
      [
        {left: 14, top: 18, size: 110, color: '#FACC15', duration: 5.0, delay: 0.4},
        {left: 80, top: 16, size: 125, color: '#CCFF00', duration: 5.5, delay: 2.1},
      ].forEach((b, idx) => fwBursts.push({id: `ny-burst-${idx}`, ...b}));
    } else if (season === 'valentines') {
      const palette = ['#F43F5E', '#FB7185', '#FDA4AF', '#F59E0B', '#E11D48'];
      for (let i = 0; i < 26; i++) {
        specs.push({
          id: `val-${i}`,
          left: ((i * 19 + (i % 4) * 5) % 94) + 2,
          size: 14 + (i % 5) * 4,
          duration: 13 + (i % 6) * 2.3,
          delay: -((i * 1.9) % 16),
          sway: (i % 2 === 0 ? 1 : -1) * (2.2 + (i % 3) * 1.1),
          opacity: 0.36 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 3 === 0 ? 'petal' : 'heart',
          animationName: i % 3 === 0 ? 'seasonal-float-down' : 'seasonal-gentle-drift',
        });
      }
    } else if (season === 'winter-luxe') {
      const palette = ['#E2E8F0', '#BAE6FD', '#7DD3FC', '#FDE68A', '#CBD5E1'];
      for (let i = 0; i < 24; i++) {
        specs.push({
          id: `wl-${i}`,
          left: ((i * 17 + (i % 5) * 4) % 94) + 2,
          size: 13 + (i % 4) * 4,
          duration: 15 + (i % 5) * 2.6,
          delay: -((i * 2.0) % 18),
          sway: (i % 2 === 0 ? 1 : -1) * (2.0 + (i % 3) * 0.9),
          opacity: 0.35 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 2 === 0 ? 'snowflake' : 'diamond',
          animationName: i % 2 === 0 ? 'seasonal-float-down' : 'seasonal-gentle-drift',
        });
      }
    } else if (season === 'mothers-day') {
      const palette = ['#F472B6', '#FBCFE8', '#C084FC', '#E879F9', '#FBBF24'];
      for (let i = 0; i < 26; i++) {
        specs.push({
          id: `mom-${i}`,
          left: ((i * 17 + (i % 3) * 7) % 94) + 2,
          size: 14 + (i % 4) * 5,
          duration: 14 + (i % 5) * 2.5,
          delay: -((i * 2.0) % 18),
          sway: (i % 2 === 0 ? 1 : -1) * (2.8 + (i % 4) * 0.9),
          opacity: 0.36 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 4 === 0 ? 'heart' : 'petal',
          animationName: 'seasonal-float-down',
        });
      }
    } else if (season === 'easter') {
      const palette = ['#6EE7B7', '#FDE047', '#C4B5FD', '#F9A8D4', '#7DD3FC'];
      for (let i = 0; i < 24; i++) {
        specs.push({
          id: `eas-${i}`,
          left: ((i * 21 + (i % 5) * 4) % 94) + 2,
          size: i % 2 === 0 ? 18 + (i % 3) * 5 : 13 + (i % 3) * 3,
          duration: 15 + (i % 5) * 2.5,
          delay: -((i * 2.1) % 18),
          sway: (i % 2 === 0 ? 1 : -1) * (2.4 + (i % 3) * 1.1),
          opacity: 0.38 + (i % 3) * 0.12,
          color: palette[i % palette.length],
          kind: i % 2 === 0 ? 'egg' : 'petal',
          animationName: i % 2 === 0 ? 'seasonal-gentle-drift' : 'seasonal-float-down',
        });
      }
    } else if (season === 'spring-bloom') {
      const palette = ['#A3E635', '#6EE7B7', '#F9A8D4', '#FDE047', '#FBCFE8'];
      for (let i = 0; i < 24; i++) {
        specs.push({
          id: `spr-${i}`,
          left: ((i * 19 + (i % 4) * 6) % 94) + 2,
          size: 14 + (i % 4) * 4,
          duration: 14 + (i % 5) * 2.6,
          delay: -((i * 1.9) % 17),
          sway: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 4) * 0.9),
          opacity: 0.36 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 3 === 0 ? 'leaf' : 'petal',
          animationName: 'seasonal-float-down',
        });
      }
    } else if (season === 'fathers-day') {
      const palette = ['#F59E0B', '#D97706', '#CBD5E1', '#94A3B8', '#FDE68A'];
      for (let i = 0; i < 22; i++) {
        specs.push({
          id: `dad-${i}`,
          left: ((i * 19 + (i % 4) * 6) % 94) + 2,
          size: 14 + (i % 4) * 4,
          duration: 16 + (i % 5) * 2.6,
          delay: -((i * 2.2) % 18),
          sway: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.8),
          opacity: 0.32 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 3 === 0 ? 'crown' : i % 2 === 0 ? 'star' : 'diamond',
          animationName: 'seasonal-gentle-drift',
        });
      }
    } else if (season === 'summer-vibes') {
      const palette = ['#FACC15', '#FBBF24', '#FB923C', '#38BDF8', '#FEF08A'];
      for (let i = 0; i < 26; i++) {
        specs.push({
          id: `sum-${i}`,
          left: ((i * 17 + (i % 4) * 5) % 94) + 2,
          size: 10 + (i % 4) * 4,
          duration: 11 + (i % 5) * 2.2,
          delay: -((i * 1.6) % 15),
          sway: (i % 2 === 0 ? 1 : -1) * (2.2 + (i % 3) * 0.9),
          opacity: 0.4 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 3 === 0 ? 'star' : i % 2 === 0 ? 'spark' : 'diamond',
          animationName: i % 2 === 0 ? 'seasonal-ember-rise' : 'seasonal-gentle-drift',
        });
      }
    } else if (season === 'autumn-gold') {
      const palette = ['#EA580C', '#D97706', '#F59E0B', '#DC2626', '#FBBF24'];
      for (let i = 0; i < 24; i++) {
        specs.push({
          id: `aut-${i}`,
          left: ((i * 19 + (i % 5) * 4) % 94) + 2,
          size: 16 + (i % 4) * 5,
          duration: 14 + (i % 5) * 2.5,
          delay: -((i * 1.8) % 16),
          sway: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 1.1),
          opacity: 0.42 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: 'leaf',
          animationName: 'seasonal-float-down',
        });
      }
    } else if (season === 'halloween') {
      const palette = ['#A855F7', '#F97316', '#C084FC', '#FB923C', '#E879F9'];
      for (let i = 0; i < 24; i++) {
        specs.push({
          id: `hal-${i}`,
          left: ((i * 17 + (i % 4) * 6) % 94) + 2,
          size: i % 3 === 0 ? 20 + (i % 3) * 4 : 13 + (i % 3) * 4,
          duration: 12 + (i % 5) * 2.4,
          delay: -((i * 1.8) % 15),
          sway: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 1.1),
          opacity: 0.4 + (i % 4) * 0.1,
          color: palette[i % palette.length],
          kind: i % 4 === 0 ? 'moon' : i % 3 === 0 ? 'bat' : 'spark',
          animationName: i % 3 === 2 ? 'seasonal-ember-rise' : 'seasonal-gentle-drift',
        });
      }
    } else if (season === 'fireworks') {
      const palette = ['#F59E0B', '#FB7185', '#38BDF8', '#E879F9', '#CCFF00', '#FB923C'];
      for (let i = 0; i < 30; i++) {
        specs.push({
          id: `fw-ember-${i}`,
          left: ((i * 13 + (i % 5) * 7) % 94) + 2,
          size: 8 + (i % 4) * 3,
          duration: 8 + (i % 5) * 1.9,
          delay: -((i * 1.3) % 12),
          sway: (i % 2 === 0 ? 1 : -1) * (1.5 + (i % 4) * 0.9),
          opacity: 0.52 + (i % 4) * 0.12,
          color: palette[i % palette.length],
          kind: 'spark',
          animationName: 'seasonal-ember-rise',
        });
      }
      [
        {left: 10, top: 14, size: 125, color: '#F59E0B', duration: 4.8, delay: 0.2},
        {left: 78, top: 18, size: 145, color: '#38BDF8', duration: 5.4, delay: 1.5},
        {left: 44, top: 10, size: 110, color: '#FB7185', duration: 4.2, delay: 2.6},
        {left: 86, top: 48, size: 120, color: '#CCFF00', duration: 5.1, delay: 0.9},
        {left: 8, top: 56, size: 135, color: '#E879F9', duration: 5.6, delay: 3.1},
        {left: 62, top: 34, size: 100, color: '#FB923C', duration: 4.5, delay: 2.0},
      ].forEach((b, idx) => fwBursts.push({id: `burst-${idx}`, ...b}));
    } else if (season === 'christmas') {
      const palette = ['#F4F4F5', '#BAE6FD', '#FDE047', '#FB7185', '#86EFAC'];
      for (let i = 0; i < 30; i++) {
        specs.push({
          id: `xmas-${i}`,
          left: ((i * 15 + (i % 4) * 6) % 94) + 2,
          size: i % 3 === 0 ? 18 + (i % 3) * 4 : 13 + (i % 4) * 3,
          duration: 12 + (i % 6) * 2.4,
          delay: -((i * 1.8) % 16),
          sway: (i % 2 === 0 ? 1 : -1) * (2.4 + (i % 3) * 1.0),
          opacity: i % 3 === 0 ? 0.64 : 0.44 + (i % 3) * 0.1,
          color: palette[i % palette.length],
          kind: i % 4 === 0 ? 'star' : 'snowflake',
          animationName: i % 4 === 0 ? 'seasonal-gentle-drift' : 'seasonal-float-down',
        });
      }
    } else {
      const palette = ['#F59E0B', '#E4E4E7', '#FB7185', '#6EE7B7', '#CCFF00'];
      for (let i = 0; i < 22; i++) {
        const kinds: GlyphKind[] = ['diamond', 'star', 'heart', 'petal', 'crown'];
        specs.push({
          id: `all-${i}`,
          left: ((i * 19 + (i % 3) * 8) % 94) + 2,
          size: 13 + (i % 4) * 4,
          duration: 16 + (i % 5) * 2.5,
          delay: -((i * 2.0) % 18),
          sway: (i % 2 === 0 ? 1 : -1) * (2 + (i % 3) * 1.0),
          opacity: 0.3 + (i % 4) * 0.09,
          color: palette[i % palette.length],
          kind: kinds[i % kinds.length],
          animationName: 'seasonal-gentle-drift',
        });
      }
    }

    return {particles: specs, bursts: fwBursts};
  }, [season]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[3] overflow-hidden select-none"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{background: SEASON_TINT[season]}}
      />

      {bursts.map((burst) => (
        <FireworkBurst key={burst.id} burst={burst} />
      ))}

      {particles.map((p) => (
        <span
          key={p.id}
          className="seasonal-particle"
          style={{
            left: `${p.left}%`,
            animationName: p.animationName,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
            ['--s-sway' as string]: `${p.sway}vw`,
            ['--s-opacity' as string]: String(p.opacity),
          }}
        >
          <ParticleGlyph kind={p.kind} color={p.color} size={p.size} />
        </span>
      ))}
    </div>
  );
}
