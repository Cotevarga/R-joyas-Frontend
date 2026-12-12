// Runtime validation coverage for: RUT validation, cart totals, and catalog rendering.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { CartPage, CartProvider, Catalog, Checkout, ReceiptPage } from '../src/App.jsx';
import BrandLogo from '../src/BrandLogo.jsx';
import GoogleAuthOption from '../src/GoogleAuthOption.jsx';
import { calculateCartTotal, cartItemKey, effectiveProductPrice, isValidChileanRut, resolveProductImage } from '../src/lib/store.js';
import { AboutPage, AdminBlogPage, BlogPage } from '../src/Editorial.jsx';
import { CampaignAdmin, HeroCarousel, PromoModal } from '../src/StorefrontCampaigns.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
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

  it('aplica la categoría recibida en el enlace de una campaña', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        { id: 1, sku: 'A001', slug: 'aro', title: 'Argolla clásica', category: 'Aros', price: 15990, stock: 5 },
        { id: 2, sku: 'C001', slug: 'collar', title: 'Collar de plata', category: 'Collar', price: 19990, stock: 3 }
      ]
    }));

    render(<MemoryRouter initialEntries={['/catalogo?categoria=Aros']}><CartProvider><Catalog /></CartProvider></MemoryRouter>);

    expect(await screen.findByText('Argolla clásica')).toBeTruthy();
    expect(screen.queryByText('Collar de plata')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Filtrar por categoría' }).value).toBe('Aros');
  });
});

