import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminReports } from '../src/App.jsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('prepares filtered print totals and keeps inventory totals independent of dates', async () => {
  const data = {
    '/admin/orders': [
      { saleCode: 'P', status: 'pagada', createdAt: '2026-01-02', totalAmount: 1000 },
      { saleCode: 'R', status: 'DEVUELTA_NC', createdAt: '2026-01-02', totalAmount: 500 },
      { saleCode: 'C', status: 'CANCELADA', createdAt: '2026-01-02', totalAmount: 300 },
      { saleCode: 'O', status: 'pagada', createdAt: '2025-12-01', totalAmount: 8000 }
    ],
    '/admin/credit-notes': [{ code: 'NC', createdAt: '2026-01-02', amount: 250 }],
    '/admin/users': [
      { id: 1, createdAt: '2026-01-02' },
      { id: 2, createdAt: '2025-12-01' }
    ],
    '/admin/products': [
      { id: 1, stock: 3, costPrice: 200 },
      { id: 2, stock: 2, costPrice: null }
    ],
    '/admin/contact-messages': []
  };
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const path = String(url).replace(/^.*\/api\/v1/, '').split('?')[0];
    if (path === '/admin/reports/profitability') return { ok: true, json: async () => ({ products: [] }) };
    if (!(path in data)) throw new Error(`Unexpected request: ${url}`);
    return { ok: true, json: async () => data[path] };
  }));
  render(<MemoryRouter><AdminReports /></MemoryRouter>);
  await waitFor(() => expect(document.querySelector('[data-report="catalog"]').textContent).toContain('Total de productos: 2'));
  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-01-01' } });

  const sales = document.querySelector('[data-report="sales"] .report-print-totals');
  expect(sales.textContent).toContain('Total de ventas: 3');
  expect(sales.textContent).toContain('Ventas canceladas: 1');
  expect(sales.textContent).toMatch(/ventas pagadas:.*1[.,]500/);
  expect(document.querySelector('[data-report="users"] .report-print-totals').textContent).toContain('registrados: 1');
  const catalog = document.querySelector('[data-report="catalog"] .report-print-totals');
  expect(catalog.textContent).toContain('Total de unidades en stock: 5');
  expect(catalog.textContent).toContain('Productos sin costo registrado: 1');
  expect(catalog.textContent).toMatch(/costo:.*600/);
  expect(document.querySelector('[data-report="credit-notes"] .report-print-totals').textContent).toContain('250');
  expect(within(document.querySelector('[data-report="catalog"]')).getByRole('button', { name: 'Imprimir' })).toBeTruthy();
});
