import { Link } from 'react-router-dom';
import './brand.css';

export default function BrandLogo({ className = '', variant = 'light' }) {
  const dark = variant === 'dark';
  return (
    <Link
      className={`brand-logo${dark ? ' brand-logo--dark' : ''} ${className}`.trim()}
      to="/"
      aria-label="R Joyas de Plata, Plata 925 por Rodrigo González"
    >
      {dark ? (
        <img className="brand-logo__dark-image" src="/logo-dark.png" alt="R Joyas de Plata" />
      ) : (
        <>
          <span className="brand-logo__watermark" aria-hidden="true">R</span>
          <span className="brand-logo__name">Joyas de Plata</span>
          <span className="brand-logo__caption">Plata 925 • Rodrigo González</span>
        </>
      )}
    </Link>
  );
}
