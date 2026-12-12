import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminSalesView } from '../src/AdminPanel.jsx';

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

  it('keeps sales and credit-note reports in separate, independently printable tables', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('/admin/orders')) {
        return { ok: true, status: 200, json: async () => [{
          saleCode: 'RJ-SALES-1', buyerName: 'Cliente ventas', buyerEmail: 'ventas@example.cl',
          paymentMethod: 'FLOW', status: 'pagada', createdAt: '2026-12-04T10:00:00', totalAmount: 12000
        }] };
      }
      if (url.endsWith('/admin/credit-notes')) {
        return { ok: true, status: 200, json: async () => [{
          code: 'NC-1', saleCode: 'RJ-SALES-1', buyerName: 'Cliente ventas', reason: 'Devolución',
          createdAt: '2026-12-05T10:00:00', amount: 3000
        }] };
      }
      if (url.endsWith('/admin/products')) return { ok: true, status: 200, json: async () => [] };
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><AdminSalesView /></MemoryRouter>);
    const salesSection = await waitFor(() => {
      const section = document.querySelector('[data-sales-print="sales"]');
      expect(section?.textContent).toContain('RJ-SALES-1');
      return section;
    });
    const notesSection = document.querySelector('[data-sales-print="credit-notes"]');

    expect(salesSection.textContent).not.toContain('NC-1');
    expect(notesSection.textContent).toContain('NC-1');
    expect(notesSection.textContent).not.toContain('Cliente mostrador');
    expect(salesSection.querySelector('.report-print-totals').textContent).toContain('Total de ventas: 1');
    expect(notesSection.querySelector('.report-print-totals').textContent).toContain('Total de notas de crédito: 1');
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'CANCELADA' } });
    expect(salesSection.querySelector('.report-print-totals').textContent).toContain('Total de ventas: 0');
    expect(notesSection.querySelector('.report-print-totals').textContent).toContain('Total de notas de crédito: 1');
    expect(within(salesSection).getByRole('button', { name: 'Imprimir ventas' })).toBeTruthy();
    expect(within(notesSection).getByRole('button', { name: 'Imprimir notas' })).toBeTruthy();
  });
});

describe('admin WhatsApp contact', () => {
  it('uses the customer phone from the invoice rather than opening a share-only chat', async () => {
    localStorage.setItem('rjoyas_token', 'admin-token');
    let destination = '';
    const contactWindow = {
      opener: {},
      location: {},
      close: vi.fn()
    };
    Object.defineProperty(contactWindow.location, 'href', {
      set(value) { destination = value; }
    });
    vi.spyOn(window, 'open').mockReturnValue(contactWindow);
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('/admin/orders')) {
        return {
          ok: true, status: 200,
          json: async () => [{
            saleCode: 'RJ-1', buyerName: 'Catalina Varas', buyerEmail: 'cata@example.cl',
            buyerPhone: '', paymentMethod: 'WHATSAPP', status: 'pendiente_pago',
            createdAt: '2026-12-04T10:00:00', totalAmount: 9900
          }]
        };
      }
      if (url.endsWith('/admin/credit-notes') || url.endsWith('/admin/products')) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith('/admin/orders/RJ-1/invoice')) {
        return { ok: true, status: 200, json: async () => ({ buyerPhone: '+56 9 1234 5678' }) };
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><AdminSalesView /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Hablar por WhatsApp' }));

    await waitFor(() => expect(destination).toMatch(/^https:\/\/wa\.me\/56912345678\?text=/));
    expect(window.open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(contactWindow.close).not.toHaveBeenCalled();
  });
});
