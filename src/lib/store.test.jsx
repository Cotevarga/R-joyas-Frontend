// Runtime validation coverage for: RUT validation, cart totals, and catalog rendering.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { CartProvider, Catalog } from '../App.jsx';
import BrandLogo from '../BrandLogo.jsx';
import GoogleAuthOption from '../GoogleAuthOption.jsx';
import { calculateCartTotal, effectiveProductPrice, isValidChileanRut } from './store.js';
import { AboutPage, BlogPage } from '../Editorial.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('validación de RUT chileno', () => {
  it('acepta RUT válido con y sin formato y rechaza dígitos verificadores incorrectos', () => {
    expect(isValidChileanRut('12.345.678-5')).toBe(true);
    expect(isValidChileanRut('123456785')).toBe(true);
    expect(isValidChileanRut('12.345.678-6')).toBe(false);
    expect(isValidChileanRut('123-4')).toBe(false);
  });
});

describe('cálculo del carrito', () => {
  it('suma cantidades por precio y maneja un carrito vacío', () => {
    expect(calculateCartTotal([
      { price: 12500, quantity: 2 },
      { price: 9900, quantity: 1 }
    ])).toBe(34900);
    expect(calculateCartTotal([])).toBe(0);
  });

  it('aplica el porcentaje de descuento igual que el checkout', () => {
    expect(effectiveProductPrice({ price: 19990, discountPercent: 15 })).toBe(16992);
    expect(calculateCartTotal([{ price: 19990, discountPercent: 15, quantity: 2 }])).toBe(33984);
  });
});

describe('renderizado del catálogo', () => {
  it('filtra por nombre, categoría, descripción y SKU y conserva el parámetro q', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [{
        id: 1,
        sku: 'A001',
        slug: 'a001-argolla',
        title: 'Argolla clásica',
        category: 'Aros',
        description: 'Diseño floral para ocasiones especiales',
        price: 15990,
        stock: 5,
        imageUrl: '/uploads/fotos/A001.jpg'
      }]
    }));

    render(<MemoryRouter initialEntries={['/catalogo?q=floral']}><CartProvider><Catalog /></CartProvider></MemoryRouter>);
    expect(await screen.findByText('Argolla clásica')).toBeTruthy();
    const search = screen.getByRole('textbox', { name: 'Buscar joyas' });
    expect(search.value).toBe('floral');
    fireEvent.change(search, { target: { value: 'A001' } });
    await waitFor(() => expect(screen.getByText('Argolla clásica')).toBeTruthy());
    fireEvent.change(search, { target: { value: 'Aros' } });
    await waitFor(() => expect(screen.getByText('Argolla clásica')).toBeTruthy());
    fireEvent.change(search, { target: { value: 'especiales' } });
    await waitFor(() => expect(screen.getByText('Argolla clásica')).toBeTruthy());
    expect(screen.getByRole('img', { name: 'Argolla clásica' }).getAttribute('src')).toBe('/uploads/fotos/A001.jpg');
  });
});

describe('identidad y acceso Google', () => {
  it('renders the full brand layers and offers a configuration fallback without a client ID', () => {
    render(<BrowserRouter><><BrandLogo /><GoogleAuthOption onCredential={vi.fn()} /></></BrowserRouter>);
    expect(screen.getByText('Joyas de Plata')).toBeTruthy();
    expect(screen.getByText('R', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('o continúa con')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));
    expect(screen.getByRole('status').textContent).toContain('VITE_GOOGLE_CLIENT_ID');
  });

  describe('contenido editorial', () => {
    it('presenta la historia de la plata y permite filtrar guías del blog', () => {
      const about = render(<BrowserRouter><AboutPage /></BrowserRouter>);
      expect(screen.getByText('La calidad de la Plata 925')).toBeTruthy();
      expect(screen.getByText(/92,5% de plata pura/)).toBeTruthy();
      about.unmount();

      render(<BrowserRouter><BlogPage /></BrowserRouter>);
      expect(screen.getByRole('heading', { name: 'Cuidados diarios de tus joyas de Plata 925' })).toBeTruthy();
      fireEvent.change(screen.getByRole('textbox', { name: 'Buscar artículos' }), { target: { value: 'pasta de dientes' } });
      expect(screen.getByRole('heading', { name: 'Mitos vs. realidad sobre limpiar joyas' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Limpieza paso a paso en casa' })).toBeNull();
    });
  });
});
