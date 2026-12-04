import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ConfirmDeleteDialog from './ConfirmDeleteDialog.jsx';
import { formatFechaChile } from './lib/dates.js';

const API = import.meta.env.VITE_API_BASE_URL || '/api/v1';

async function editorialApi(path, options = {}) {
  const token = localStorage.getItem('rjoyas_token');
  const isFormData = options.body instanceof FormData;
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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
      // Some error responses have no JSON body.
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

function PageError({ error }) {
  return error ? <div className="alert" role="alert">{error}</div> : null;
}

function EditorialAdminTabs({ active }) {
  return (
    <nav className="nav nav-pills editorial-admin__tabs" aria-label="Administrar contenido editorial">
      <Link className={`nav-link${active === 'blog' ? ' active' : ''}`} aria-current={active === 'blog' ? 'page' : undefined} to="/admin/blog">
        Blog
      </Link>
      <Link className={`nav-link${active === 'about' ? ' active' : ''}`} aria-current={active === 'about' ? 'page' : undefined} to="/admin/quienes-somos">
        Quiénes Somos
      </Link>
    </nav>
  );
}

function ArticleContent({ content }) {
  return content.split(/\n{2,}/).filter(Boolean).map((block, index) => {
    const [firstLine, ...rest] = block.split('\n');
    const heading = firstLine.startsWith('## ') ? firstLine.slice(3) : null;
    const body = heading ? rest.join(' ') : block;
    return (
      <section key={`${index}-${firstLine}`}>
        {heading && <h2>{heading}</h2>}
        {body && <p>{body}</p>}
      </section>
    );
  });
}

export function AboutPage() {
  const [content, setContent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    editorialApi('/content/about').then(setContent).catch((requestError) => setError(requestError.message));
  }, []);

  if (!content && !error) return <main className="editorial-page"><p className="container page">Cargando contenido…</p></main>;
  return (
    <main className="editorial-page">
      <PageError error={error} />
      {content && <>
        <header className="editorial-hero">
          <span className="eyebrow">Oficio, origen y dedicación</span>
          <h1>{content.heroTitle}</h1>
          <p>{content.heroIntro}</p>
        </header>
        <section className="editorial-section editorial-section--light">
          <div className="editorial-copy">
            <span className="editorial-kicker">01 · Tradición chilena</span>
            <h2>{content.historyTitle}</h2>
            <p>{content.historyParagraphOne}</p>
            <p>{content.historyParagraphTwo}</p>
          </div>
          <div className="editorial-mark" aria-hidden="true">925</div>
        </section>
        <section className="editorial-section editorial-section--dark">
          <div className="editorial-mark editorial-mark--light" aria-hidden="true">Ag</div>
          <div className="editorial-copy">
            <span className="editorial-kicker">02 · Material noble</span>
            <h2>{content.qualityTitle}</h2>
            <p>{content.qualityParagraphOne}</p>
            <p>{content.qualityParagraphTwo}</p>
          </div>
        </section>
        <section className="editorial-section editorial-section--light">
          <div className="editorial-copy">
            <span className="editorial-kicker">03 · Nuestra pasión</span>
            <h2>{content.passionTitle}</h2>
            <p>{content.passionParagraphOne}</p>
            <p>{content.passionParagraphTwo}</p>
            <Link className="btn btn-dark btn-silver" to="/catalogo">Descubrir la colección</Link>
          </div>
          <blockquote className="editorial-quote">{content.quote}<span>R Joyas de Plata</span></blockquote>
        </section>
      </>}
    </main>
  );
}

