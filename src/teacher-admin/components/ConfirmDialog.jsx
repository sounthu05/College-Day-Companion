import { useEffect, useRef } from "react";

// Uses your existing .modal-backdrop / .modal / .modal-actions styles.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ta-confirm-title">
        <h2 id="ta-confirm-title">{title}</h2>
        <p>{message}</p>
        <div className="modal-actions">
          <button ref={cancelRef} type="button" className="edit-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="delete-btn" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
