import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import './google-auth.css';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
const validClientId = /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId);

export default function GoogleAuthOption({ onCredential }) {
  const [message, setMessage] = useState('');

  return (
    <div className="google-auth">
      <div className="google-auth__divider"><span>o continúa con</span></div>
      {validClientId ? (
        <GoogleLogin
          onSuccess={response => {
            if (response.credential) onCredential(response.credential);
            else setMessage('Google no entregó un token de acceso.');
          }}
          onError={() => setMessage('No se pudo completar el acceso con Google. Verifica que este dominio esté autorizado en Google Cloud y que VITE_GOOGLE_CLIENT_ID corresponda al backend.')}
          text="continue_with"
          shape="rectangular"
          width="100%"
        />
      ) : (
        <button
          className="google-auth__fallback"
          type="button"
          onClick={() => setMessage('Configura VITE_GOOGLE_CLIENT_ID en .env para habilitar Google.')}
        >
          <span aria-hidden="true" className="google-auth__g">G</span>
          Continuar con Google
        </button>
      )}
      {message && <p className="google-auth__message" role="status">{message}</p>}
    </div>
  );
}
