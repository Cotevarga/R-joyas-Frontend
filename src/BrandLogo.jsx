import { Link } from 'react-router-dom';
import './brand.css';

export default function BrandLogo({ className = '' }) {
  return (
    <Link
      className={`brand-logo ${className}`.trim()}
      to="/"
      aria-label="R Joyas de Plata, Plata 925 por Rodrigo González"
    >
      <span className="brand-logo__watermark" aria-hidden="true">R</span>
      <span className="brand-logo__name">Joyas de Plata</span>
      <span className="brand-logo__caption">Plata 925 • Rodrigo González</span>
    </Link>
  );
}
