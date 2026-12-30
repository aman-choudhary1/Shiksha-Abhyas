import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import '../TakeTest.css';

/* Covers the whole window, so the portal menu cannot distract */
export default function Fullscreen({ children, scale = 1, className = '' }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);
  return createPortal(<div className={`exam-root ${className}`} style={{ '--q-scale': scale }}>{children}</div>, document.body);
}
