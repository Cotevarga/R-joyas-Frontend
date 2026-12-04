export function SalesPrintTotals({ sales, formatMoney }) {
  const paid = sales.filter((sale) => ['pagada', 'devuelta_nc'].includes(String(sale.status).toLowerCase()));
  const cancelled = sales.filter((sale) => String(sale.status).toLowerCase() === 'cancelada');
  const total = (items) => items.reduce((sum, item) => sum + Number(item.totalAmount || 0), 0);
  return <div className="report-print-totals">
    <strong>Resumen de ventas</strong>
    <div>Total de ventas: {sales.length}</div>
    <div>Ventas pagadas (incluye devueltas con nota de crédito): {paid.length}</div>
    <div>Monto bruto de ventas pagadas: {formatMoney(total(paid))}</div>
    <div>Ventas canceladas: {cancelled.length}</div>
    <div>Monto de ventas canceladas: {formatMoney(total(cancelled))}</div>
  </div>;
}

export function CreditNotesPrintTotals({ notes, formatMoney }) {
  return <div className="report-print-totals">
    <strong>Resumen de notas de crédito</strong>
    <div>Total de notas de crédito: {notes.length}</div>
    <div>Total reembolsado: {formatMoney(notes.reduce((sum, note) => sum + Number(note.amount || 0), 0))}</div>
  </div>;
}