export function BlogPage() {
  const [articles, setArticles] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const categories = [...new Set(articles.map((article) => article.category))];

  useEffect(() => {
    editorialApi('/blog').then(setArticles).catch((requestError) => setError(requestError.message));
  }, []);

  const filtered = useMemo(() => articles.filter((article) =>
    (!category || article.category === category)
    && (!query || `${article.title} ${article.excerpt} ${article.category} ${article.content}`.toLowerCase().includes(query.toLowerCase()))
  ), [articles, category, query]);

  return (
    <main className="container page blog-page">
      <header className="blog-header">
        <span className="eyebrow">El cuaderno de R Joyas</span>
        <h1>Ideas para cuidar lo que brilla</h1>
        <p>Guías sencillas y consejos responsables para disfrutar tus joyas de plata por más tiempo.</p>
      </header>
      <PageError error={error} />
      <div className="filters sticky-filter-bar blog-filters">
        <label className="catalog-search">
          <input className="form-control" aria-label="Buscar artículos" placeholder="Buscar artículos..." value={query} onChange={(event) => setQuery(event.target.value)} />
          <i className="bi bi-search" aria-hidden="true" />
        </label>
        <select className="form-select" aria-label="Filtrar por tema" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Todos los temas</option>
          {categories.map((value) => <option key={value}>{value}</option>)}
        </select>
      </div>
      <section className="blog-grid" aria-label="Artículos">
        {filtered.map((article, index) => (
          <article className={`blog-card${article.slug === 'mitos-limpieza-plata' ? ' blog-card--featured' : ''}`} key={article.slug}>
            {article.imageUrl && <img className="blog-card__image" src={article.imageUrl} alt="" />}
            <span className="editorial-kicker">{article.category} · {String(index + 1).padStart(2, '0')}</span>
            <h2><Link to={`/blog/${article.slug}`}>{article.title}</Link></h2>
            <p>{article.excerpt}</p>
            <Link className="text-link" to={`/blog/${article.slug}`}>Leer artículo <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
        {filtered.length === 0 && !error && <p role="status">No hay artículos para ese filtro.</p>}
      </section>
    </main>
  );
}

export function BlogArticlePage() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    editorialApi(`/blog/${encodeURIComponent(slug)}`).then(setArticle).catch((requestError) => setError(requestError.message));
  }, [slug]);

  if (error) return <main className="container page"><h1>Artículo no encontrado</h1><PageError error={error} /><Link to="/blog">Volver al blog</Link></main>;
  if (!article) return <main className="container page">Cargando artículo…</main>;
  return (
    <main className="container page blog-article">
      <Link className="text-link" to="/blog">← Volver al blog</Link>
      {article.imageUrl && <img className="blog-article__image" src={article.imageUrl} alt="" />}
      <span className="editorial-kicker">{article.category}</span>
      <h1>{article.title}</h1>
      <p className="blog-article__intro">{article.excerpt}</p>
      <ArticleContent content={article.content} />
      <aside className="editorial-note">Si una pieza tiene piedras naturales, perlas, baño o acabado especial, consulta sus cuidados antes de aplicar cualquier producto.</aside>
      <Link className="btn btn-dark btn-silver" to="/catalogo">Ver joyas de Plata 925</Link>
    </main>
  );
}

const emptyAbout = {
  heroTitle: '', heroIntro: '', historyTitle: '', historyParagraphOne: '', historyParagraphTwo: '',
  qualityTitle: '', qualityParagraphOne: '', qualityParagraphTwo: '', passionTitle: '',
  passionParagraphOne: '', passionParagraphTwo: '', quote: ''
};

const aboutFields = [
  ['heroTitle', 'Título principal'],
  ['heroIntro', 'Introducción', true],
  ['historyTitle', 'Título: historia'],
  ['historyParagraphOne', 'Historia: párrafo 1', true],
  ['historyParagraphTwo', 'Historia: párrafo 2', true],
  ['qualityTitle', 'Título: calidad'],
  ['qualityParagraphOne', 'Calidad: párrafo 1', true],
  ['qualityParagraphTwo', 'Calidad: párrafo 2', true],
  ['passionTitle', 'Título: nuestra pasión'],
  ['passionParagraphOne', 'Pasión: párrafo 1', true],
  ['passionParagraphTwo', 'Pasión: párrafo 2', true],
  ['quote', 'Frase destacada']
];

export function AdminAboutPage() {
  const [form, setForm] = useState(emptyAbout);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    editorialApi('/content/about')
      .then((content) => setForm(Object.fromEntries(aboutFields.map(([key]) => [key, content[key] || '']))))
      .catch((requestError) => setError(requestError.message));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await editorialApi('/admin/content/about', { method: 'PUT', body: JSON.stringify(form) });
      setForm(Object.fromEntries(aboutFields.map(([key]) => [key, saved[key] || ''])));
      setNotice('Contenido actualizado.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin editorial-admin">
      <h1>Editar Quiénes Somos</h1>
      <EditorialAdminTabs active="about" />
      <PageError error={error} />
      {notice && <div className="success" role="status">{notice}</div>}
      <form className="admin-form" onSubmit={save}>
        {aboutFields.map(([key, label, multiline]) => (
          <label className={multiline ? 'editorial-admin__wide' : ''} key={key}>
            {label}
            {multiline
              ? <textarea className="form-control" required={key !== 'quote'} rows="4" value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
              : <input className="form-control" required value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />}
          </label>
        ))}
        <button className="btn btn-dark btn-silver" disabled={saving}>{saving ? 'Guardando…' : 'Guardar contenido'}</button>
      </form>
    </main>
  );
}

