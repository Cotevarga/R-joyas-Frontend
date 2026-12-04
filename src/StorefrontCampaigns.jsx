import { useEffect, useState } from 'react';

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

const defaultSlide = {
  title: 'El mejor regalo',
  subtitle: 'Joyas para acompañar tus momentos especiales.',
  imageUrl: '/uploads/fotos/A001.jpg',
  buttonText: 'Descubrir la colección',
  targetUrl: '/catalogo'
};

export function HeroCarousel() {
  const [slides, setSlides] = useState([defaultSlide]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    request('/hero-slides')
      .then((items) => {
        if (items?.length) setSlides(items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % slides.length), 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const move = (offset) => setActive((index) => (index + offset + slides.length) % slides.length);
  const slide = slides[active] || defaultSlide;

  return (
    <section className="hero hero-carousel" aria-label="Colecciones destacadas">
      {slides.map((item, index) => (
        <div
          className={`hero-slide${index === active ? ' is-active' : ''}`}
          key={item.id || `${item.title}-${index}`}
          style={{ backgroundImage: `linear-gradient(90deg, rgb(15 14 15 / 68%), rgb(15 14 15 / 14%)), url("${item.imageUrl || defaultSlide.imageUrl}")` }}
          aria-hidden={index !== active}
        />
      ))}
      <div className="hero-copy" key={slide.id || slide.title}>
        <span className="eyebrow">Plata 925 · R Joyas</span>
        <h1>{slide.title}</h1>
        <p>{slide.subtitle}</p>
        <a className="btn-burgundy" href={slide.targetUrl || '/catalogo'}>{slide.buttonText || 'Ver colección'}</a>
      </div>
      {slides.length > 1 && <>
        <button className="hero-arrow hero-arrow--previous" type="button" aria-label="Imagen anterior" onClick={() => move(-1)}>‹</button>
        <button className="hero-arrow hero-arrow--next" type="button" aria-label="Imagen siguiente" onClick={() => move(1)}>›</button>
        <div className="hero-dots" aria-label="Seleccionar imagen">
          {slides.map((item, index) => (
            <button type="button" key={item.id || index} aria-label={`Mostrar imagen ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)} />
          ))}
        </div>
      </>}
    </section>
  );
}

export function PromoModal() {
  const [promo, setPromo] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem('rjoyas_promo_dismissed') === 'true') return;
    request('/promo-modal')
      .then((result) => {
        if (result?.active) {
          setPromo(result);
          setVisible(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!visible || !promo) return null;
  const close = () => {
    sessionStorage.setItem('rjoyas_promo_dismissed', 'true');
    setVisible(false);
  };

  return (
    <div className="promo-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section className="promo-modal" role="dialog" aria-modal="true" aria-labelledby="promo-title">
        <button className="promo-close" type="button" aria-label="Cerrar promoción" onClick={close}>×</button>
        {promo.imageUrl && <img src={promo.imageUrl} alt="" />}
        <div className="promo-modal__copy">
          <span className="editorial-kicker">Una invitación especial</span>
          <h2 id="promo-title">{promo.title}</h2>
          <p>{promo.description}</p>
          <a className="btn-burgundy" href={promo.targetUrl} onClick={close}>{promo.buttonText}</a>
        </div>
      </section>
    </div>
  );
}

const blankSlide = { title: '', subtitle: '', imageUrl: '', buttonText: 'Ver colección', targetUrl: '/catalogo', sortOrder: 0, active: true };
const blankPromo = { active: false, title: '', description: '', imageUrl: '', buttonText: 'Descubrir', targetUrl: '/catalogo' };

export function CampaignAdmin({ type }) {
  const isHero = type === 'hero';
  const [slides, setSlides] = useState([]);
  const [slide, setSlide] = useState(blankSlide);
  const [editingId, setEditingId] = useState(null);
  const [promo, setPromo] = useState(blankPromo);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (isHero) setSlides(await request('/admin/hero-slides'));
    else setPromo({ ...blankPromo, ...(await request('/admin/promo-modal') || {}) });
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, [isHero]);

  const upload = async (event, update) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const body = new FormData();
      body.append('image', file);
      const result = await request('/admin/media/images', { method: 'POST', body });
      update((value) => ({ ...value, imageUrl: result.imageUrl }));
      setNotice('Imagen subida correctamente.');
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
      if (editingId) await request(`/admin/hero-slides/${editingId}`, { method: 'PUT', body: JSON.stringify(slide) });
      else await request('/admin/hero-slides', { method: 'POST', body: JSON.stringify(slide) });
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

  const deleteSlide = async (id) => {
    setError('');
    try {
      await request(`/admin/hero-slides/${id}`, { method: 'DELETE' });
      await load();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const moveSlide = async (index, offset) => {
    const reordered = [...slides];
    const destination = index + offset;
    if (destination < 0 || destination >= reordered.length) return;
    [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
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
      setPromo(await request('/admin/promo-modal', { method: 'PUT', body: JSON.stringify(promo) }));
      setNotice('Promoción guardada.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin campaign-admin">
      <h1>{isHero ? 'Carrusel de inicio' : 'Ventana promocional'}</h1>
      {error && <div className="alert" role="alert">{error}</div>}
      {notice && <div className="success" role="status">{notice}</div>}
      {isHero ? <>
        <form className="admin-form" onSubmit={saveSlide}>
          <h2>{editingId ? 'Editar slide' : 'Nuevo slide'}</h2>
          <input required placeholder="Título editorial" value={slide.title} onChange={(event) => setSlide({ ...slide, title: event.target.value })} />
          <input placeholder="Subtítulo" value={slide.subtitle} onChange={(event) => setSlide({ ...slide, subtitle: event.target.value })} />
          <input required placeholder="URL de imagen" value={slide.imageUrl} onChange={(event) => setSlide({ ...slide, imageUrl: event.target.value })} />
          <label>Subir imagen <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => upload(event, setSlide)} /></label>
          <input required placeholder="Texto del botón" value={slide.buttonText} onChange={(event) => setSlide({ ...slide, buttonText: event.target.value })} />
          <input required placeholder="Enlace destino" value={slide.targetUrl} onChange={(event) => setSlide({ ...slide, targetUrl: event.target.value })} />
          <label><input type="checkbox" checked={slide.active} onChange={(event) => setSlide({ ...slide, active: event.target.checked })} /> Publicado</label>
          <button className="btn-burgundy" disabled={busy}>{busy ? 'Guardando…' : 'Guardar slide'}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setSlide(blankSlide); }}>Cancelar edición</button>}
        </form>
        <div className="campaign-list">
          {slides.map((item, index) => (
            <article key={item.id}>
              <img src={item.imageUrl} alt="" />
              <div><strong>{item.title}</strong><p>{item.subtitle}</p><small>{item.active ? 'Publicado' : 'Oculto'}</small></div>
              <button type="button" onClick={() => moveSlide(index, -1)} aria-label={`Subir ${item.title}`}>↑</button>
              <button type="button" onClick={() => moveSlide(index, 1)} aria-label={`Bajar ${item.title}`}>↓</button>
              <button type="button" onClick={() => { setEditingId(item.id); setSlide(item); }}>Editar</button>
              <button type="button" onClick={() => deleteSlide(item.id)}>Eliminar</button>
            </article>
          ))}
        </div>
      </> : (
        <form className="admin-form" onSubmit={savePromo}>
          <h2>Contenido del pop-up</h2>
          <label><input type="checkbox" checked={promo.active} onChange={(event) => setPromo({ ...promo, active: event.target.checked })} /> Mostrar promoción</label>
          <input required placeholder="Título" value={promo.title} onChange={(event) => setPromo({ ...promo, title: event.target.value })} />
          <textarea placeholder="Descripción" value={promo.description} onChange={(event) => setPromo({ ...promo, description: event.target.value })} />
          <input placeholder="URL de imagen" value={promo.imageUrl || ''} onChange={(event) => setPromo({ ...promo, imageUrl: event.target.value })} />
          <label>Subir imagen <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => upload(event, setPromo)} /></label>
          <input required placeholder="Texto del botón" value={promo.buttonText} onChange={(event) => setPromo({ ...promo, buttonText: event.target.value })} />
          <input required placeholder="Enlace destino" value={promo.targetUrl} onChange={(event) => setPromo({ ...promo, targetUrl: event.target.value })} />
          <button className="btn-burgundy" disabled={busy}>{busy ? 'Guardando…' : 'Guardar promoción'}</button>
        </form>
      )}
    </main>
  );
}
