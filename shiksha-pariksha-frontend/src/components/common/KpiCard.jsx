import React, { useEffect, useState } from 'react';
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
  accent = '#4F46E5',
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

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`kpi ${onClick ? 'is-clickable' : ''}`}
      style={{ '--kpi-accent': accent, animationDelay: `${index * 70}ms` }}
      onClick={onClick}
    >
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
