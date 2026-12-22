import { useEffect, useRef } from 'react';

declare global {
  interface Document {
    parentKeyboardCallback?: ((key: string) => void) | null;
  }
}

export interface UseKeyboardRelayOptions {
  readonly enabled: boolean;
  readonly onPrevVerse: () => void;
  readonly onNextVerse: () => void;
  readonly onEscape?: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export function useKeyboardRelay(options: UseKeyboardRelayOptions): void {
  const optionsRef = useRef<UseKeyboardRelayOptions>(options);
  optionsRef.current = options;

  useEffect(() => {
    const readyTimer = setTimeout(() => {
      try {
        window.parent.postMessage({ type: 'MINI_APP_READY' }, '*');
      } catch {
        // cross-origin iframe postMessage 실패 무시
      }
    }, 50);

    const dispatchKey = (key: string, fromEditable: boolean, hasModifier: boolean) => {
      if (key === 'Escape') {
        optionsRef.current.onEscape?.();
        return;
      }
      if (!optionsRef.current.enabled || fromEditable || hasModifier) return;

      if (key === 'ArrowUp' || key === 'ArrowLeft') {
        optionsRef.current.onPrevVerse();
      } else if (key === 'ArrowDown' || key === 'ArrowRight') {
        optionsRef.current.onNextVerse();
      }
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      const hasModifier = e.ctrlKey || e.metaKey || e.altKey;
      const fromEditable = isEditableElement(e.target);
      if (
        optionsRef.current.enabled &&
        !fromEditable &&
        !hasModifier &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      ) {
        e.preventDefault();
      }
      dispatchKey(e.key, fromEditable, hasModifier);
    };

    const parentCallback = (key: string) => {
      const activeEditable = isEditableElement(document.activeElement);
      dispatchKey(key, activeEditable, false);
    };
    document.parentKeyboardCallback = parentCallback;

    const handleMessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== 'object' || event.data === null) return;
      const payload = event.data as Record<string, unknown>;
      const msgType = payload.type;
      if (msgType !== 'PARENT_KEYBOARD_EVENT' && msgType !== 'KEYBOARD_INPUT') return;

      const rawKey = payload.key;
      if (typeof rawKey !== 'string') return;
      const hasModifier = Boolean(payload.ctrlKey || payload.metaKey || payload.altKey);
      const activeEditable = isEditableElement(document.activeElement);
      dispatchKey(rawKey, activeEditable, hasModifier);
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    window.addEventListener('message', handleMessage);

    return () => {
      clearTimeout(readyTimer);
      window.removeEventListener('keydown', handleWindowKeyDown);
      window.removeEventListener('message', handleMessage);
      if (document.parentKeyboardCallback === parentCallback) {
        document.parentKeyboardCallback = null;
      }
    };
  }, []);
}
