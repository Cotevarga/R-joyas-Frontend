import { useEffect, useState } from 'react';

export default function ConfirmDeleteDialog({
  itemName,
  onCancel,
  onConfirm,
  open,
  title = 'Confirmar eliminación',
  warning = 'Esta acción es irreversible.',
  confirmText = 'Sí, eliminar'
}) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);

  if (!open) return null;

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onCancel();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <section className="card admin-product-modal confirm-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-title">
        <div className="card-header">
          <h2 className="h5 mb-0" id="confirm-delete-title">{title}</h2>
        </div>
        <div className="card-body">
          <p>{title.startsWith('Cancelar') ? '¿Cancelar' : '¿Eliminar'} <strong>{itemName}</strong>?</p>
          <p className="text-danger mb-0">{warning}</p>
        </div>
        <div className="card-footer d-flex justify-content-end gap-2">
          <button className="btn btn-outline-secondary" type="button" disabled={busy} onClick={onCancel}>Cancelar</button>
          <button className="btn btn-danger" type="button" disabled={busy} onClick={confirm}>{busy ? 'Procesando…' : confirmText}</button>
        </div>
      </section>
    </div>
  );
}