const emptyPost = { title: '', category: '', excerpt: '', content: '', imageUrl: '', published: false };

export function AdminBlogPage() {
  const [posts, setPosts] = useState([]);
  const [form, setForm] = useState(emptyPost);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = () => editorialApi('/admin/blog').then(setPosts).catch((requestError) => setError(requestError.message));
  useEffect(() => { load(); }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await editorialApi(editing ? `/admin/blog/${editing}` : '/admin/blog', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form)
      });
      setPosts((current) => editing ? current.map((post) => post.id === saved.id ? saved : post) : [saved, ...current]);
      setForm(emptyPost);
      setEditing(null);
      setNotice('Artículo guardado.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const edit = (post) => {
    setEditing(post.id);
    setForm({ title: post.title, category: post.category, excerpt: post.excerpt, content: post.content, imageUrl: post.imageUrl || '', published: post.published });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await editorialApi(`/admin/blog/${pendingDelete.id}`, { method: 'DELETE' });
      setPosts((current) => current.filter((item) => item.id !== pendingDelete.id));
      setNotice('Artículo eliminado.');
    } catch (requestError) {
      setError(requestError.message);
    }
    setPendingDelete(null);
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const data = new FormData();
      data.append('image', file);
      const result = await editorialApi('/admin/media/images', { method: 'POST', body: data });
      setForm((current) => ({ ...current, imageUrl: result.imageUrl }));
      setNotice('Imagen subida.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      event.target.value = '';
    }
  };

  return (
    <main className="admin editorial-admin">
      <h1>Gestión del Blog</h1>
      <EditorialAdminTabs active="blog" />
      <PageError error={error} />
      {notice && <div className="success" role="status">{notice}</div>}
      <form className="admin-form" onSubmit={save}>
        <h2>{editing ? 'Editar artículo' : 'Nuevo artículo'}</h2>
        <label>Título<input className="form-control" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Tema<input className="form-control" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
        <label className="editorial-admin__wide">Resumen<textarea className="form-control" required rows="3" value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} /></label>
        <label className="editorial-admin__wide">Contenido<textarea className="form-control" required rows="10" value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} /></label>
        <label className="editorial-admin__wide">URL de imagen<input className="form-control" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} /></label>
        <label className="editorial-admin__wide">Subir imagen<input className="form-control form-control-sm" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} /></label>
        <div className="form-check form-switch"><input className="form-check-input" id="blog-published" type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /><label className="form-check-label" htmlFor="blog-published">Publicado</label></div>
        <button className="btn btn-dark btn-silver" disabled={saving}>{saving ? 'Guardando…' : editing ? 'Actualizar artículo' : 'Crear artículo'}</button>
        {editing && <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => { setEditing(null); setForm(emptyPost); }}>Cancelar edición</button>}
      </form>
      <div className="table-responsive">
        <table><thead><tr><th>Título</th><th>Tema</th><th>Publicado</th><th>Actualizado</th><th>Acciones</th></tr></thead>
          <tbody>{posts.map((post) => <tr key={post.id}><td>{post.title}</td><td>{post.category}</td><td>{post.published ? 'Sí' : 'No'}</td><td>{formatFechaChile(post.updatedAt)}</td><td><button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => edit(post)}>Editar</button><button className="btn btn-outline-danger btn-sm" type="button" onClick={() => setPendingDelete(post)}>Eliminar</button></td></tr>)}</tbody>
        </table>
      </div>
      <ConfirmDeleteDialog itemName={`el artículo "${pendingDelete?.title}"`} open={Boolean(pendingDelete)} onCancel={() => setPendingDelete(null)} onConfirm={remove} />
    </main>
  );
}
