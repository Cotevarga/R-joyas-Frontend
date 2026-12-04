import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo.jsx';
import ConfirmDeleteDialog from './ConfirmDeleteDialog.jsx';
import { formatFechaChile } from './lib/dates.js';
import { buildOrderWhatsAppUrl } from './lib/whatsapp.js';
import { downloadAdminReport } from './lib/adminReports.js';
import { CreditNotesPrintTotals, SalesPrintTotals } from './ReportPrintTotals.jsx';

const API = import.meta.env.VITE_API_BASE_URL || '/api/v1';

async function adminApi(path, options = {}) {
  const token = localStorage.getItem('rjoyas_token');
  const formData = options.body instanceof FormData;
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(formData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    credentials: 'include'
  });
  if (!response.ok) {
    let message = response.status === 403
      ? 'Tu cuenta no tiene permisos de administración. Cierra sesión y vuelve a entrar con una cuenta administradora.'
      : 'No se pudo completar la solicitud.';
    try {
      message = (await response.json()).message || message;
    } catch {
      // Some responses have no JSON body.
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

function price(value) {
  return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value || 0);
}

function payableProductPrice(product) {
  const discount = Number(product?.discountPercent || 0);
  return Math.round(Number(product?.price || 0) * (100 - discount) / 100);
}

function isWhatsAppOrder(order) {
  return String(order.paymentMethod || '').toUpperCase().includes('WHATSAPP');
}

function paymentMethodLabel(method) {
  return ({
    FLOW: 'Flow',
    WEBPAY: 'Webpay',
    MERCADOPAGO: 'Mercado Pago',
    BANK_TRANSFER: 'Transferencia',
    WHATSAPP: 'WhatsApp',
    CASH: 'Efectivo'
  })[method] || method || '—';
}

function orderStatusLabel(status) {
  return ({
    pagada: 'Pagada',
    pendiente_pago: 'Pendiente de pago',
    PAGO_REVISAR: 'Pago en revisión',
    VENCIDA: 'Reserva vencida',
    CANCELADA: 'Cancelada',
    REEMBOLSADA: 'Reembolsada',
    DEVUELTA_NC: 'Devuelta'
  })[status] || String(status || '').replaceAll('_', ' ');
}

const emptyProduct = {
  sku: '', title: '', category: 'Aros', costPrice: '', price: '', stock: '',
  discountPercent: '0', weightGrams: '', status: 'Activo', imageUrl: '', description: ''
};

function Notice({ error, success }) {
  return <>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {success && <div className="alert alert-success" role="status">{success}</div>}
  </>;
}

export function AdminDashboardView() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [movements, setMovements] = useState([]);
  const [stockAdjustment, setStockAdjustment] = useState({ productId: '', delta: '', reason: '' });
  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    const [catalog, sales, creditNotes, stockMovements] = await Promise.all([
      adminApi('/admin/products'), adminApi('/admin/orders'), adminApi('/admin/credit-notes'),
      adminApi('/admin/inventory/movements?limit=30')
    ]);
    setProducts(catalog);
    setOrders(sales);
    setNotes(creditNotes);
    setMovements(stockMovements);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const filtered = useMemo(() => products.filter((product) =>
    (!category || product.category === category)
    && (!query || `${product.sku} ${product.title} ${product.category}`.toLowerCase().includes(query.toLowerCase()))
  ), [products, category, query]);
  const currentMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const monthSales = orders.filter((order) => order.status === 'pagada' && String(order.createdAt || '').startsWith(currentMonth));
  const totalStock = products.reduce((sum, product) => sum + Number(product.stock || 0), 0);
  const activeProducts = products.filter((product) => product.status === 'Activo' && Number(product.stock) > 0).length;

  const closeForm = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyProduct);
  };

  const edit = (product) => {
    setEditingId(product.id);
    setForm({
      sku: product.sku, title: product.title, category: product.category,
      costPrice: String(product.costPrice ?? ''), price: String(product.price ?? ''),
      stock: String(product.stock ?? ''), discountPercent: String(product.discountPercent || 0),
      weightGrams: String(product.weightGrams || ''), status: product.status || 'Activo',
      imageUrl: product.imageUrl || '', description: product.description || ''
    });
    setModalOpen(true);
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const body = new FormData();
      body.append('image', file);
      const result = await adminApi('/admin/media/images', { method: 'POST', body });
      setForm((value) => ({ ...value, imageUrl: result.imageUrl }));
      setNotice('Imagen subida correctamente.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      event.target.value = '';
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = {
        ...form, costPrice: Number(form.costPrice), price: Number(form.price),
        stock: Number(form.stock), discountPercent: Number(form.discountPercent),
        weightGrams: form.weightGrams ? Number(form.weightGrams) : null
      };
      await adminApi(editingId ? `/admin/products/${editingId}` : '/admin/products', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(body)
      });
      closeForm();
      setNotice('Producto guardado.');
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await adminApi(`/admin/products/${pendingDelete.id}`, { method: 'DELETE' });
      setProducts((current) => current.filter((item) => item.id !== pendingDelete.id));
      setNotice('Producto eliminado.');
    } catch (deleteError) {
      setError(deleteError.message);
    }
    setPendingDelete(null);
  };

  const adjustStock = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await adminApi(`/admin/products/${stockAdjustment.productId}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ delta: Number(stockAdjustment.delta), reason: stockAdjustment.reason })
      });
      setStockAdjustment({ productId: '', delta: '', reason: '' });
      setNotice('Ajuste de inventario registrado.');
      await load();
    } catch (adjustError) {
      setError(adjustError.message);
    }
  };

  return (
    <main className="admin-page container-fluid">
      <div className="admin-page-heading">
        <div><span className="text-secondary small">INVENTARIO</span><h1>Dashboard e Inventario</h1></div>
        <button className="btn btn-primary" type="button" onClick={() => { setForm(emptyProduct); setEditingId(null); setModalOpen(true); }}>
          <i className="bi bi-plus-lg me-2" />Nueva joya
        </button>
      </div>
      <Notice error={error} success={notice} />
      <section className="row g-3 mb-4" aria-label="Indicadores">
        <div className="col-6 col-xl-3"><article className="card admin-kpi h-100"><div className="card-body"><span>Productos activos</span><strong>{activeProducts}</strong><i className="bi bi-gem" /></div></article></div>
        <div className="col-6 col-xl-3"><article className="card admin-kpi h-100"><div className="card-body"><span>Stock total</span><strong>{totalStock}</strong><i className="bi bi-box-seam" /></div></article></div>
        <div className="col-6 col-xl-3"><article className="card admin-kpi h-100"><div className="card-body"><span>Ventas del mes</span><strong>{monthSales.length}</strong><i className="bi bi-receipt" /></div></article></div>
        <div className="col-6 col-xl-3"><article className="card admin-kpi h-100"><div className="card-body"><span>Notas de crédito</span><strong>{notes.length}</strong><i className="bi bi-arrow-counterclockwise" /></div></article></div>
      </section>
      <section className="card admin-card">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div><h2 className="h5 mb-1">Catálogo e inventario</h2><small className="text-secondary">{filtered.length} productos encontrados</small></div>
          <div className="d-flex flex-wrap gap-2">
            <input className="form-control form-control-sm admin-search" aria-label="Buscar producto" placeholder="Buscar por SKU o nombre" value={query} onChange={(event) => setQuery(event.target.value)} />
            <select className="form-select form-select-sm admin-category" aria-label="Filtrar categoría" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas las categorías</option>{[...new Set(products.map((product) => product.category))].map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0">
            <thead><tr><th>Foto</th><th>SKU</th><th>Joya</th><th>Categoría</th><th>Stock</th><th>Costo</th><th>Precio</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{filtered.map((product) => <tr key={product.id}>
              <td><img className="admin-product-thumb" src={product.imageUrl || `/uploads/fotos/${encodeURIComponent(product.sku)}.jpg`} alt="" /></td>
              <td className="text-secondary">{product.sku}</td><td className="fw-semibold">{product.title}</td><td>{product.category}</td>
              <td>{product.stock}</td><td>{price(product.costPrice)}</td><td>{price(product.price)}</td>
              <td><span className={`badge ${product.status === 'Activo' ? 'text-bg-success' : 'text-bg-secondary'}`}>{product.status}</span></td>
              <td className="text-nowrap"><button className="btn btn-sm btn-outline-secondary me-1" type="button" onClick={() => edit(product)}>Editar</button><button className="btn btn-sm btn-outline-danger" type="button" onClick={() => setPendingDelete(product)}>Eliminar</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="card admin-card mt-4">
        <div className="card-header"><h2 className="h5 mb-0">Ajuste y movimientos de inventario</h2></div>
        <form className="card-body row g-3 align-items-end" onSubmit={adjustStock}>
          <div className="col-md-5"><label className="form-label" htmlFor="stock-adjust-product">Producto</label><select className="form-select" id="stock-adjust-product" required value={stockAdjustment.productId} onChange={(event) => setStockAdjustment({ ...stockAdjustment, productId: event.target.value })}><option value="">Selecciona un producto</option>{products.map((product) => <option value={product.id} key={product.id}>{product.sku} · {product.title} (stock: {product.stock})</option>)}</select></div>
          <div className="col-md-2"><label className="form-label" htmlFor="stock-adjust-delta">Cambio (+ / -)</label><input className="form-control" id="stock-adjust-delta" type="number" step="1" required value={stockAdjustment.delta} onChange={(event) => setStockAdjustment({ ...stockAdjustment, delta: event.target.value })} /></div>
          <div className="col-md-3"><label className="form-label" htmlFor="stock-adjust-reason">Motivo</label><input className="form-control" id="stock-adjust-reason" required maxLength="1000" value={stockAdjustment.reason} onChange={(event) => setStockAdjustment({ ...stockAdjustment, reason: event.target.value })} /></div>
          <div className="col-md-2"><button className="btn btn-primary w-100">Registrar ajuste</button></div>
        </form>
        <div className="table-responsive"><table className="table table-sm table-hover align-middle mb-0">
          <thead><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th>Antes</th><th>Después</th><th>Referencia</th><th>Responsable</th><th>Motivo</th></tr></thead>
          <tbody>{movements.map((movement) => <tr key={movement.id}><td>{formatFechaChile(movement.createdAt)}</td><td>{movement.productSku} · {movement.productTitle}</td><td className={movement.quantityChange > 0 ? 'text-success' : 'text-danger'}>{movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange} ({movement.movementType})</td><td>{movement.stockBefore}</td><td>{movement.stockAfter}</td><td>{movement.referenceCode || '—'}</td><td>{movement.actor}</td><td>{movement.note || '—'}</td></tr>)}
            {!movements.length && <tr><td colSpan="8" className="text-center text-secondary">No hay movimientos de inventario registrados.</td></tr>}</tbody>
        </table></div>
      </section>
      {modalOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <section className="admin-product-modal card" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
          <div className="card-header d-flex justify-content-between align-items-center"><h2 className="h5 mb-0" id="product-modal-title">{editingId ? 'Editar joya' : 'Nueva joya'}</h2><button className="btn-close" aria-label="Cerrar formulario" type="button" onClick={closeForm} /></div>
          <form onSubmit={save}><div className="card-body row g-3">
            <div className="col-md-4"><label className="form-label">SKU</label><input className="form-control" required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></div>
            <div className="col-md-8"><label className="form-label">Nombre de la joya</label><input className="form-control" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></div>
            <div className="col-md-4"><label className="form-label">Categoría</label><select className="form-select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{['Aros', 'Collar', 'Dijes', 'Pulsera'].map((item) => <option key={item}>{item}</option>)}</select></div>
            <div className="col-md-4"><label className="form-label">Costo CLP</label><input className="form-control" type="number" min="0" required value={form.costPrice} onChange={(event) => setForm({ ...form, costPrice: event.target.value })} /></div>
            <div className="col-md-4"><label className="form-label">Precio CLP</label><input className="form-control" type="number" min="0" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></div>
            <div className="col-md-3"><label className="form-label">Descuento %</label><input className="form-control" type="number" min="0" max="100" value={form.discountPercent} onChange={(event) => setForm({ ...form, discountPercent: event.target.value })} /></div>
            <div className="col-md-3"><label className="form-label">Stock</label><input className="form-control" type="number" min="0" required value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} /></div>
            <div className="col-md-3"><label className="form-label">Peso (g)</label><input className="form-control" type="number" min="0" step="0.01" value={form.weightGrams} onChange={(event) => setForm({ ...form, weightGrams: event.target.value })} /></div>
            <div className="col-md-3"><label className="form-label">Estado</label><select className="form-select" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Activo</option><option>Agotado</option><option>Inactivo</option></select></div>
            <div className="col-md-6"><label className="form-label">Imagen URL</label><input className="form-control" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} /></div>
            <div className="col-md-6"><label className="form-label">Subir fotografía</label><input className="form-control" type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></div>
            <div className="col-12"><label className="form-label">Descripción</label><textarea className="form-control" rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>
          </div><div className="card-footer d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" onClick={closeForm}>Cancelar</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar joya'}</button></div></form>
        </section>
      </div>}
      <ConfirmDeleteDialog itemName={pendingDelete?.title} open={Boolean(pendingDelete)} onCancel={() => setPendingDelete(null)} onConfirm={remove} />
    </main>
  );
}

export function AdminSalesView() {
  const [orders, setOrders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [products, setProducts] = useState([]);
  const [pos, setPos] = useState({ buyerName: 'Cliente mostrador', buyerEmail: '', buyerPhone: '', buyerRut: '', paymentMethod: 'CASH' });
  const [posSelection, setPosSelection] = useState({ productId: '', quantity: '1' });
  const [posItems, setPosItems] = useState([]);
  const [posBusy, setPosBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [dates, setDates] = useState({ from: '', to: '' });
  const [invoice, setInvoice] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [returns, setReturns] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingCancel, setPendingCancel] = useState(null);
  const [paymentReviewOrder, setPaymentReviewOrder] = useState(null);
  const [paymentReviewNote, setPaymentReviewNote] = useState('');
  const [paymentReviewAction, setPaymentReviewAction] = useState('');
  const [printSection, setPrintSection] = useState('');
  const [exportingSection, setExportingSection] = useState('');

  const load = async () => {
    const [sales, creditNotes, catalog] = await Promise.all([
      adminApi('/admin/orders'), adminApi('/admin/credit-notes'), adminApi('/admin/products')
    ]);
    setOrders(sales);
    setNotes(creditNotes);
    setProducts(catalog);
  };
  useEffect(() => { load().catch((loadError) => setError(loadError.message)); }, []);

  const filtered = orders.filter((order) => {
    const date = String(order.createdAt || '').slice(0, 10);
    return (!status || order.status === status) && (!dates.from || date >= dates.from) && (!dates.to || date <= dates.to);
  });
  const filteredNotes = notes.filter((note) => {
    const date = String(note.createdAt || '').slice(0, 10);
    return (!dates.from || date >= dates.from) && (!dates.to || date <= dates.to);
  });
  const printReport = (section) => {
    setPrintSection(section);
    window.setTimeout(() => window.print(), 0);
  };
  const exportReport = async (section) => {
    setError('');
    setExportingSection(section);
    try {
      await downloadAdminReport({ ...dates, section, status: section === 'sales' ? status : '' });
    } catch (exportError) {
      setError(exportError.message);
    } finally {
      setExportingSection('');
    }
  };
  useEffect(() => {
    const clearPrintMode = () => setPrintSection('');
    window.addEventListener('afterprint', clearPrintMode);
    return () => window.removeEventListener('afterprint', clearPrintMode);
  }, []);
  const cancel = async (order) => {
    try {
      await adminApi(`/admin/orders/${encodeURIComponent(order.saleCode)}/cancel`, { method: 'PATCH' });
      await load();
    } catch (requestError) { setError(requestError.message); }
  };
  const confirmManual = async (order) => {
    try {
      const updated = await adminApi(`/admin/orders/${encodeURIComponent(order.saleCode)}/confirm-manual-payment`, { method: 'PATCH' });
      setNotice(updated.status === 'PAGO_REVISAR'
        ? `El pago de ${order.saleCode} quedó en revisión porque no hay stock disponible.`
        : `Pago manual de ${order.saleCode} confirmado.`);
      await load();
    } catch (requestError) { setError(requestError.message); }
  };
  const contactOrderByWhatsApp = async (order) => {
    setError('');
    let url = buildOrderWhatsAppUrl(order);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    const contactWindow = window.open('about:blank', '_blank');
    if (!contactWindow) {
      setError('No se pudo abrir WhatsApp. Permite ventanas emergentes e inténtalo nuevamente.');
      return;
    }
    contactWindow.opener = null;
    try {
      const invoice = await adminApi(`/admin/orders/${encodeURIComponent(order.saleCode)}/invoice`);
      url = buildOrderWhatsAppUrl(order, invoice.buyerPhone);
      if (!url) {
        contactWindow.close();
        setError('Este pedido no tiene un teléfono de cliente válido para WhatsApp.');
        return;
      }
      contactWindow.location.href = url;
    } catch (contactError) {
      contactWindow.close();
      setError(`No se pudo obtener el teléfono del cliente: ${contactError.message}`);
    }
  };
  const addPosItem = (event) => {
    event.preventDefault();
    const productId = Number(posSelection.productId);
    const quantity = Number(posSelection.quantity);
    const product = products.find((item) => item.id === productId);
    if (!product || !Number.isInteger(quantity) || quantity < 1) {
      setError('Selecciona un producto e indica una cantidad válida.');
      return;
    }
    const existing = posItems.find((item) => item.productId === productId);
    const nextQuantity = quantity + (existing?.quantity || 0);
    if (nextQuantity > Number(product.stock || 0)) {
      setError(`Stock disponible insuficiente para ${product.sku}.`);
      return;
    }
    setError('');
    setPosItems(existing
      ? posItems.map((item) => item.productId === productId ? { ...item, quantity: nextQuantity } : item)
      : [...posItems, { productId, quantity }]);
  };
  const submitPosSale = async (event) => {
    event.preventDefault();
    if (!posItems.length) {
      setError('Agrega al menos un producto a la venta POS.');
      return;
    }
    setPosBusy(true);
    setError('');
    try {
      const sale = await adminApi('/admin/pos/sales', {
        method: 'POST',
        body: JSON.stringify({ ...pos, items: posItems })
      });
      setNotice(`Venta POS ${sale.saleCode} registrada y stock actualizado.`);
      setPosItems([]);
      setPos({ buyerName: 'Cliente mostrador', buyerEmail: '', buyerPhone: '', buyerRut: '', paymentMethod: pos.paymentMethod });
      await load();
    } catch (saleError) { setError(saleError.message); }
    finally { setPosBusy(false); }
  };
  const resolveReviewedPayment = async (action) => {
    if (!paymentReviewOrder) return;
    if (action === 'REFUND' && !paymentReviewNote.trim()) {
      setError('Registra la referencia del reembolso ya realizado antes de continuar.');
      return;
    }
    setError('');
    try {
      await adminApi(`/admin/orders/${encodeURIComponent(paymentReviewOrder.saleCode)}/payment-review`, {
        method: 'PATCH',
        body: JSON.stringify({ action, note: paymentReviewNote.trim() })
      });
      setNotice(action === 'APPROVE'
        ? `Pago de ${paymentReviewOrder.saleCode} aprobado y stock descontado.`
        : `Reembolso de ${paymentReviewOrder.saleCode} registrado.`);
      setPaymentReviewOrder(null);
      setPaymentReviewNote('');
      setPaymentReviewAction('');
      await load();
    } catch (reviewError) { setError(reviewError.message); }
  };
  const openReturn = async (order) => {
    try {
      setInvoice(await adminApi(`/admin/orders/${encodeURIComponent(order.saleCode)}/invoice`));
      setSelectedOrder(order);
      setReturns({});
    } catch (requestError) { setError(requestError.message); }
  };
  const issueCreditNote = async (event) => {
    event.preventDefault();
    if (!invoice || !selectedOrder) return;
    const items = invoice.items.filter((item) => Number(returns[item.id]) > 0)
      .map((item) => ({ orderItemId: item.id, quantity: Number(returns[item.id]) }));
    try {
      const note = await adminApi(`/admin/orders/${encodeURIComponent(selectedOrder.saleCode)}/credit-notes`, {
        method: 'POST',
        body: JSON.stringify({ reason: event.currentTarget.reason.value, items })
      });
      setNotice(`Nota de crédito ${note.code} creada.`);
      setSelectedOrder(null);
      setInvoice(null);
      await load();
    } catch (requestError) { setError(requestError.message); }
  };

  return (
    <main className={`admin-page container-fluid sales-print-page${printSection ? ` sales-print-page--${printSection}` : ''}`}>
      <div className="print-branding"><BrandLogo variant="dark"/></div>
      <div className="admin-page-heading no-print"><div><span className="text-secondary small">OPERACIÓN</span><h1>Ventas, Boletas y Notas de Crédito</h1></div></div>
      <div className="no-print"><Notice error={error} success={notice} /></div>
      <section className="card admin-card mb-4 no-print">
        <div className="card-header d-flex flex-wrap gap-2 align-items-end">
          <label className="admin-filter">Estado<select className="form-select form-select-sm" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="pagada">Pagada</option><option value="pendiente_pago">Pendiente</option><option value="PAGO_REVISAR">Pago en revisión</option><option value="VENCIDA">Reserva vencida</option><option value="CANCELADA">Cancelada</option></select></label>
          <label className="admin-filter">Desde<input className="form-control form-control-sm" type="date" value={dates.from} onChange={(event) => setDates({ ...dates, from: event.target.value })} /></label>
          <label className="admin-filter">Hasta<input className="form-control form-control-sm" type="date" value={dates.to} onChange={(event) => setDates({ ...dates, to: event.target.value })} /></label>
        </div>
        <div className="border-bottom p-3">
          <h2 className="h5">Punto de venta (POS)</h2>
          <form onSubmit={submitPosSale}>
            <div className="row g-2 mb-3">
              <div className="col-md-3"><label className="form-label" htmlFor="pos-name">Cliente</label><input id="pos-name" className="form-control form-control-sm" value={pos.buyerName} onChange={(event) => setPos({ ...pos, buyerName: event.target.value })} placeholder="Cliente mostrador" /></div>
              <div className="col-md-3"><label className="form-label" htmlFor="pos-email">Correo (opcional)</label><input id="pos-email" className="form-control form-control-sm" type="email" value={pos.buyerEmail} onChange={(event) => setPos({ ...pos, buyerEmail: event.target.value })} /></div>
              <div className="col-md-2"><label className="form-label" htmlFor="pos-phone">Teléfono</label><input id="pos-phone" className="form-control form-control-sm" value={pos.buyerPhone} onChange={(event) => setPos({ ...pos, buyerPhone: event.target.value })} /></div>
              <div className="col-md-2"><label className="form-label" htmlFor="pos-rut">RUT</label><input id="pos-rut" className="form-control form-control-sm" value={pos.buyerRut} onChange={(event) => setPos({ ...pos, buyerRut: event.target.value })} /></div>
              <div className="col-md-2"><label className="form-label" htmlFor="pos-method">Pago</label><select id="pos-method" className="form-select form-select-sm" value={pos.paymentMethod} onChange={(event) => setPos({ ...pos, paymentMethod: event.target.value })}><option value="CASH">Efectivo</option><option value="BANK_TRANSFER">Transferencia</option></select></div>
            </div>
            <div className="row g-2 align-items-end">
              <div className="col-md-7"><label className="form-label" htmlFor="pos-product">Producto</label><select id="pos-product" className="form-select form-select-sm" required value={posSelection.productId} onChange={(event) => setPosSelection({ ...posSelection, productId: event.target.value })}><option value="">Selecciona joya</option>{products.filter((item) => Number(item.stock) > 0).map((product) => <option value={product.id} key={product.id}>{product.sku} · {product.title} · {price(payableProductPrice(product))} · Stock {product.stock}</option>)}</select></div>
              <div className="col-md-2"><label className="form-label" htmlFor="pos-quantity">Cantidad</label><input id="pos-quantity" className="form-control form-control-sm" type="number" min="1" step="1" required value={posSelection.quantity} onChange={(event) => setPosSelection({ ...posSelection, quantity: event.target.value })} /></div>
              <div className="col-md-3"><button className="btn btn-outline-primary btn-sm w-100" type="button" onClick={addPosItem}>Agregar al detalle</button></div>
            </div>
            {posItems.length > 0 && <div className="table-responsive mt-3"><table className="table table-sm mb-2"><thead><tr><th>SKU</th><th>Producto</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead><tbody>{posItems.map((item) => {
              const product = products.find((entry) => entry.id === item.productId);
              return <tr key={item.productId}><td>{product?.sku}</td><td>{product?.title}</td><td>{item.quantity}</td><td>{price(payableProductPrice(product) * item.quantity)}</td><td><button className="btn btn-sm btn-outline-danger" type="button" aria-label={`Quitar ${product?.title}`} onClick={() => setPosItems(posItems.filter((entry) => entry.productId !== item.productId))}>Quitar</button></td></tr>;
            })}</tbody></table><button className="btn btn-success btn-sm" disabled={posBusy}>{posBusy ? 'Registrando…' : 'Registrar venta y descontar stock'}</button></div>}
          </form>
        </div>
      </section>
      <section className="card admin-card mb-4 sales-print-report" data-sales-print="sales">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div><h2 className="h5 mb-0">Ventas</h2><small className="text-secondary">{filtered.length} registros en el período seleccionado</small></div>
          <div className="d-flex gap-2 no-print">
            <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => printReport('sales')}><i className="bi bi-printer me-1" />Imprimir ventas</button>
            <button className="btn btn-primary btn-sm" type="button" disabled={Boolean(exportingSection)} onClick={() => exportReport('sales')}>{exportingSection === 'sales' ? 'Exportando…' : 'Exportar Excel'}</button>
          </div>
        </div>
        <div className="table-responsive"><table className="table table-sm table-hover align-middle mb-0">
          <thead><tr><th>Venta</th><th>Cliente</th><th>Medio de pago</th><th>Estado</th><th>Fecha</th><th>Total</th><th>Acciones</th></tr></thead>
          <tbody>{filtered.map((order) => <tr key={order.saleCode}>
            <td className="fw-semibold">{order.saleCode}</td><td>{order.buyerName}<small className="d-block text-secondary">{order.buyerEmail}</small></td>
            <td>{paymentMethodLabel(order.paymentMethod)}</td><td><span className={`badge ${order.status === 'pagada' ? 'text-bg-success' : order.status === 'pendiente_pago' || order.status === 'PAGO_REVISAR' ? 'text-bg-warning' : 'text-bg-secondary'}`}>{orderStatusLabel(order.status)}</span>{order.status === 'pendiente_pago' && order.reservationExpiresAt && <small className="d-block text-secondary">Reserva hasta {formatFechaChile(order.reservationExpiresAt)}</small>}{order.paymentReviewNote && <small className="d-block text-danger">{order.paymentReviewNote}</small>}</td>
            <td>{formatFechaChile(order.createdAt)}</td><td>{price(order.totalAmount)}</td>
            <td className="text-nowrap"><Link className="btn btn-sm btn-outline-secondary me-1" to={`/admin/comprobante/${encodeURIComponent(order.saleCode)}`}>Boleta</Link>
              {order.status === 'pagada' && <button className="btn btn-sm btn-outline-primary me-1" type="button" onClick={() => openReturn(order)}>Nota de crédito</button>}
              {['pendiente_pago', 'VENCIDA'].includes(order.status) && ['BANK_TRANSFER', 'WHATSAPP'].includes(order.paymentMethod) && <button className="btn btn-sm btn-success me-1" type="button" onClick={() => confirmManual(order)}>Confirmar pago</button>}
              {order.status === 'PAGO_REVISAR' && <button className="btn btn-sm btn-warning me-1" type="button" onClick={() => { setPaymentReviewOrder(order); setPaymentReviewAction(''); setPaymentReviewNote(''); }}>Resolver pago</button>}
              {isWhatsAppOrder(order) && <button className="btn btn-success btn-sm me-1" type="button" onClick={() => contactOrderByWhatsApp(order)}><i className="bi bi-whatsapp me-1" />Hablar por WhatsApp</button>}
              {order.status === 'pendiente_pago' && <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => setPendingCancel(order)}>Cancelar</button>}
            </td>
          </tr>)}          </tbody>
        </table></div>
        <SalesPrintTotals sales={filtered} formatMoney={price} />
      </section>
      <section className="card admin-card sales-print-report" data-sales-print="credit-notes">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div><h2 className="h5 mb-0">Notas de crédito</h2><small className="text-secondary">{filteredNotes.length} registros en el período seleccionado</small></div>
          <div className="d-flex gap-2 no-print">
            <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => printReport('credit-notes')}><i className="bi bi-printer me-1" />Imprimir notas</button>
            <button className="btn btn-primary btn-sm" type="button" disabled={Boolean(exportingSection)} onClick={() => exportReport('credit-notes')}>{exportingSection === 'credit-notes' ? 'Exportando…' : 'Exportar Excel'}</button>
          </div>
        </div>
        <div className="table-responsive"><table className="table table-sm table-hover align-middle mb-0"><thead><tr><th>Código NC</th><th>Venta</th><th>Cliente</th><th>Motivo</th><th>Fecha</th><th>Total</th><th>Documento</th></tr></thead><tbody>{filteredNotes.map((note) => <tr key={note.code}><td>{note.code}</td><td>{note.saleCode}</td><td>{note.buyerName || '—'}</td><td>{note.reason}</td><td>{formatFechaChile(note.createdAt)}</td><td>{price(note.amount)}</td><td><Link className="no-print" to={`/admin/notas-credito/${encodeURIComponent(note.code)}`}>Ver documento</Link></td></tr>)}{filteredNotes.length === 0 && <tr><td colSpan="7" className="text-center">No hay notas de crédito para este período.</td></tr>}</tbody></table></div>
        <CreditNotesPrintTotals notes={filteredNotes} formatMoney={price} />
      </section>
      <ConfirmDeleteDialog title="Cancelar pedido" confirmText="Sí, cancelar pedido" warning="El pedido quedará cancelado y no podrá confirmarse como pagado." itemName={`pedido ${pendingCancel?.saleCode}`} open={Boolean(pendingCancel)} onCancel={() => setPendingCancel(null)} onConfirm={async () => { await cancel(pendingCancel); setPendingCancel(null); }} />
      {invoice && selectedOrder && <div className="admin-modal-backdrop" role="presentation"><section className="admin-product-modal card" role="dialog" aria-modal="true" aria-labelledby="credit-note-title">
        <div className="card-header"><h2 className="h5 mb-0" id="credit-note-title">Emitir nota de crédito</h2></div>
        <form onSubmit={issueCreditNote}><div className="card-body"><p>Venta {selectedOrder.saleCode}</p><label className="form-label">Motivo<textarea className="form-control mb-3" name="reason" required rows="2" /></label>
          {invoice.items.map((item) => <label className="form-label d-flex justify-content-between gap-3" key={item.id}>{item.title} (compradas: {item.quantity})<input className="form-control form-control-sm return-quantity" aria-label={`Cantidad a devolver de ${item.title}`} type="number" min="0" max={item.quantity} value={returns[item.id] || ''} onChange={(event) => setReturns({ ...returns, [item.id]: event.target.value })} /></label>)}
        </div><div className="card-footer d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" type="button" onClick={() => { setInvoice(null); setSelectedOrder(null); }}>Cerrar</button><button className="btn btn-primary">Emitir nota y reponer stock</button></div></form>
      </section></div>}
      {paymentReviewOrder && <div className="admin-modal-backdrop" role="presentation"><section className="admin-product-modal card" role="dialog" aria-modal="true" aria-labelledby="payment-review-title">
        <div className="card-header"><h2 className="h5 mb-0" id="payment-review-title">Pago recibido · requiere revisión</h2></div>
        <div className="card-body"><p>Pedido <strong>{paymentReviewOrder.saleCode}</strong> · {price(paymentReviewOrder.totalAmount)}</p><p className="text-secondary">No se descontó stock porque la reserva venció y no había unidades disponibles.</p>
          {paymentReviewAction === 'REFUND' && <label className="form-label">Referencia del reembolso realizado<input className="form-control" required value={paymentReviewNote} onChange={(event) => setPaymentReviewNote(event.target.value)} placeholder="ID de operación o comprobante" /></label>}
          {paymentReviewAction === 'APPROVE' && <label className="form-label">Nota de revisión (opcional)<textarea className="form-control" rows="2" value={paymentReviewNote} onChange={(event) => setPaymentReviewNote(event.target.value)} /></label>}
        </div>
        <div className="card-footer d-flex flex-wrap justify-content-end gap-2">
          <button className="btn btn-outline-secondary" type="button" onClick={() => setPaymentReviewOrder(null)}>Cerrar</button>
          {paymentReviewAction ? <><button className="btn btn-outline-secondary" type="button" onClick={() => setPaymentReviewAction('')}>Volver</button><button className={`btn ${paymentReviewAction === 'APPROVE' ? 'btn-success' : 'btn-danger'}`} type="button" onClick={() => resolveReviewedPayment(paymentReviewAction)}>{paymentReviewAction === 'APPROVE' ? 'Aprobar pago y descontar stock' : 'Registrar reembolso realizado'}</button></>
            : <><button className="btn btn-success" type="button" onClick={() => setPaymentReviewAction('APPROVE')}>Aprobar si hay stock</button><button className="btn btn-outline-danger" type="button" onClick={() => setPaymentReviewAction('REFUND')}>Registrar reembolso</button></>}
        </div>
      </section></div>}
    </main>
  );
}

const paymentDefaults = {
  apiKey: '', secretKey: '', environment: 'SANDBOX', businessEmail: '',
  flowEnabled: true, webpayEnabled: true, transbankCommerceCode: '', transbankApiKey: '',
  bankTransferEnabled: false, bankName: '', bankAccountType: '', bankAccountNumber: '',
  bankAccountRut: '', bankAccountHolder: '', receiptEmail: '', bankTransferInstructions: '',
  whatsappEnabled: false, whatsappNumber: '', whatsappMessage: 'Hola, quiero coordinar el pago de mi pedido.',
  mercadoPagoEnabled: false, mercadoPagoPublicKey: '', mercadoPagoAccessToken: '',
  clearApiKey: false, clearSecretKey: false, clearTransbankApiKey: false, clearMercadoPagoAccessToken: false
};

export function PaymentMethodsAdminView() {
  const [form, setForm] = useState(paymentDefaults);
  const [status, setStatus] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi('/admin/payment-settings').then((saved) => {
      setStatus(saved);
      setForm((current) => ({ ...current, ...saved }));
    }).catch((loadError) => setError(loadError.message));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminApi('/admin/payment-settings', { method: 'PUT', body: JSON.stringify(form) });
      const persisted = await adminApi('/admin/payment-settings');
      setStatus(persisted);
      setForm((current) => ({ ...current, ...persisted, apiKey: '', secretKey: '', transbankApiKey: '', mercadoPagoAccessToken: '' }));
      setNotice('Configuración guardada. Las claves secretas se protegen y no vuelven a mostrarse.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const switchField = (field, label, description) => (
    <div className="d-flex justify-content-between align-items-center mb-3">
      <div><strong>{label}</strong><small className="d-block text-secondary">{description}</small></div>
      <div className="form-check form-switch"><input className="form-check-input" role="switch" type="checkbox" checked={Boolean(form[field])} onChange={(event) => setForm({ ...form, [field]: event.target.checked })} /></div>
    </div>
  );
  const inputField = (field, label, props = {}) => (
    <div className="col-md-6"><label className="form-label">{label}</label><input className="form-control" value={form[field] || ''} onChange={(event) => setForm({ ...form, [field]: event.target.value })} {...props} /></div>
  );

  return (
    <main className="admin-page container-fluid">
      <div className="admin-page-heading"><div><span className="text-secondary small">CONFIGURACIÓN</span><h1>Medios de Pago</h1></div></div>
      <Notice error={error} success={notice} />
      <form onSubmit={save}>
        <div className="row g-3">
          <div className="col-12"><section className="card admin-card h-100"><div className="card-body">
            {switchField('flowEnabled', 'Flow.cl', 'Pagos en línea con tarjetas; las claves se guardan cifradas.')}
            <div className="row g-3">
              <div className="col-md-4"><label className="form-label">Entorno</label><select className="form-select" value={form.environment} onChange={(event) => setForm({ ...form, environment: event.target.value })}><option value="SANDBOX">Sandbox</option><option value="PRODUCTION">Producción</option></select></div>
              {inputField('apiKey', 'Flow API Key', { type: 'password', autoComplete: 'new-password', placeholder: status.apiKeyConfigured ? 'Configurada; dejar vacío para conservar' : 'API Key' })}
              {inputField('secretKey', 'Flow Secret Key', { type: 'password', autoComplete: 'new-password', placeholder: status.secretKeyConfigured ? 'Configurada; dejar vacío para conservar' : 'Secret Key' })}
              {inputField('businessEmail', 'Correo del comercio', { type: 'email' })}
            </div>
          </div></section></div>
          <div className="col-lg-6"><section className="card admin-card h-100"><div className="card-body">
            {switchField('webpayEnabled', 'Webpay Plus / Transbank', 'Se mostrará en checkout solo con credenciales válidas.')}
            <div className="row g-3">
              {inputField('transbankCommerceCode', 'Código de comercio', { placeholder: status.transbankConfigured ? `Configurado (${status.transbankCommerceCode})` : 'Código de comercio' })}
              {inputField('transbankApiKey', 'API Key secreta', { type: 'password', autoComplete: 'new-password', placeholder: status.transbankConfigured ? 'Configurada; dejar vacío para conservar' : 'API Key' })}
            </div>
          </div></section></div>
          <div className="col-lg-6"><section className="card admin-card h-100"><div className="card-body">
            {switchField('bankTransferEnabled', 'Transferencia bancaria directa', 'Los pedidos quedan pendientes hasta que se confirme el pago.')}
            <div className="row g-3">
              {inputField('bankName', 'Banco')}
              <div className="col-md-6"><label className="form-label">Tipo de cuenta</label><select className="form-select" value={form.bankAccountType} onChange={(event) => setForm({ ...form, bankAccountType: event.target.value })}><option value="">Seleccionar</option>{['Cuenta Corriente', 'Cuenta Vista', 'Cuenta RUT', 'Cuenta de Ahorro'].map((item) => <option key={item}>{item}</option>)}</select></div>
              {inputField('bankAccountNumber', 'Número de cuenta')}
              {inputField('bankAccountRut', 'RUT titular')}
              {inputField('bankAccountHolder', 'Titular')}
              {inputField('receiptEmail', 'Correo de comprobante', { type: 'email' })}
              <div className="col-12"><label className="form-label">Instrucciones adicionales</label><textarea className="form-control" rows="2" value={form.bankTransferInstructions || ''} onChange={(event) => setForm({ ...form, bankTransferInstructions: event.target.value })} /></div>
            </div>
          </div></section></div>
          <div className="col-lg-6"><section className="card admin-card h-100"><div className="card-body">
            {switchField('whatsappEnabled', 'Pago por WhatsApp', 'El cliente coordina el pago con el equipo de ventas.')}
            <div className="row g-3">{inputField('whatsappNumber', 'Número internacional', { placeholder: '56912345678' })}<div className="col-12"><label className="form-label">Mensaje inicial</label><textarea className="form-control" rows="3" value={form.whatsappMessage || ''} onChange={(event) => setForm({ ...form, whatsappMessage: event.target.value })} /></div></div>
          </div></section></div>
          <div className="col-lg-6"><section className="card admin-card h-100"><div className="card-body">
            {switchField('mercadoPagoEnabled', 'Mercado Pago', 'Requiere Access Token y MERCADOPAGO_WEBHOOK_SECRET configurado en el servidor.')}
            <div className="row g-3">{inputField('mercadoPagoPublicKey', 'Public Key')}{inputField('mercadoPagoAccessToken', 'Access Token', { type: 'password', autoComplete: 'new-password', placeholder: status.mercadoPagoConfigured ? 'Configurado; dejar vacío para conservar' : 'Access Token' })}</div>
          </div></section></div>
        </div>
        <div className="d-flex justify-content-end mt-3"><button className="btn btn-primary px-4" disabled={busy}>{busy ? 'Guardando…' : 'Guardar configuración'}</button></div>
      </form>
    </main>
  );
}
