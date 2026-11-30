import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import './ui.css';

/* ─────────────────────────────────────────────────────────────
   Toasts + Confirm dialog (replaces window.alert / window.confirm)
   Usage:
     const toast = useToast();   toast.success('Saved');  toast.error('Failed');
     const confirm = useConfirm();
     if (await confirm({ title, message, confirmLabel, danger: true })) { ... }
   ───────────────────────────────────────────────────────────── */

const FeedbackContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

let toastSeq = 0;

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback((type, message, opts = {}) => {
    const id = ++toastSeq;
    const duration = opts.duration ?? (type === 'error' ? 6000 : 3500);
    setToasts((list) => [...list.slice(-3), { id, type, message, title: opts.title }]);
    if (duration > 0) {
      timers.current.set(id, setTimeout(() => dismiss(id), duration));
    }
    return id;
  }, [dismiss]);

  const toast = useMemo(() => ({
    success: (m, o) => push('success', m, o),
    error: (m, o) => push('error', m, o),
    warning: (m, o) => push('warning', m, o),
    info: (m, o) => push('info', m, o),
    dismiss,
  }), [push, dismiss]);

  const confirm = useCallback((options) => new Promise((resolve) => {
    setDialog({ ...options, resolve });
  }), []);

  const contextValue = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  const closeDialog = (result) => {
    dialog?.resolve(result);
    setDialog(null);
  };

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}

      {/* Toast stack */}
      <div className="toast-region" role="region" aria-live="polite" aria-label="Notifications">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = ICONS[t.type] || Info;
            return (
              <motion.div
                key={t.id}
                layout
                className={`toast toast-${t.type}`}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                role={t.type === 'error' ? 'alert' : 'status'}
              >
                <Icon size={18} className="toast-icon" />
                <div className="toast-content">
                  {t.title && <div className="toast-title">{t.title}</div>}
                  <div className="toast-msg">{t.message}</div>
                </div>
                <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Confirm dialog */}
      <AnimatePresence>
        {dialog && (
          <ConfirmDialog
            {...dialog}
            onCancel={() => closeDialog(false)}
            onConfirm={() => closeDialog(true)}
          />
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  );
}

function ConfirmDialog({
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  requireText,
  onCancel,
  onConfirm,
}) {
  const confirmRef = useRef(null);
  const inputRef = useRef(null);
  const [typed, setTyped] = useState('');
  const locked = Boolean(requireText) && typed.trim() !== String(requireText).trim();

  useEffect(() => {
    (requireText ? inputRef : confirmRef).current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, requireText]);

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <motion.div
        className="modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className={`modal-icon ${danger ? 'is-danger' : ''}`}>
          {danger ? <AlertTriangle size={20} /> : <Info size={20} />}
        </div>
        <h3 id="confirm-title" className="modal-title">{title}</h3>
        {message && <p className="modal-msg">{message}</p>}
        {requireText && (
          <form
            className="modal-type-confirm"
            onSubmit={(e) => { e.preventDefault(); if (!locked) onConfirm(); }}
          >
            <label htmlFor="confirm-type-input" className="modal-type-label">
              Type <strong>{requireText}</strong> to confirm
            </label>
            <input
              id="confirm-type-input"
              ref={inputRef}
              className="input-field"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </form>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
          <button
            ref={confirmRef}
            type="button"
            className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={locked}
          >
            {confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function useToast() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useToast must be used within FeedbackProvider');
  return ctx.toast;
}

export function useConfirm() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useConfirm must be used within FeedbackProvider');
  return ctx.confirm;
}
