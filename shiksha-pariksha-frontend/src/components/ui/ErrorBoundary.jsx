import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Hook point for an error tracker (Sentry etc.)
    console.error('UI error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="loader-block" style={{ minHeight: '70vh' }}>
        <div className="empty-state-icon" style={{ background: 'var(--clr-danger-soft)', color: 'var(--clr-danger)' }}>
          <AlertTriangle size={22} />
        </div>
        <h2 style={{ fontSize: '1.05rem' }}>Something went wrong</h2>
        <p className="text-sm text-dim" style={{ maxWidth: 360, textAlign: 'center' }}>
          This page hit an unexpected error. Reloading usually fixes it. If it keeps happening, please contact the administrator.
        </p>
        <button type="button" className="btn btn-primary mt-2" onClick={() => window.location.reload()}>
          <RotateCcw size={15} /> Reload page
        </button>
      </div>
    );
  }
}
