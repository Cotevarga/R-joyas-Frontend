# R Joyas de Plata — Frontend

Aplicación React + Vite para la tienda R Joyas de Plata. El catálogo consume el backend Spring Boot y conserva las fotografías de productos en `public/uploads/fotos` como respaldo estático.

## Requisitos

- Node.js 24+
- El backend en ejecución para las funciones conectadas a la tienda

## Desarrollo

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Vite inicia en `http://localhost:5173`. Configure `VITE_API_BASE_URL` en `.env`; el valor de desarrollo predeterminado usa `/api/v1` y el proxy de Vite.

## Verificación y producción

```powershell
npm test
npm run build
```

En el workspace combinado, el build sincroniza las fotografías desde `../r-joyas-backend/Fotos`; al clonar este repositorio por separado usa las copias incluidas en `public/uploads/fotos`. En Vercel, configure `VITE_API_BASE_URL` con la URL pública del backend, incluyendo `/api/v1`. `vercel.json` mantiene el fallback de React Router para rutas como `/catalogo` y `/admin`.

El panel de Ventas incluye el POS de mostrador (efectivo/transferencia) y la revisión de pagos tardíos. El Dashboard e Inventario permite ajustar existencias con motivo y consultar el kardex; todas las ventas y devoluciones enlazadas al backend generan movimientos automáticamente.

## Variables de entorno

Revise `.env.example` para la URL del API, Google OAuth, WhatsApp y el nombre del vendedor. No publique el archivo `.env`.
