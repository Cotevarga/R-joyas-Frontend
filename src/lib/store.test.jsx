// Runtime validation coverage for: RUT validation, cart totals, and catalog rendering.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { CartPage, CartProvider, Catalog } from '../App.jsx';
import BrandLogo from '../BrandLogo.jsx';
import GoogleAuthOption from '../GoogleAuthOption.jsx';
import { calculateCartTotal, cartItemKey, effectiveProductPrice, isValidChileanRut, resolveProductImage } from './store.js';
import { AboutPage, BlogPage } from '../Editorial.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

  it('mantiene separadas las variantes del mismo producto', () => {
    expect(cartItemKey({ id: 1, selectedSize: 'M' })).not.toBe(cartItemKey({ id: 1, selectedSize: 'L' }));
  });
});

describe('resolución de imágenes de producto', () => {
  it('intenta extensiones locales conocidas antes del placeholder', () => {
    expect(resolveProductImage('', 'A001')).toEqual([
      '/uploads/fotos/A001.jpg',
      '/uploads/fotos/A001.jpeg',
      '/uploads/fotos/A001.png',
      '/uploads/fotos/A001.webp',
      '/placeholder-jewel.svg'
    ]);
  });

  it('conserva una URL externa sin anteponerle una ruta local', () => {
    expect(resolveProductImage('https://res.cloudinary.com/rjoyas/image/upload/a001.jpg', 'A001')[0])
      .toBe('https://res.cloudinary.com/rjoyas/image/upload/a001.jpg');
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
    const image = screen.getByRole('img', { name: 'Argolla clásica' });
    expect(image.getAttribute('src')).toBe('/uploads/fotos/A001.jpg');
    fireEvent.error(image);
    await waitFor(() => expect(image.getAttribute('src')).toBe('/uploads/fotos/A001.jpeg'));
  });
});

describe('carrito visible', () => {
  it('actualiza cantidad y subtotal y permite continuar a pagar', async () => {
    localStorage.setItem('rjoyas_cart', JSON.stringify([{
      id: 1, sku: 'A001', title: 'Argolla clásica', price: 1000, stock: 5, quantity: 1, imageUrl: ''
    }]));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ vatEnabled: false, vatRatePercent: 19, rates: [] })
    }));

    render(<MemoryRouter><CartProvider><CartPage /></CartProvider></MemoryRouter>);
    expect(await screen.findByText('SKU A001')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir a pagar' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar cantidad de Argolla clásica' }));
    expect(screen.getByText('$2.000')).toBeTruthy();
    expect(screen.getByText('2', { selector: '.cart-item__quantity span' })).toBeTruthy();
  });
});

describe('identidad y acceso Google', () => {
  it('renders the dark brand in the shared script style without a raster image', () => {
    const { container } = render(<BrowserRouter><BrandLogo variant="dark" /></BrowserRouter>);
    const logo = container.querySelector('.brand-logo--dark');

    expect(screen.getByText('R')).toBeTruthy();
    expect(screen.getByText('Joyas de Plata')).toBeTruthy();
    expect(screen.getByText('Plata 925 • Rodrigo González')).toBeTruthy();
    expect(logo.querySelector('img')).toBeNull();
  });

  it('renders the full brand layers and offers a configuration fallback without a client ID', () => {
    render(<BrowserRouter><><BrandLogo /><GoogleAuthOption onCredential={vi.fn()} /></></BrowserRouter>);
    expect(screen.getByText('Joyas de Plata')).toBeTruthy();
    expect(screen.getByText('R', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('o continúa con')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));
    expect(screen.getByRole('status').textContent).toContain('VITE_GOOGLE_CLIENT_ID');
  });

  describe('contenido editorial', () => {
    it('presenta contenido CMS y permite filtrar guías del blog', async () => {
      const aboutContent = {
        heroTitle: 'Historia de R Joyas',
        heroIntro: 'Piezas auténticas',
        historyTitle: 'Tradición chilena',
        historyParagraphOne: 'Oficio mapuche y colonial.',
        historyParagraphTwo: 'Plata Nacional Ley 925.',
        qualityTitle: 'La calidad de la Plata 925',
        qualityParagraphOne: '92,5% de plata pura.',
        qualityParagraphTwo: 'Cuidado adecuado.',
        passionTitle: 'El mejor regalo',
        passionParagraphOne: 'Rodrigo González selecciona las piezas.',
        passionParagraphTwo: 'Atención cercana.',
        quote: 'El mejor regalo'
      };
      const posts = [{
        id: 1,
        slug: 'cuidados-diarios-plata-925',
        category: 'Cuidado diario',
        title: 'Cuidados diarios de tus joyas de Plata 925',
        excerpt: 'Pequeños hábitos ayudan a proteger el brillo.',
        content: 'Guárdalas con cuidado.'
      }, {
        id: 2,
        slug: 'mitos-limpieza-plata',
        category: 'Mitos y realidad',
        title: 'Mitos vs. realidad sobre limpiar joyas',
        excerpt: 'Pasta de dientes y bicarbonato.',
        content: 'Mito: pasta de dientes'
      }];
      vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => aboutContent })
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => posts }));
      const about = render(<BrowserRouter><AboutPage /></BrowserRouter>);
      expect(await screen.findByText('La calidad de la Plata 925')).toBeTruthy();
      expect(screen.getByText(/92,5% de plata pura/)).toBeTruthy();
      about.unmount();

      render(<BrowserRouter><BlogPage /></BrowserRouter>);
      expect(await screen.findByRole('heading', { name: 'Cuidados diarios de tus joyas de Plata 925' })).toBeTruthy();
      fireEvent.change(screen.getByRole('textbox', { name: 'Buscar artículos' }), { target: { value: 'pasta de dientes' } });
      expect(screen.getByRole('heading', { name: 'Mitos vs. realidad sobre limpiar joyas' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Limpieza paso a paso en casa' })).toBeNull();
    });
  });
});
