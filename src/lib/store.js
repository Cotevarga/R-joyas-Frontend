export function readStoredValue(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch {
    return fallback;
  }
}

export function calculateCartTotal(cart) {
  return cart.reduce((total, item) => total + effectiveProductPrice(item) * Number(item.quantity || 0), 0);
}

export function effectiveProductPrice(item) {
  const price = Number(item.price || 0);
  const discount = Math.min(100, Math.max(0, Number(item.discountPercent || 0)));
  return Math.round(price * (100 - discount) / 100);
}

export function isValidChileanRut(value) {
  const rut = String(value || '').replace(/[.\s-]/g, '').toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(rut)) return false;

  const body = rut.slice(0, -1);
  let multiplier = 2;
  let sum = 0;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const remainder = 11 - (sum % 11);
  const expected = remainder === 11 ? '0' : remainder === 10 ? 'K' : String(remainder);
  return rut.slice(-1) === expected;
}

export function resolveProductImage(imageUrl, sku) {
  const candidates = [];
  if (typeof imageUrl === 'string' && imageUrl.trim()) candidates.push(imageUrl.trim());
  const safeSku = String(sku || '').trim();
  if (safeSku) {
    const encodedSku = encodeURIComponent(safeSku);
    for (const extension of ['jpg', 'jpeg', 'png', 'webp']) {
      candidates.push(`/uploads/fotos/${encodedSku}.${extension}`);
    }
  }
  candidates.push('/placeholder-jewel.svg');
  return [...new Set(candidates)];
}

export function productImageUrl(imageUrl, sku) {
  return resolveProductImage(imageUrl, sku)[0];
}

export function cartItemKey(item) {
  return JSON.stringify([item.id, item.selectedSize || '', item.engraving || '']);
}
