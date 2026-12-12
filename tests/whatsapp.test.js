import { describe, expect, it } from 'vitest';
import { buildOrderWhatsAppUrl, normalizeWhatsAppPhone } from '../src/lib/whatsapp.js';

describe('WhatsApp customer contact', () => {
  it.each([
    ['+56 9 1234 5678', '56912345678'],
    ['912345678', '56912345678'],
    ['02 2345 6789', '56223456789'],
    ['0056 9 1234 5678', '56912345678']
  ])('normalizes %s to a direct-chat recipient', (input, expected) => {
    expect(normalizeWhatsAppPhone(input)).toBe(expected);
  });

  it('does not build a share-only URL when no valid number is available', () => {
    expect(buildOrderWhatsAppUrl({ buyerName: 'Cliente', saleCode: 'RJ-1' })).toBeNull();
  });

  it('includes the recipient number and encoded order message', () => {
    const url = buildOrderWhatsAppUrl({
      buyerName: 'Catalina Varas',
      buyerPhone: '+56 9 1234 5678',
      saleCode: 'RJ-1',
      totalAmount: 9900
    });

    expect(url).toMatch(/^https:\/\/wa\.me\/56912345678\?text=/);
    expect(decodeURIComponent(url.split('?text=')[1])).toContain('Hola Catalina Varas');
    expect(decodeURIComponent(url.split('?text=')[1])).toContain('pedido RJ-1');
  });
});
