import { describe, expect, it } from 'vitest';
import { calculateCartTotal, isValidChileanRut } from '../src/lib/store.js';
import { formatFechaChile } from '../src/lib/dates.js';

describe('Chilean store helpers', () => {
  it('validates Chilean RUTs including formatting and rejects invalid check digits', () => {
    expect(isValidChileanRut('12.345.678-5')).toBe(true);
    expect(isValidChileanRut('12.345.678-9')).toBe(false);
  });

  it('calculates cart totals after product discounts', () => {
    expect(calculateCartTotal([
      { price: 10000, discountPercent: 10, quantity: 2 },
      { price: 5000, discountPercent: 0, quantity: 1 }
    ])).toBe(23000);
  });

  it('formats Chile-local timestamps for receipts and reports', () => {
    expect(formatFechaChile('2026-12-04T08:01:00.754626')).toBe('04/12/2026 08:01 hrs');
    expect(formatFechaChile('invalid')).toBe('—');
  });
});
