import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminSalesView } from './AdminPanel.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('admin point of sale', () => {
  it('submits a paid cash sale with the selected products and quantity', async () => {
    localStorage.setItem('rjoyas_token', 'admin-token');
    let saleCreated = false;
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url.endsWith('/admin/pos/sales') && options.method === 'POST') {
        saleCreated = true;
        return { ok: true, status: 200, json: async () => ({ saleCode: 'RJ-POS-1', status: 'pagada' }) };
      }
      if (url.endsWith('/admin/orders')) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith('/admin/credit-notes')) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith('/admin/products')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 1, sku: 'A001', title: 'Aros de plata', price: 15990, discountPercent: 0, stock: 3 }]
        };
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><AdminSalesView /></MemoryRouter>);
    fireEvent.change(await screen.findByLabelText('Producto'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar al detalle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar venta y descontar stock' }));

    await waitFor(() => expect(saleCreated).toBe(true));
    const posRequest = fetchMock.mock.calls.find(([url, options]) =>
      url.endsWith('/admin/pos/sales') && options.method === 'POST'
    );
    expect(JSON.parse(posRequest[1].body)).toMatchObject({
      buyerName: 'Cliente mostrador',
      paymentMethod: 'CASH',
      items: [{ productId: 1, quantity: 2 }]
    });
    expect((await screen.findByRole('status')).textContent).toContain('Venta POS RJ-POS-1 registrada y stock actualizado.');
  });
});
