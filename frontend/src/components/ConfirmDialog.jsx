import React, { useEffect, useRef } from "react";

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = true, onConfirm, onCancel }) {
  const okRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    if (okRef.current) okRef.current.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (prev && typeof prev.focus === "function") prev.focus();
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop is-open"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="modal-dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="react-confirm-title" aria-describedby="react-confirm-msg">
        <div className="confirm-dialog-body">
          <h2 className="confirm-dialog-title" id="react-confirm-title">{title}</h2>
          <p className="confirm-dialog-message" id="react-confirm-msg">{message}</p>
        </div>
        <div className="confirm-dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
          <button ref={okRef} type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
