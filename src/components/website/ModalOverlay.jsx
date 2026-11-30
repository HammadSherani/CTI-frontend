'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * The dimmed background of a popup. It is placed directly in <body>, so it always covers the whole
 * window, above the chat bar and the assistant button (but below toast messages), and the page behind
 * does not scroll. A plain colour is used: a full-screen blur is painted only partly by some browsers.
 */
export default function ModalOverlay({ children, onBackdropClick }) {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[5000] overflow-y-auto bg-black/60">
      <div
        className="min-h-full flex items-center justify-center p-4"
        onClick={(event) => event.target === event.currentTarget && onBackdropClick?.()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
