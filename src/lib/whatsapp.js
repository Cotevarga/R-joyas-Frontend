export function normalizeWhatsAppPhone(value) {
  let digits = String(value || '').replace(/\D/g, '').replace(/^00/, '');
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.startsWith('56')) {
    const nationalNumber = digits.slice(2);
    return nationalNumber.length === 8 || nationalNumber.length === 9 ? `56${nationalNumber}` : '';
  }
  if (digits.length === 8 || digits.length === 9) return `56${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return '';
}

export function buildOrderWhatsAppUrl(order, phone = order?.buyerPhone) {
  const recipient = normalizeWhatsAppPhone(phone);
  if (!recipient) return null;

  const formattedTotal = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
  }).format(order.totalAmount || 0);
  const message = `Hola ${order.buyerName || 'cliente'}, te escribimos de R Joyas de Plata por tu pedido ${order.saleCode} por ${formattedTotal}. ¿En qué podemos ayudarte?`;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}
