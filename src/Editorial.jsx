import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

const articles = [
  {
    slug: 'cuidados-diarios-plata-925',
    category: 'Cuidado diario',
    title: 'Cuidados diarios de tus joyas de Plata 925',
    excerpt: 'Pequeños hábitos ayudan a proteger el brillo y el acabado de cada pieza.',
    sections: [
      ['Guárdalas por separado', 'Usa bolsas individuales herméticas o un joyero forrado para reducir el contacto con el aire y evitar rayas entre piezas. Asegúrate de que estén limpias y secas antes de guardarlas.'],
      ['Evita el contacto con químicos', 'Ponte las joyas después del perfume y las cremas. Retíralas antes de usar cloro, productos de limpieza o de entrar a piscinas y aguas termales.'],
      ['Después de usarlas', 'Pásales suavemente un paño limpio y seco. La humedad, el sudor y algunos productos cosméticos pueden acelerar el oscurecimiento natural de la plata.']
    ]
  },
  {
    slug: 'limpieza-segura-en-casa',
    category: 'Limpieza',
    title: 'Limpieza paso a paso en casa',
    excerpt: 'Una rutina sencilla y suave para recuperar el aspecto de tus piezas.',
    sections: [
      ['1. Prepara una solución suave', 'Mezcla agua tibia con unas gotas de jabón neutro. No uses agua hirviendo ni mezclas caseras ácidas.'],
      ['2. Limpia sin frotar con fuerza', 'Usa un cepillo de cerdas ultra suaves para retirar residuos, especialmente en uniones. Si la joya tiene piedras, perlas o un acabado especial, consulta antes con un profesional.'],
      ['3. Enjuaga y seca', 'Enjuaga con agua limpia y seca de inmediato con un paño de microfibra suave. No guardes la pieza mientras esté húmeda.']
    ]
  },
  {
    slug: 'productos-profesionales-para-plata',
    category: 'Productos',
    title: 'Paños y productos profesionales de limpieza',
    excerpt: 'Elige productos formulados para plata y sigue siempre sus indicaciones.',
    sections: [
      ['Paños lustradores', 'Los paños impregnados para plata son prácticos para retirar opacidad superficial. Úsalos con movimientos suaves y sin aplicar presión excesiva.'],
      ['Líquidos limpiaplata', 'Utiliza únicamente líquidos certificados para joyería y respeta el tiempo indicado por el fabricante. Si la etiqueta permite inmersión, hazla breve (por ejemplo, 5–10 segundos), enjuaga bien y seca inmediatamente.'],
      ['Cuándo evitar inmersiones', 'No sumerjas piezas envejecidas, rodinadas, pegadas o con piedras naturales y perlas salvo que el fabricante lo autorice. Un limpiador abrasivo puede dañar engastes y acabados.']
    ]
  },
  {
    slug: 'mitos-limpieza-plata',
    category: 'Mitos y realidad',
    title: 'Mitos vs. realidad sobre limpiar joyas',
    excerpt: 'Tres consejos populares que conviene revisar antes de probarlos en casa.',
    sections: [
      ['Mito: “Limpiar con pasta de dientes”', 'Falso y potencialmente dañino. Muchas pastas contienen abrasivos que pueden rayar microscópicamente la superficie y quitarle brillo a la plata.'],
      ['Mito: “Bicarbonato con limón o vinagre directo”', 'Precaución. Las mezclas ácidas y abrasivas pueden afectar engastes, piedras, perlas o acabados rodinados. No son un método universal ni controlado.'],
      ['Mito: “La plata pura no se oscurece”', 'Falso. La plata 925 puede oscurecerse al reaccionar con compuestos de azufre del ambiente o con condiciones de uso. El cambio es natural, pero no demuestra por sí solo la autenticidad; para eso se requiere una evaluación adecuada.']
    ]
  }
];

