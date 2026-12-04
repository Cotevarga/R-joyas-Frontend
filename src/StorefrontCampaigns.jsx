import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDeleteDialog from './ConfirmDeleteDialog.jsx';

const API = import.meta.env.VITE_API_BASE_URL || '/api/v1';

async function request(path, options = {}) {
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
    let message = 'No se pudo completar la solicitud.';
    try {
      message = (await response.json()).message || message;
    } catch {
      // Some responses have no JSON body.
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

const destination = (item) => item.buttonUrl || item.targetUrl || '';
const hasCopy = (...values) => values.some((value) => typeof value === 'string' && value.trim());
const categoryDestinations = [
  { value: '/catalogo', label: 'Catálogo completo' },
  { value: '/catalogo?categoria=Aros', label: 'Aros' },
  { value: '/catalogo?categoria=Pulsera', label: 'Pulseras' },
  { value: '/catalogo?categoria=Collar', label: 'Collares' },
  { value: '/catalogo?categoria=Dijes', label: 'Dijes' }
];
const selectedCategoryDestination = (item) => {
  const url = destination(item);
  return categoryDestinations.some((option) => option.value === url) ? url : '';
};

export function HeroCarousel() {
  const [slides, setSlides] = useState([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    request('/hero-slides')
      .then((items) => {
        const availableSlides = (Array.isArray(items) ? items : []).filter((item) => item.active !== false && item.imageUrl);
        setSlides(availableSlides);
        setActive(0);
      })
      .catch(() => setSlides([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (slides.length < 2 || slides[active]?.mediaType === 'VIDEO') return undefined;
    const timer = window.setTimeout(() => setActive((index) => (index + 1) % slides.length), 5000);
    return () => window.clearTimeout(timer);
  }, [active, slides]);

  const move = (offset) => setActive((index) => (index + offset + slides.length) % slides.length);
  if (loading) return <div className="hero-skeleton" role="status" aria-label="Cargando campañas" />;
  if (slides.length === 0) return null;
  const slide = slides[active];
  const slideHasCopy = hasCopy(slide.title, slide.subtitle);
  const slideUrl = destination(slide);

  return (
    <section className="hero hero-carousel" aria-label="Colecciones destacadas">
      {slides.map((item, index) => {
        const itemHasCopy = hasCopy(item.title, item.subtitle);
        const itemUrl = destination(item);
        const isVideo = item.mediaType === 'VIDEO';
        const style = isVideo
          ? {}
          : { backgroundImage: `${itemHasCopy ? 'linear-gradient(90deg, rgb(15 14 15 / 68%), rgb(15 14 15 / 14%)), ' : ''}url("${item.imageUrl}")` };
        const props = {
          className: `hero-slide${index === active ? ' is-active' : ''}${itemUrl ? ' hero-slide--link' : ''}${itemHasCopy ? ' hero-slide--copy' : ''}${isVideo ? ' hero-slide--video' : ''}`,
          style,
          'aria-hidden': index !== active,
          tabIndex: index === active ? 0 : -1
        };

        const image = <img className="hero-slide__image" src={item.imageUrl} alt="" onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = '/placeholder-jewel.svg';
        }} />;
        const media = isVideo
          ? index === active && <video className="hero-slide__video" src={item.imageUrl} autoPlay muted loop={slides.length === 1} playsInline aria-hidden="true" onEnded={() => { if (slides.length > 1) move(1); }} />
          : image;
        return itemUrl
          ? <a {...props} key={item.id || `${item.title || 'slide'}-${index}`} href={itemUrl} aria-label={`Abrir campaña ${index + 1}`}>{media}</a>
          : <div {...props} key={item.id || `${item.title || 'slide'}-${index}`}>{media}</div>;
      })}
      {slideHasCopy && (
        <div className="hero-copy" key={slide.id || slide.title || active}>
          <span className="eyebrow">Plata 925 · R Joyas</span>
          {slide.title?.trim() && <h1>{slide.title}</h1>}
          {slide.subtitle?.trim() && <p>{slide.subtitle}</p>}
          {slide.buttonText?.trim() && slideUrl && (
            <a className="btn btn-primary btn-burgundy" href={slideUrl}>{slide.buttonText}</a>
          )}
        </div>
      )}
      {slides.length > 1 && <>
        <button className="btn btn-outline-light btn-sm hero-arrow hero-arrow--previous" type="button" aria-label="Imagen anterior" onClick={() => move(-1)}>‹</button>
        <button className="btn btn-outline-light btn-sm hero-arrow hero-arrow--next" type="button" aria-label="Imagen siguiente" onClick={() => move(1)}>›</button>
        <div className="hero-dots" aria-label="Seleccionar imagen">
          {slides.map((item, index) => (
            <button className="btn hero-dot" type="button" key={item.id || index} aria-label={`Mostrar imagen ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)} />
          ))}
        </div>
      </>}
    </section>
  );
}

export function PromoModal() {
  const [promos, setPromos] = useState([]);
  const [promo, setPromo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    request('/promo-modal')
      .then((result) => {
        const activePromos = (Array.isArray(result) ? result : result ? [result] : [])
          .filter((item) => item.active && item.imageUrl);
        setPromos(activePromos);
        setPromo(activePromos.find((item) => !sessionStorage.getItem(`rjoyas_promo_dismissed:${item.id}`)) || null);
      })
      .catch(() => setPromos([]))
      .finally(() => setLoading(false));
  }, []);

  const close = () => {
    if (promo?.id != null) sessionStorage.setItem(`rjoyas_promo_dismissed:${promo.id}`, 'true');
    setPromo(promos.find((item) => item.id !== promo?.id && !sessionStorage.getItem(`rjoyas_promo_dismissed:${item.id}`)) || null);
  };

  if (loading || !promo) return null;

  const title = promo.title?.trim();
  const subtitle = promo.subtitle?.trim();
  const description = promo.description?.trim();
  const isVideo = promo.mediaType === 'VIDEO';
  const url = destination(promo);
  const showCopy = hasCopy(title, subtitle) || (isVideo && Boolean(url));
  const image = <img src={promo.imageUrl} alt={title || subtitle || 'Promoción de R Joyas'} onError={(event) => {
    event.currentTarget.onerror = null;
    event.currentTarget.src = '/placeholder-jewel.svg';
  }} />;
  const media = isVideo
    ? <video className="promo-modal__video" src={promo.imageUrl} autoPlay muted loop playsInline controls aria-label={title || subtitle || 'Video promocional de R Joyas'} />
    : image;
  const labelId = title ? 'promo-title' : undefined;

  return (
    <div className="promo-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section
        className={`promo-modal${showCopy ? '' : ' promo-modal--image-only'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        aria-label={labelId ? undefined : 'Promoción'}
      >
        <button className="btn-close promo-close" type="button" aria-label="Cerrar promoción" onClick={close} />
        {url && !isVideo ? (
          <a className="promo-modal__image-link" href={url} onClick={close}>{image}</a>
        ) : media}
        {showCopy && (
          <div className="promo-modal__copy">
            {title && <h2 id={labelId}>{title}</h2>}
            {subtitle && <p className="promo-modal__subtitle">{subtitle}</p>}
            {description && <p>{description}</p>}
            {url && (promo.buttonText?.trim() || isVideo) && (
              <a className="btn btn-primary btn-burgundy" href={url} onClick={close}>{promo.buttonText?.trim() || 'Ver promoción'}</a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

const blankSlide = { title: '', subtitle: '', imageUrl: '', mediaType: 'IMAGE', buttonText: '', buttonUrl: '', targetUrl: '', sortOrder: 0, active: true };
const blankPromo = { active: false, title: '', subtitle: '', description: '', imageUrl: '', mediaType: 'IMAGE', buttonText: '', buttonUrl: '', targetUrl: '' };

export function CampaignAdmin({ type }) {
  const isHero = type === 'hero';
  const [slides, setSlides] = useState([]);
  const [slide, setSlide] = useState(blankSlide);
  const [editingId, setEditingId] = useState(null);
  const [promos, setPromos] = useState([]);
  const [promo, setPromo] = useState(blankPromo);
  const [editingPromoId, setEditingPromoId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    if (isHero) setSlides(await request('/admin/hero-slides'));
    else setPromos(await request('/admin/promo-modal'));
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, [isHero]);

  const upload = async (event, update) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const isVideo = file.type.startsWith('video/');
      const body = new FormData();
      body.append(isVideo ? 'video' : 'image', file);
      const result = await request(`/admin/media/${isVideo ? 'videos' : 'images'}`, { method: 'POST', body });
      update((value) => ({
        ...value,
        imageUrl: isVideo ? result.videoUrl : result.imageUrl,
        mediaType: isVideo ? 'VIDEO' : 'IMAGE'
      }));
      setNotice(`${isVideo ? 'Video' : 'Imagen'} subida correctamente.`);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      event.target.value = '';
    }
  };

  const saveSlide = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = { ...slide, targetUrl: slide.buttonUrl || slide.targetUrl, buttonUrl: slide.buttonUrl || slide.targetUrl };
      if (editingId) await request(`/admin/hero-slides/${editingId}`, { method: 'PUT', body: JSON.stringify(data) });
      else await request('/admin/hero-slides', { method: 'POST', body: JSON.stringify(data) });
      setSlide(blankSlide);
      setEditingId(null);
      setNotice('Slide guardado.');
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteSlide = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await request(`/admin/hero-slides/${pendingDelete.id}`, { method: 'DELETE' });
      setNotice('Slide eliminado.');
      await load();
    } catch (deleteError) {
      setError(deleteError.message);
    }
    setPendingDelete(null);
  };

  const moveSlide = async (index, offset) => {
    const reordered = [...slides];
    const destinationIndex = index + offset;
    if (destinationIndex < 0 || destinationIndex >= reordered.length) return;
    [reordered[index], reordered[destinationIndex]] = [reordered[destinationIndex], reordered[index]];
    try {
      const saved = await request('/admin/hero-slides/reorder', {
        method: 'PUT',
        body: JSON.stringify(reordered.map((item) => item.id))
      });
      setSlides(saved);
    } catch (reorderError) {
      setError(reorderError.message);
    }
  };

  const savePromo = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = { ...promo, targetUrl: promo.buttonUrl || promo.targetUrl, buttonUrl: promo.buttonUrl || promo.targetUrl };
      if (editingPromoId) {
        await request(`/admin/promo-modal/${editingPromoId}`, { method: 'PUT', body: JSON.stringify(data) });
      } else {
        await request('/admin/promo-modal', { method: 'POST', body: JSON.stringify(data) });
      }
      setPromo(blankPromo);
      setEditingPromoId(null);
      setNotice('Ventana promocional guardada.');
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const togglePromo = async (item) => {
    setError('');
    setNotice('');
    try {
      await request(`/admin/promo-modal/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...item, active: !item.active, buttonUrl: destination(item), targetUrl: destination(item) })
      });
      await load();
    } catch (toggleError) {
      setError(toggleError.message);
    }
  };

  const deletePromo = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await request(`/admin/promo-modal/${pendingDelete.id}`, { method: 'DELETE' });
      if (editingPromoId === pendingDelete.id) {
        setEditingPromoId(null);
        setPromo(blankPromo);
      }
      setNotice('Ventana promocional eliminada.');
      await load();
    } catch (deleteError) {
      setError(deleteError.message);
    }
    setPendingDelete(null);
  };

  const startPromoEdit = (item) => {
    setEditingPromoId(item.id);
    setPromo({ ...blankPromo, ...item, buttonUrl: destination(item), targetUrl: destination(item) });
  };

  const cancelPromoEdit = () => {
    setEditingPromoId(null);
    setPromo(blankPromo);
  };

  return (
    <main className="admin campaign-admin">
      <div className="admin-page-heading">
        <h1>{isHero ? 'Carrusel de inicio' : 'Ventanas promocionales'}</h1>
        {!isHero && (
          <button className="btn btn-primary" type="button" onClick={cancelPromoEdit}>
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />Nueva ventana
          </button>
        )}
      </div>
      <nav className="nav nav-pills campaign-admin__tabs" aria-label="Administrar banners y ventanas flotantes">
        <Link className={`nav-link${isHero ? ' active' : ''}`} aria-current={isHero ? 'page' : undefined} to="/admin/hero-slides">
          Carrusel de banners
        </Link>
        <Link className={`nav-link${!isHero ? ' active' : ''}`} aria-current={!isHero ? 'page' : undefined} to="/admin/promo-modal">
          Ventanas flotantes
        </Link>
      </nav>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {isHero ? <>
        <form className="card admin-form campaign-form" onSubmit={saveSlide}>
          <h2>{editingId ? 'Editar slide' : 'Nuevo slide'}</h2>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Título (opcional)<input className="form-control form-control-sm" placeholder="Título editorial" value={slide.title || ''} onChange={(event) => setSlide({ ...slide, title: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Subtítulo (opcional)<input className="form-control form-control-sm" placeholder="Subtítulo" value={slide.subtitle || ''} onChange={(event) => setSlide({ ...slide, subtitle: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">URL de imagen o video<input className="form-control form-control-sm" required placeholder="https://... o /uploads/..." value={slide.imageUrl || ''} onChange={(event) => setSlide({ ...slide, imageUrl: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Tipo de medio<select className="form-select form-select-sm" value={slide.mediaType || 'IMAGE'} onChange={(event) => setSlide({ ...slide, mediaType: event.target.value })}><option value="IMAGE">Imagen</option><option value="VIDEO">Video</option></select></label></div>
            <div className="col-md-6"><label className="form-label">Subir imagen o video<input className="form-control form-control-sm" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={(event) => upload(event, setSlide)} /></label></div>
            <div className="col-md-6"><label className="form-label">Texto del botón (opcional)<input className="form-control form-control-sm" placeholder="Texto del botón" value={slide.buttonText || ''} onChange={(event) => setSlide({ ...slide, buttonText: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Sección de destino<select className="form-select form-select-sm" value={selectedCategoryDestination(slide)} onChange={(event) => setSlide({ ...slide, buttonUrl: event.target.value, targetUrl: event.target.value })}><option value="">Selecciona una sección</option>{categoryDestinations.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
            <div className="col-md-6"><label className="form-label">URL específica de producto o artículo (opcional)<input className="form-control form-control-sm" placeholder="/joyas/slug o URL externa" value={selectedCategoryDestination(slide) ? '' : destination(slide)} onChange={(event) => setSlide({ ...slide, buttonUrl: event.target.value, targetUrl: event.target.value })} /></label></div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3">
            <div className="form-check form-switch"><input className="form-check-input" id="hero-slide-active" type="checkbox" checked={slide.active} onChange={(event) => setSlide({ ...slide, active: event.target.checked })} /><label className="form-check-label" htmlFor="hero-slide-active">Activa / Publicada</label></div>
            <div className="d-flex gap-2 ms-auto">
              {editingId && <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => { setEditingId(null); setSlide(blankSlide); }}>Cancelar</button>}
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar slide'}</button>
            </div>
          </div>
        </form>
        <div className="campaign-list">
          {slides.map((item, index) => (
            <article className="campaign-card" key={item.id}>
              {item.mediaType === 'VIDEO' ? <video src={item.imageUrl} muted controls playsInline /> : <img src={item.imageUrl} alt="" onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = '/placeholder-jewel.svg';
              }} />}
              <div className="campaign-card__copy"><strong>{item.title || 'Slide sin título'}</strong><p>{item.subtitle || 'Imagen sin texto superpuesto'}</p><small>{item.active ? 'Publicada' : 'Oculta'}</small></div>
              <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => moveSlide(index, -1)} aria-label={`Subir ${item.title || 'slide'}`}><i className="bi bi-arrow-up" /></button>
              <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => moveSlide(index, 1)} aria-label={`Bajar ${item.title || 'slide'}`}><i className="bi bi-arrow-down" /></button>
              <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => { setEditingId(item.id); setSlide({ ...blankSlide, ...item, buttonUrl: destination(item), targetUrl: destination(item) }); }}>Editar</button>
              <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => setPendingDelete({ ...item, type: 'slide', name: item.title || `slide ${item.id}` })}>Eliminar</button>
            </article>
          ))}
        </div>
      </> : <>
        <form className="card admin-form campaign-form" onSubmit={savePromo}>
          <h2>{editingPromoId ? 'Editar ventana' : 'Nueva ventana promocional'}</h2>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Título (opcional)<input className="form-control form-control-sm" placeholder="Título" value={promo.title || ''} onChange={(event) => setPromo({ ...promo, title: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Subtítulo (opcional)<input className="form-control form-control-sm" placeholder="Subtítulo" value={promo.subtitle || ''} onChange={(event) => setPromo({ ...promo, subtitle: event.target.value })} /></label></div>
            <div className="col-12"><label className="form-label">Descripción (opcional)<textarea className="form-control form-control-sm" rows="2" placeholder="Descripción" value={promo.description || ''} onChange={(event) => setPromo({ ...promo, description: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">URL de imagen o video<input className="form-control form-control-sm" required placeholder="https://... o /uploads/..." value={promo.imageUrl || ''} onChange={(event) => setPromo({ ...promo, imageUrl: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Tipo de medio<select className="form-select form-select-sm" value={promo.mediaType || 'IMAGE'} onChange={(event) => setPromo({ ...promo, mediaType: event.target.value })}><option value="IMAGE">Imagen</option><option value="VIDEO">Video</option></select></label></div>
            <div className="col-md-6"><label className="form-label">Subir imagen o video<input className="form-control form-control-sm" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={(event) => upload(event, setPromo)} /></label></div>
            <div className="col-md-6"><label className="form-label">Texto del botón (opcional)<input className="form-control form-control-sm" placeholder="Texto del botón" value={promo.buttonText || ''} onChange={(event) => setPromo({ ...promo, buttonText: event.target.value })} /></label></div>
            <div className="col-md-6"><label className="form-label">Sección de destino<select className="form-select form-select-sm" value={selectedCategoryDestination(promo)} onChange={(event) => setPromo({ ...promo, buttonUrl: event.target.value, targetUrl: event.target.value })}><option value="">Selecciona una sección</option>{categoryDestinations.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
            <div className="col-md-6"><label className="form-label">URL específica de producto o artículo (opcional)<input className="form-control form-control-sm" placeholder="/joyas/slug o URL externa" value={selectedCategoryDestination(promo) ? '' : destination(promo)} onChange={(event) => setPromo({ ...promo, buttonUrl: event.target.value, targetUrl: event.target.value })} /></label></div>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3">
            <div className="form-check form-switch"><input className="form-check-input" id="promo-active" type="checkbox" checked={promo.active} onChange={(event) => setPromo({ ...promo, active: event.target.checked })} /><label className="form-check-label" htmlFor="promo-active">Activa / Publicada</label></div>
            <div className="d-flex gap-2 ms-auto">
              {editingPromoId && <button className="btn btn-outline-secondary btn-sm" type="button" onClick={cancelPromoEdit}>Cancelar</button>}
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : editingPromoId ? 'Guardar cambios' : 'Crear ventana'}</button>
            </div>
          </div>
        </form>
        <section className="card admin-card mt-4">
          <div className="card-header"><h2 className="h5 mb-0">Ventanas guardadas</h2></div>
          <div className="campaign-list card-body">
            {promos.map((item) => (
              <article className="campaign-card campaign-card--promo" key={item.id}>
                {item.mediaType === 'VIDEO' ? <video src={item.imageUrl} muted controls playsInline /> : <img src={item.imageUrl} alt="" onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = '/placeholder-jewel.svg';
                }} />}
                <div className="campaign-card__copy"><strong>{item.title || item.subtitle || 'Promoción sin título'}</strong><p>{item.description || 'Sin descripción'}</p><small>ID {item.id} · {item.active ? 'Publicada' : 'Pausada'}</small></div>
                <div className="form-check form-switch">
                  <input className="form-check-input" id={`promo-enabled-${item.id}`} type="checkbox" checked={item.active} onChange={() => togglePromo(item)} />
                  <label className="form-check-label" htmlFor={`promo-enabled-${item.id}`}>{item.active ? 'Activa' : 'Inactiva'}</label>
                </div>
                <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => startPromoEdit(item)}>Editar</button>
                <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => setPendingDelete({ ...item, type: 'promo', name: item.title || `ventana promocional ${item.id}` })}>Eliminar</button>
              </article>
            ))}
            {promos.length === 0 && <p className="mb-0 text-secondary">Aún no hay ventanas promocionales.</p>}
          </div>
        </section>
      </>}
      <ConfirmDeleteDialog itemName={pendingDelete?.name} open={Boolean(pendingDelete)} onCancel={() => setPendingDelete(null)} onConfirm={pendingDelete?.type === 'slide' ? deleteSlide : deletePromo} />
    </main>
  );
}
