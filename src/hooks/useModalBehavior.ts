import { useEffect, useRef } from 'react';

interface ModalEntry {
  id: number;
  close: () => void;
}

let nextModalId = 1;
const modalStack: ModalEntry[] = [];
let previousBodyOverflow = '';

function handleGlobalKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && modalStack.length > 0) {
    e.preventDefault();
    const top = modalStack[modalStack.length - 1];
    top.close();
  }
}

export function useModalBehavior(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const entry: ModalEntry = {
      id: nextModalId++,
      close: () => onCloseRef.current(),
    };

    if (modalStack.length === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleGlobalKeyDown);
    }
    modalStack.push(entry);

    return () => {
      const idx = modalStack.findIndex((m) => m.id === entry.id);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      if (modalStack.length === 0) {
        window.removeEventListener('keydown', handleGlobalKeyDown);
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, [open]);
}
