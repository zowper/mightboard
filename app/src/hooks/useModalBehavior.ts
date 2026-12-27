import { useEffect, useRef, type RefObject } from 'react';

export interface UseModalBehaviorOptions {
  open: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnEscape?: boolean;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

let lockCount = 0;
let savedOverflow = '';
const modalStack: symbol[] = [];

function isElementVisible(el: HTMLElement): boolean {
  if (el.closest('[hidden], [aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  return el.getClientRects().length > 0;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => !el.hasAttribute('disabled') && isElementVisible(el));
}

function isTopmost(id: symbol): boolean {
  return modalStack.length > 0 && modalStack[modalStack.length - 1] === id;
}

export function useModalBehavior({
  open,
  onClose,
  containerRef,
  initialFocusRef,
  closeOnEscape = true,
}: UseModalBehaviorOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeOnEscapeRef = useRef(closeOnEscape);
  closeOnEscapeRef.current = closeOnEscape;

  const containerRefLatest = useRef(containerRef);
  containerRefLatest.current = containerRef;

  const initialFocusRefLatest = useRef(initialFocusRef);
  initialFocusRefLatest.current = initialFocusRef;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const modalId = Symbol('modal');
    modalStack.push(modalId);

    if (lockCount === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    lockCount += 1;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    let addedFallbackTabIndex = false;
    const rafId = window.requestAnimationFrame(() => {
      if (!isTopmost(modalId)) return;
      const container = containerRefLatest.current.current;
      if (!container) return;

      const requestedInitial = initialFocusRefLatest.current?.current ?? null;
      if (requestedInitial && isElementVisible(requestedInitial)) {
        requestedInitial.focus({ preventScroll: true });
        return;
      }

      // If focus is already inside the container (e.g. autoFocus on an input), keep it.
      if (
        document.activeElement instanceof HTMLElement &&
        container.contains(document.activeElement)
      ) {
        return;
      }

      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
        return;
      }

      if (!container.hasAttribute('tabindex')) {
        container.setAttribute('tabindex', '-1');
        addedFallbackTabIndex = true;
      }
      container.focus({ preventScroll: true });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopmost(modalId)) return;

      if (e.key === 'Escape') {
        if (!closeOnEscapeRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const container = containerRefLatest.current.current;
        if (!container) return;

        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          if (!container.hasAttribute('tabindex')) {
            container.setAttribute('tabindex', '-1');
            addedFallbackTabIndex = true;
          }
          container.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;

        if (!active || !container.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus({ preventScroll: true });
          return;
        }

        if (e.shiftKey) {
          if (active === first || active === container) {
            e.preventDefault();
            last.focus({ preventScroll: true });
          }
        } else if (active === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);

      const container = containerRefLatest.current.current;
      if (addedFallbackTabIndex && container) {
        container.removeAttribute('tabindex');
      }

      const idx = modalStack.indexOf(modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = savedOverflow;
      }

      if (previouslyFocused && previouslyFocused.isConnected) {
        try {
          previouslyFocused.focus({ preventScroll: true });
        } catch {
          // Ignore focus restoration errors on unmounted/inert nodes
        }
      }
    };
  }, [open]);
}
