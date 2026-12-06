"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function OpsDialog({ labelId, close, children }: { labelId: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={labelId} className="ops-dialog" onCancel={(event) => {
      event.preventDefault();
      close();
    }}>
      {children}
    </dialog>
  );
}
