import React from 'react';
import './ui.css';

/* Page title row: title + optional subtitle on the left, actions on the right */
export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="page-head">
      <div className="page-head-copy">
        {eyebrow && <div className="page-head-eyebrow">{eyebrow}</div>}
        <h1 className="page-head-title">{title}</h1>
        {subtitle && <p className="page-head-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </div>
  );
}

/* Card with an optional header row */
export function Panel({ title, subtitle, icon: Icon, actions, children, bodyClassName = '', className = '', flush = false }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-header">
          <div style={{ minWidth: 0 }}>
            {title && (
              <h2 className="card-title">
                {Icon && <Icon size={16} className="card-title-icon" />}
                {title}
              </h2>
            )}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={`${flush ? '' : 'card-body'} ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, message, action, compact = false }) {
  return (
    <div className={`empty-state ${compact ? 'is-compact' : ''}`}>
      {Icon && (
        <div className="empty-state-icon">
          <Icon size={compact ? 20 : 24} />
        </div>
      )}
      <h3 className="empty-state-title">{title}</h3>
      {message && <p className="empty-state-msg">{message}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

/* Skeleton rows used while lists / tables load */
export function SkeletonList({ rows = 4, height = 44 }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height, opacity: 1 - i * 0.15 }} />
      ))}
    </div>
  );
}

export function Loader({ label = 'Loading…' }) {
  return (
    <div className="loader-block" role="status">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

/* Search input with icon + clear button */
export function SearchInput({ value, onChange, placeholder = 'Search…', width = 260 }) {
  return (
    <div className="search-box" style={{ maxWidth: width }}>
      <svg className="search-box-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        className="input-field"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
      />
      {value && (
        <button type="button" className="search-clear-btn" onClick={() => onChange('')} aria-label="Clear search">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

/* Thin horizontal progress bar */
export function ProgressBar({ value = 0, tone }) {
  const pct = Math.max(0, Math.min(100, value));
  const color = tone || (pct >= 70 ? 'var(--clr-success)' : pct >= 40 ? 'var(--clr-warning)' : 'var(--clr-danger)');
  return (
    <div className="progress-track" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