describe('carrito visible', () => {
  it('actualiza cantidad y subtotal y permite continuar a pagar', async () => {
    localStorage.setItem('rjoyas_cart', JSON.stringify([{
      id: 1, sku: 'A001', title: 'Argolla clásica', price: 1000, stock: 5, quantity: 1, imageUrl: ''
    }]));
    render(<MemoryRouter><CartProvider><CartPage /></CartProvider></MemoryRouter>);
    expect(await screen.findByText('SKU A001')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir a pagar' })).toBeTruthy();
    expect(screen.queryByText(/IVA|Neto/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar cantidad de Argolla clásica' }));
    expect(screen.getByText('$2.000')).toBeTruthy();
    expect(screen.getByText('2', { selector: '.cart-item__quantity span' })).toBeTruthy();
  });
});

describe('desglose de IVA visible solo en la boleta', () => {
  const cart = [{
    id: 1, sku: 'A001', title: 'Argolla clásica', price: 4900, stock: 5, quantity: 1, imageUrl: ''
  }];

  it('oculta neto e IVA en checkout aunque estén habilitados', async () => {
    localStorage.setItem('rjoyas_cart', JSON.stringify(cart));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ vatEnabled: true, vatRatePercent: 19, shippingEnabled: false, rates: [] })
    }));

    render(<MemoryRouter><CartProvider><Checkout /></CartProvider></MemoryRouter>);
    expect(await screen.findByText('Productos', { exact: true })).toBeTruthy();
    expect(screen.queryByText(/Neto:|IVA \(/)).toBeNull();
    expect(screen.getByText('Total', { exact: true })).toBeTruthy();
  });

  it('muestra el código corto y enlaza el comprobante privado en transferencias', async () => {
    localStorage.setItem('rjoyas_cart', JSON.stringify(cart));
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      let data;
      if (url.endsWith('/logistics/config')) data = { shippingEnabled: false, rates: [] };
      else if (url.endsWith('/payments/methods')) data = { methods: [{ id: 'BANK_TRANSFER', label: 'Transferencia', enabled: true }] };
      else if (url.endsWith('/payments/transfer/create')) data = {
        saleCode: 'RJ-000123', receiptToken: 'RC-PRIVATE', paymentMethod: 'BANK_TRANSFER',
        pendingConfirmation: true, totalAmount: 4900
      };
      else throw new Error(`Solicitud inesperada: ${url}`);
      return { ok: true, status: 200, json: async () => data };
    }));

    render(<MemoryRouter><CartProvider><Checkout /></CartProvider></MemoryRouter>);
    await screen.findByRole('radio', { name: 'Transferencia' });
    fireEvent.change(screen.getByPlaceholderText('Nombre completo'), { target: { value: 'Cliente' } });
    fireEvent.change(screen.getByPlaceholderText('RUT'), { target: { value: '12.345.678-5' } });
    fireEvent.change(screen.getByPlaceholderText('Correo electrónico'), { target: { value: 'cliente@example.cl' } });
    fireEvent.change(screen.getByPlaceholderText('Teléfono de contacto'), { target: { value: '+56912345678' } });
    fireEvent.change(screen.getByLabelText('Método de entrega'), { target: { value: 'RETIRO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear pedido para transferir' }));
    expect(await screen.findByText('RJ-000123')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver estado del pedido' }).getAttribute('href')).toBe('/comprobante/RC-PRIVATE');
  });

  it('abre el enlace privado después de confirmar Flow sandbox', async () => {
    localStorage.setItem('rjoyas_cart', JSON.stringify(cart));
    const fetch = vi.fn(async (url) => {
      if (url.endsWith('/payments/flow/confirm?token=flow-token')) return { ok: true, status: 204 };
      let data;
      if (url.endsWith('/logistics/config')) data = { shippingEnabled: false, rates: [] };
      else if (url.endsWith('/payments/methods')) data = { methods: [{ id: 'FLOW', label: 'Flow', enabled: true }] };
      else if (url.endsWith('/payments/flow/create')) data = {
        saleCode: 'RJ-000123', receiptToken: 'RC-PRIVATE', flowToken: 'flow-token', demoMode: true
      };
      else if (url.endsWith('/orders/RC-PRIVATE/invoice')) data = {
        saleCode: 'RJ-000123', status: 'pagada', items: []
      };
      else throw new Error(`Solicitud inesperada: ${url}`);
      return { ok: true, status: 200, json: async () => data };
    });
    vi.stubGlobal('fetch', fetch);

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <CartProvider><Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/comprobante/:saleCode" element={<ReceiptPage />} />
        </Routes></CartProvider>
      </MemoryRouter>
    );
    await screen.findByRole('radio', { name: 'Flow' });
    fireEvent.change(screen.getByPlaceholderText('Nombre completo'), { target: { value: 'Cliente' } });
    fireEvent.change(screen.getByPlaceholderText('RUT'), { target: { value: '12.345.678-5' } });
    fireEvent.change(screen.getByPlaceholderText('Correo electrónico'), { target: { value: 'cliente@example.cl' } });
    fireEvent.change(screen.getByPlaceholderText('Teléfono de contacto'), { target: { value: '+56912345678' } });
    fireEvent.change(screen.getByLabelText('Método de entrega'), { target: { value: 'RETIRO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar pago sandbox' }));
    expect(await screen.findByText('N° RJ-000123')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/orders/RC-PRIVATE/invoice'), expect.anything());
  });

  it('permite al administrador consultar el comprobante con el código corto', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ saleCode: 'RJ-000123', status: 'pendiente_pago', items: [] })
    });
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter initialEntries={['/admin/comprobante/RJ-000123']}>
        <CartProvider><Routes><Route path="/admin/comprobante/:saleCode" element={<ReceiptPage admin />} /></Routes></CartProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('N° RJ-000123')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/admin/orders/RJ-000123/invoice'), expect.anything());
  });

  describe('campañas administrables de inicio', () => {
    it('avanza entre slides cargados desde la API y conserva un hero visible', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          { id: 1, title: 'Colección plata', subtitle: 'Plata 925', imageUrl: '/uploads/fotos/A001.jpg', buttonText: 'Explorar', targetUrl: '/catalogo' },
          { id: 2, title: 'Regalos especiales', subtitle: 'Diseño nacional', imageUrl: '/uploads/fotos/A002.jpg', buttonText: 'Ver joyas', targetUrl: '/catalogo' }
        ]
      }));

      render(<HeroCarousel />);
      expect(await screen.findByRole('heading', { name: 'Colección plata' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Imagen siguiente' }));
      expect(screen.getByRole('heading', { name: 'Regalos especiales' })).toBeTruthy();
    });

    it('muestra campañas de imagen limpia como clickeables sin copiar el botón', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [{
          id: 7,
          title: '',
          subtitle: null,
          imageUrl: '/uploads/fotos/A001.jpg',
          buttonText: '',
          buttonUrl: '/catalogo',
          active: true
        }]
      }));

      const { container } = render(<HeroCarousel />);
      const imageLink = await screen.findByRole('link', { name: 'Abrir campaña 1' });
      await waitFor(() => expect(container.querySelector('.hero-copy')).toBeNull());
      expect(imageLink.getAttribute('href')).toBe('/catalogo');
      expect(container.querySelector('.hero-copy')).toBeNull();
      expect(container.querySelector('.hero-slide').style.backgroundImage).not.toContain('linear-gradient');
    });

    it('reproduce videos en banners activos sin cargar videos de los demás slides', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          { id: 21, title: 'Campaña en video', imageUrl: '/uploads/fotos/hero.mp4', mediaType: 'VIDEO', active: true },
          { id: 22, title: 'Imagen', imageUrl: '/uploads/fotos/A001.jpg', mediaType: 'IMAGE', active: true }
        ]
      }));

      const { container } = render(<HeroCarousel />);
      expect(await screen.findByRole('heading', { name: 'Campaña en video' })).toBeTruthy();
      expect(container.querySelector('.hero-slide__video').getAttribute('src')).toBe('/uploads/fotos/hero.mp4');
      expect(container.querySelectorAll('.hero-slide__video')).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'Imagen siguiente' }));
      expect(container.querySelector('.hero-slide__video')).toBeNull();
    });

    it('mantiene el video hasta su final y muestra la imagen siguiente durante cinco segundos', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          { id: 21, title: 'Video completo', imageUrl: '/uploads/fotos/hero.mp4', mediaType: 'VIDEO' },
          { id: 22, title: 'Imagen siguiente', imageUrl: '/uploads/fotos/A001.jpg', mediaType: 'IMAGE' }
        ]
      }));

      const { container } = render(<HeroCarousel />);
      expect(await screen.findByRole('heading', { name: 'Video completo' })).toBeTruthy();
      const video = container.querySelector('.hero-slide__video');
      expect(video.loop).toBe(false);
      vi.useFakeTimers();
      act(() => vi.advanceTimersByTime(20000));
      expect(screen.getByRole('heading', { name: 'Video completo' })).toBeTruthy();
      fireEvent.ended(video);
      expect(screen.getByRole('heading', { name: 'Imagen siguiente' })).toBeTruthy();
      act(() => vi.advanceTimersByTime(4999));
      expect(screen.getByRole('heading', { name: 'Imagen siguiente' })).toBeTruthy();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole('heading', { name: 'Video completo' })).toBeTruthy();
    });

    it('repite un video cuando es el único elemento del carrusel', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [{ id: 21, title: 'Video único', imageUrl: '/uploads/fotos/hero.mp4', mediaType: 'VIDEO' }]
      }));

      const { container } = render(<HeroCarousel />);
      expect(await screen.findByRole('heading', { name: 'Video único' })).toBeTruthy();
      expect(container.querySelector('.hero-slide__video').loop).toBe(true);
    });

    it('mantiene clickeable la imagen del hero aunque muestre título y botón', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [{
          id: 8,
          title: 'Nueva colección',
          subtitle: 'Plata 925',
          imageUrl: '/uploads/fotos/A001.jpg',
          buttonText: 'Ver aros',
          buttonUrl: '/catalogo?categoria=Aros'
        }]
      }));

      const { container } = render(<HeroCarousel />);
      expect(await screen.findByRole('heading', { name: 'Nueva colección' })).toBeTruthy();
      const imageLink = await screen.findByRole('link', { name: 'Abrir campaña 1' });
      expect(imageLink.getAttribute('href')).toBe('/catalogo?categoria=Aros');
      expect(container.querySelector('.hero-copy')).toBeTruthy();
      expect(container.querySelector('.hero-slide__image').getAttribute('src')).toBe('/uploads/fotos/A001.jpg');
      expect(screen.getByRole('link', { name: 'Ver aros' }).getAttribute('href')).toBe('/catalogo?categoria=Aros');
      expect(imageLink.style.backgroundImage).toContain('linear-gradient');
    });

    it('muestra los pop-ups activos secuencialmente y recuerda cada cierre por ID', async () => {
      const fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          { id: 10, active: true, title: '', subtitle: '', description: 'Texto que debe permanecer oculto sin título ni subtítulo.', imageUrl: '/uploads/fotos/A001.jpg', buttonText: '', buttonUrl: '/catalogo' },
          { id: 11, active: true, title: 'Oferta especial', imageUrl: '/uploads/fotos/A002.jpg', buttonText: 'Ver colección', buttonUrl: '/catalogo' }
        ]
      });
      vi.stubGlobal('fetch', fetch);

      render(<PromoModal />);
      const firstDialog = await screen.findByRole('dialog', { name: 'Promoción' });
      expect(firstDialog.querySelector('.promo-modal__copy')).toBeNull();
      expect(firstDialog.querySelector('.promo-modal__image-link').getAttribute('href')).toBe('/catalogo');
      expect(firstDialog.querySelector('.btn-burgundy')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar promoción' }));
      expect(sessionStorage.getItem('rjoyas_promo_dismissed:10')).toBe('true');
      expect(await screen.findByRole('heading', { name: 'Oferta especial' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar promoción' }));
      expect(sessionStorage.getItem('rjoyas_promo_dismissed:11')).toBe('true');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('reproduce videos en las ventanas y mantiene disponible el enlace de campaña', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [{
          id: 23, active: true, title: 'Video especial', imageUrl: '/uploads/fotos/promo.mp4',
          mediaType: 'VIDEO', buttonUrl: '/catalogo'
        }]
      }));

      const { container } = render(<PromoModal />);
      expect(await screen.findByRole('dialog', { name: 'Video especial' })).toBeTruthy();
      expect(container.querySelector('.promo-modal__video').getAttribute('src')).toBe('/uploads/fotos/promo.mp4');
      expect(container.querySelector('.promo-modal__video').hasAttribute('controls')).toBe(true);
      expect(screen.getByRole('link', { name: 'Ver promoción' }).getAttribute('href')).toBe('/catalogo');
    });
  });

  it('conserva el desglose de neto e IVA en la boleta', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        saleCode: 'R-001',
        status: 'pagada',
        paidAt: '2026-12-03',
        createdAt: '2026-12-03',
        buyerName: 'Cliente',
        buyerRut: '12.345.678-5',
        buyerEmail: 'cliente@example.com',
        buyerPhone: '+56912345678',
        deliveryMethod: 'RETIRO',
        shippingCost: 0,
        items: [],
        netAmount: 4118,
        vatEnabled: true,
        vatRatePercent: 19,
        taxAmount: 782,
        totalAmount: 4900
      })
    }));

    const { container } = render(
      <MemoryRouter initialEntries={['/comprobante/R-001']}>
        <CartProvider>
          <Routes><Route path="/comprobante/:saleCode" element={<ReceiptPage />} /></Routes>
        </CartProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('Neto')).toBeTruthy();
    expect(screen.getByText('$4.118')).toBeTruthy();
    expect(container.textContent).toContain('IVA (19%)');
    expect(container.textContent).toContain('$782');
    expect(document.querySelector('.receipt-document__brand .brand-logo--dark')).toBeTruthy();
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

  describe('administración de campañas', () => {
    it('ofrece acceso a banners y ventanas flotantes, con título opcional y medio obligatorio', () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => []
      }));

      render(<MemoryRouter><CampaignAdmin type="hero" /></MemoryRouter>);

      expect(screen.getByRole('link', { name: 'Ventanas flotantes' }).getAttribute('href')).toBe('/admin/promo-modal');
      expect(screen.getByPlaceholderText('Título editorial').required).toBe(false);
      expect(screen.getByLabelText('Tipo de medio').value).toBe('IMAGE');
      expect(screen.getByPlaceholderText('https://... o /uploads/...').required).toBe(true);
      expect(screen.getByLabelText('Subir imagen o video').accept).toContain('video/mp4');
    });

    it('sube un video de banner y marca su medio como VIDEO', async () => {
      const fetch = vi.fn(async (url) => ({
        ok: true,
        status: 200,
        json: async () => url.includes('/admin/media/videos')
          ? { videoUrl: '/uploads/fotos/banner.mp4', storage: 'local' }
          : []
      }));
      vi.stubGlobal('fetch', fetch);

      render(<MemoryRouter><CampaignAdmin type="hero" /></MemoryRouter>);
      const video = new File(['video'], 'banner.mp4', { type: 'video/mp4' });
      fireEvent.change(screen.getByLabelText('Subir imagen o video'), { target: { files: [video] } });

      await waitFor(() => expect(screen.getByLabelText('Tipo de medio').value).toBe('VIDEO'));
      expect(screen.getByPlaceholderText('https://... o /uploads/...').value).toBe('/uploads/fotos/banner.mp4');
      expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/admin/media/videos'), expect.objectContaining({ method: 'POST' }));
    });

    it('permite elegir una categoría como destino del banner', () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => []
      }));

      render(<MemoryRouter><CampaignAdmin type="hero" /></MemoryRouter>);

      fireEvent.change(screen.getByRole('combobox', { name: 'Sección de destino' }), {
        target: { value: '/catalogo?categoria=Pulsera' }
      });
      expect(screen.getByRole('combobox', { name: 'Sección de destino' }).value).toBe('/catalogo?categoria=Pulsera');
    });

    describe('administración editorial', () => {
      it('permite navegar entre la gestión del blog y Quiénes Somos', () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({})
        }));

        render(<MemoryRouter><AdminBlogPage /></MemoryRouter>);
        expect(screen.getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/admin/blog');
        expect(screen.getByRole('link', { name: 'Quiénes Somos' }).getAttribute('href')).toBe('/admin/quienes-somos');
      });
    });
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
