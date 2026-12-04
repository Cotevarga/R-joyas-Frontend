import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './styles.css'
import './luxury.css'
import './brand.css'
import './google-auth.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import App from './App.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import { GoogleOAuthProvider } from '@react-oauth/google'

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
const validClientId = /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId);
const application = (
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {validClientId ? <GoogleOAuthProvider clientId={clientId}>{application}</GoogleOAuthProvider> : application}
  </StrictMode>,
)