export function AboutPage() {
  return (
    <main className="editorial-page">
      <header className="editorial-hero">
        <span className="eyebrow">Oficio, origen y dedicación</span>
        <h1>La belleza de la plata, hecha para acompañarte</h1>
        <p>R Joyas de Plata reúne tradición, diseño y atención cercana en piezas pensadas para momentos que permanecen.</p>
      </header>
      <section className="editorial-section editorial-section--light">
        <div className="editorial-copy">
          <span className="editorial-kicker">01 · Tradición chilena</span>
          <h2>Una historia trabajada a mano</h2>
          <p>La platería forma parte de distintas tradiciones de Chile: desde la reconocida orfebrería mapuche y los oficios desarrollados durante la época colonial, hasta la minería y la artesanía contemporáneas. Cada etapa ha aportado técnicas, símbolos y una relación especial con el metal.</p>
          <p>En R Joyas valoramos esa herencia y seleccionamos piezas de Plata Nacional Ley 925, elaboradas para acercar la belleza de la plata a la vida cotidiana.</p>
        </div>
        <div className="editorial-mark" aria-hidden="true">925</div>
      </section>
      <section className="editorial-section editorial-section--dark">
        <div className="editorial-mark editorial-mark--light" aria-hidden="true">Ag</div>
        <div className="editorial-copy">
          <span className="editorial-kicker">02 · Material noble</span>
          <h2>La calidad de la Plata 925</h2>
          <p>La ley 925 contiene 92,5% de plata pura y 7,5% de otros metales que aportan resistencia para el uso diario. Es una combinación apreciada por su brillo, durabilidad y facilidad de cuidado.</p>
          <p>La plata puede oscurecerse naturalmente y recuperar su lustre con una limpieza adecuada. Suele ser bien tolerada, aunque la sensibilidad depende de cada persona y de la aleación de cada pieza; si tu piel reacciona a ciertos metales, consúltanos antes de elegir.</p>
        </div>
      </section>
      <section className="editorial-section editorial-section--light">
        <div className="editorial-copy">
          <span className="editorial-kicker">03 · Nuestra pasión</span>
          <h2>El mejor regalo es elegir con sentido</h2>
          <p>Rodrigo González y el equipo de R Joyas de Plata creen que una joya puede guardar una historia. Por eso seleccionamos piezas auténticas, accesibles y significativas para celebrar cumpleaños, aniversarios, nuevos comienzos y esos momentos que merecen quedarse.</p>
          <p>Nos mueve ofrecer atención cercana, orientación honesta y una garantía real según las condiciones de compra. Queremos que cada persona encuentre una pieza que disfrute hoy y conserve con cariño.</p>
          <Link className="btn-silver" to="/catalogo">Descubrir la colección</Link>
        </div>
        <blockquote className="editorial-quote">“El mejor regalo”<span>R Joyas de Plata</span></blockquote>
      </section>
    </main>
  );
}

export function BlogPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const categories = [...new Set(articles.map(article => article.category))];
  const filtered = useMemo(() => articles.filter(article =>
    (!category || article.category === category)
    && (!query || `${article.title} ${article.excerpt} ${article.category} ${article.sections.flat().join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  ), [category, query]);

  return (
    <main className="container page blog-page">
      <header className="blog-header">
        <span className="eyebrow">El cuaderno de R Joyas</span>
        <h1>Ideas para cuidar lo que brilla</h1>
        <p>Guías sencillas y consejos responsables para disfrutar tus joyas de plata por más tiempo.</p>
      </header>
      <div className="filters blog-filters">
        <input aria-label="Buscar artículos" placeholder="Buscar artículos" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Filtrar por tema" value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Todos los temas</option>
          {categories.map(value => <option key={value}>{value}</option>)}
        </select>
      </div>
      <section className="blog-grid" aria-label="Artículos">
        {filtered.map((article, index) => (
          <article className={`blog-card${article.slug === 'mitos-limpieza-plata' ? ' blog-card--featured' : ''}`} key={article.slug}>
            <span className="editorial-kicker">{article.category} · 0{index + 1}</span>
            <h2><Link to={`/blog/${article.slug}`}>{article.title}</Link></h2>
            <p>{article.excerpt}</p>
            <Link className="text-link" to={`/blog/${article.slug}`}>Leer artículo <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
        {filtered.length === 0 && <p role="status">No hay artículos para ese filtro.</p>}
      </section>
    </main>
  );
}

export function BlogArticlePage() {
  const { slug } = useParams();
  const article = articles.find(item => item.slug === slug);
  if (!article) return <main className="container page"><h1>Artículo no encontrado</h1><Link to="/blog">Volver al blog</Link></main>;
  return (
    <main className="container page blog-article">
      <Link className="text-link" to="/blog">← Volver al blog</Link>
      <span className="editorial-kicker">{article.category}</span>
      <h1>{article.title}</h1>
      <p className="blog-article__intro">{article.excerpt}</p>
      {article.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
      <aside className="editorial-note">Si una pieza tiene piedras naturales, perlas, baño o acabado especial, consulta sus cuidados antes de aplicar cualquier producto.</aside>
      <Link className="btn-silver" to="/catalogo">Ver joyas de Plata 925</Link>
    </main>
  );
}
