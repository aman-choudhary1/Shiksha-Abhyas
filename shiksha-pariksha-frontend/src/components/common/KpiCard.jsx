import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Sparkline } from '../ui/Charts';

/**
 * Compact KPI tile.
 *  ┌──────────────────────────┐
 *  │ Label              [ic]  │
 *  │ 1,234                    │
 *  │ sub-text                 │
 *  └──────────────────────────┘
 * Props are unchanged from the previous card so all pages keep working.
 */
export default function KpiCard({
  icon: Icon,
  label,
  value,
  suffix = '',
  sub,
  badge,
  accent = '#5F63EA',
  index = 0,
  onClick,
  loading = false,
  progress,
  spark,
}) {
  const numericTarget = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const [animatedNum, setAnimatedNum] = useState(0);

  useEffect(() => {
    if (loading || numericTarget === null || prefersReduced || numericTarget === 0) return undefined;
    let frameId;
    const duration = 900;
    const startTime = performance.now();
    const isFloat = !Number.isInteger(numericTarget);
    const step = (now) => {
      const t = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = numericTarget * eased;
      setAnimatedNum(isFloat ? Number(current.toFixed(1)) : Math.round(current));
      if (t < 1) frameId = requestAnimationFrame(step);
    };
    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [numericTarget, loading, prefersReduced]);

  const displayNum = prefersReduced || numericTarget === 0 ? numericTarget : animatedNum;
  const formattedValue =
    numericTarget !== null
      ? `${displayNum.toLocaleString('en-IN')}${suffix}`
      : `${value ?? '—'}${value !== null && value !== undefined && value !== '—' ? suffix : ''}`;

  const clampedProgress =
    typeof progress === 'number'
      ? Math.max(0, Math.min(100, progress))
      : suffix === '%' && numericTarget !== null
        ? Math.max(0, Math.min(100, numericTarget))
        : null;

  const Tag = onClick ? 'button' : 'div';
  const cardRef = useRef(null);

  // Spotlight + gentle 3D tilt that follow the pointer (CSS variables only, no re-render)
  const onMove = (e) => {
    const el = cardRef.current;
    if (!el || prefersReduced || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--tilt-x', `${((x - 0.5) * 7).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${((0.5 - y) * 7).toFixed(2)}deg`);
  };
  const onLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
  };
  const showWave = !spark && clampedProgress === null;

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      ref={cardRef}
      className={`kpi ${onClick ? 'is-clickable' : ''}`}
      style={{ '--kpi-accent': accent, animationDelay: `${index * 80}ms` }}
      onClick={onClick}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <span className="kpi-border" aria-hidden="true" />
      <span className="kpi-spot" aria-hidden="true" />
      {showWave && (
        <svg className="kpi-wave" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
          <path className="kpi-wave-a" d="M0 22 C50 8 100 36 150 22 S250 8 300 22 S350 36 400 22 V40 H0 Z" />
          <path className="kpi-wave-b" d="M0 28 C50 16 100 40 150 28 S250 16 300 28 S350 40 400 28 V40 H0 Z" />
        </svg>
      )}
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <span className="kpi-icon" aria-hidden="true">
            <Icon size={16} strokeWidth={2.2} />
          </span>
        )}
      </div>

      {loading ? (
        <div className="skeleton kpi-skel" />
      ) : (
        <div className="kpi-value">{formattedValue}</div>
      )}

      {(sub || badge || onClick) && (
        <div className="kpi-foot">
          <span className="kpi-sub truncate">{sub || badge}</span>
          {onClick && <ArrowUpRight size={14} className="kpi-arrow" aria-hidden="true" />}
        </div>
      )}

      {!loading && spark && <Sparkline values={spark} />}

      {clampedProgress !== null && (
        <div className="kpi-progress" aria-hidden="true">
          <div className="kpi-progress-fill" style={{ width: `${loading ? 0 : clampedProgress}%` }} />
        </div>
      )}
    </Tag>
  );
}
