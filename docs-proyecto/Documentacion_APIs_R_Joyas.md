# Documentación de APIs - R Joyas de Plata

Base local: `http://localhost:8080/api/v1`. Los ejemplos omiten campos opcionales cuando no son necesarios. Los endpoints administrativos requieren `Authorization: Bearer <JWT>` con rol `ADMIN`; los endpoints públicos no requieren Authorization.

## Respuestas de error

Los errores de negocio tienen esta forma:

```json
{"error":"BAD_REQUEST","status":400,"message":"Descripción del error","timestamp":"2026-01-01T10:00:00Z"}
```

`400` indica entrada no válida; `401`/`403`, autenticación o permisos; `404`, recurso inexistente; `409`, conflicto de estado o datos relacionados. El refresco de sesión es una excepción: actualmente devuelve `501 Not Implemented`.

## Autenticación

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `POST /auth/register` | Público | `{"name":"Ana","email":"ana@example.cl","password":"ClaveSegura123","phone":"+56912345678","rut":"123456785"}` | `200` `{"accessToken":"<JWT>","user":{"id":12,"name":"Ana","email":"ana@example.cl","role":"customer"}}`; establece cookie `rjoyas_access`. | `400`, `409` |
| `POST /auth/login` | Público | `{"email":"ana@example.cl","password":"ClaveSegura123"}` | `200` mismo sobre de sesión y cookie HTTP-only. | `400`, `404` por credenciales/cuenta no existente o desactivada |
| `POST /auth/google` | Público, credencial Google | `{"credential":"<Google ID token>"}` | `200` mismo sobre de sesión y cookie HTTP-only. | `400`, `409` |
| `POST /auth/logout` | Público | Sin cuerpo | `204`; expira la cookie `rjoyas_access`. | - |
| `POST /auth/refresh` | Público | Sin cuerpo | `501`; refresh token no implementado. | `501` |

## Catálogo público y administración de productos

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `GET /products` | Público | - | `200` array de `ProductPublicDTO`, sin costos ni márgenes. | `500` |
| `GET /products/recommendations` | Público | - | `200` array de productos con stock. | `500` |
| `GET /products/{slug}` | Público | `slug` de ruta | `200` `{"id":1,"sku":"A001","slug":"argolla-plata","title":"Argolla","price":15990,"discountPercent":0,"stock":4,"imageUrl":"/uploads/fotos/A001.jpg"}` | `404` |
| `GET /admin/products` | ADMIN | - | `200` array de `ProductAdminDTO`, incluye costo, utilidad y margen. | `403` |
| `POST /admin/products` | ADMIN | `{"sku":"A900","title":"Aro nuevo","category":"Aros","costPrice":5000,"price":12990,"discountPercent":0,"stock":5,"weightGrams":2.4,"status":"Activo","imageUrl":"/uploads/fotos/A900.jpg","description":"Plata 925"}` | `201` objeto administrativo del producto. | `400`, `403`, `409` |
| `PUT /admin/products/{id}` | ADMIN | Mismo formato de creación; incluye campos editables. | `200` producto actualizado. | `400`, `403`, `404`, `409` |
| `DELETE /admin/products/{id}` | ADMIN | `id` de ruta | `204` sin cuerpo. | `403`, `404`, `409` |

## Blog y Quiénes Somos

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `GET /blog` | Público | - | `200` lista solo artículos publicados: `{"slug":"cuidados-diarios-plata-925","title":"Cuidados diarios...","category":"Cuidado diario","excerpt":"...","content":"..."}` | `500` |
| `GET /blog/{slug}` | Público | `slug` de ruta | `200` artículo publicado completo. | `404` |
| `GET /content/about` | Público | - | `200` objeto con título, introducción y párrafos editoriales. | `404` |
| `GET /admin/blog` | ADMIN | - | `200` todos los artículos, publicados o borrador. | `403` |
| `POST /admin/blog` | ADMIN | `{"title":"Guía de cuidado","category":"Limpieza","excerpt":"Resumen","content":"## Paso uno\\nTexto","imageUrl":null,"published":true}` | `201` `BlogView` con `id` y `slug` generado. | `400`, `403`, `409` |
| `PUT /admin/blog/{id}` | ADMIN | Campos del artículo; `slug` opcional. | `200` artículo actualizado. | `400`, `403`, `404`, `409` |
| `DELETE /admin/blog/{id}` | ADMIN | `id` de ruta | `204` sin cuerpo. | `403`, `404` |
| `PUT /admin/content/about` | ADMIN | Objeto `AboutRequest` con `heroTitle`, `heroIntro`, títulos y párrafos de historia, calidad, pasión y `quote`. | `200` `AboutView` persistido. | `400`, `403`, `404` |

## Carrito, pagos, pedidos y notas de crédito

El carrito vive en `localStorage`; no existe un endpoint REST `/cart`. Al crear una orden, el backend vuelve a validar producto, precio, stock, despacho e impuestos.

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `POST /payments/flow/create` | Público | `{"buyerName":"Ana","buyerEmail":"ana@example.cl","buyerPhone":"+56912345678","shippingAddress":"Calle 1","buyerRut":"123456785","region":"Metropolitana de Santiago","commune":"Santiago","deliveryMethod":"DESPACHO","items":[{"productId":1,"quantity":1,"selectedSize":"M","engravingText":null}]}` | `200` `{"saleCode":"RJ-...","flowToken":"...","totalAmount":15990,"redirectUrl":"...","demoMode":false}`. | `400`, `409`, `500` |
| `POST /payments/flow/confirm?token={token}` | Público, llamada Flow | Token de pago en query | `200` sin cuerpo después de verificar el estado en Flow y confirmar la orden. | `400`, `409` |
| `GET /payments/flow/return?token={token}` | Público, retorno Flow | Token en query | `302` hacia `/comprobante/{saleCode}` tras confirmar pago. | `400`, `409` |
| `GET /orders/{saleCode}/invoice` | Público con código | `saleCode` de ruta | `200` `InvoiceView`, con líneas, entrega, impuesto, total y estado. | `404` |
| `GET /admin/orders?status=pagada` | ADMIN | Query opcional `status` | `200` lista `AdminOrderView`. | `403` |
| `PATCH /admin/orders/{saleCode}/cancel` | ADMIN | Código de venta | `200` orden cancelada si estaba pendiente de pago. | `403`, `404`, `409` |
| `GET /admin/credit-notes` | ADMIN | - | `200` lista de notas y líneas. | `403` |
| `GET /admin/credit-notes/{code}` | ADMIN | Código de nota | `200` detalle de nota. | `403`, `404` |
| `POST /admin/orders/{saleCode}/credit-notes` | ADMIN | `{"reason":"Devolución","items":[{"orderItemId":20,"quantity":1}]}` | `200` nota emitida; devuelve cantidad a stock. | `400`, `403`, `404`, `409` |

## Logística, contacto y usuarios

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `GET /logistics/config` | Público | - | `200` configuración de switches y tarifas de comunas. | `500` |
| `GET /admin/logistics` | ADMIN | - | `200` configuración completa para administración. | `403` |
| `PUT /admin/logistics/config` | ADMIN | `{"shippingEnabled":true,"vatEnabled":true,"vatRatePercent":19,"payOnReceiptEnabled":false}` | `200` configuración guardada. | `400`, `403` |
| `PUT /admin/logistics/rates/{id}` | ADMIN | `{"shippingCost":3990,"enabled":true}` | `200` tarifa actualizada. | `400`, `403`, `404` |
| `POST /contact-messages` | Público | `{"name":"Ana","email":"ana@example.cl","phone":"+56912345678","type":"consulta","message":"Consulta"}` | `201` `MessageView` con estado `NUEVO`. | `400` |
| `GET /admin/contact-messages` | ADMIN | - | `200` lista ordenada de mensajes. | `403` |
| `PATCH /admin/contact-messages/{id}?status=RESUELTO` | ADMIN | ID de ruta y estado en query | `200` mensaje actualizado. | `400`, `403`, `404` |
| `GET /admin/users` | ADMIN | - | `200` usuarios; no expone hashes de contraseña. | `403` |
| `POST /admin/users` | ADMIN | `{"name":"Ana","email":"ana@example.cl","password":"ClaveSegura123","role":"customer","rut":"123456785","phone":"+56912345678","active":true}` | `201` usuario sin hash de contraseña. | `400`, `403`, `409` |
| `PUT /admin/users/{id}` | ADMIN | Mismos campos; `password` opcional y `active` habilita/deshabilita. | `200` usuario actualizado. | `400`, `403`, `404`, `409` |
| `DELETE /admin/users/{id}` | ADMIN | ID de ruta | `204` sin cuerpo. | `403`, `404`, `409` |

## Archivos, Flow y reportes administrativos

| Método y URL | Auth | Request | Éxito y respuesta | Errores |
|---|---|---|---|---|
| `POST /admin/media/images` | ADMIN | `multipart/form-data`, campo `image` | `200` `{"imageUrl":"/uploads/fotos/<nombre>","storage":"local"}` o URL Cloudinary. | `400`, `403`, `500` |
| `GET /admin/payment-settings` | ADMIN | - | `200` estado de configuración; nunca devuelve claves. | `403` |
| `PUT /admin/payment-settings` | ADMIN | `{"apiKey":"...","secretKey":"...","environment":"SANDBOX","businessEmail":"ventas@example.cl","bankAccountDetails":"","clearApiKey":false,"clearSecretKey":false}` | `200` configuración sin secretos. | `400`, `403`, `500` |
| `GET /admin/reports/export.xlsx?from=2026-01-01&to=2026-12-31` | ADMIN | Fechas ISO opcionales | `200` archivo `reporte-r-joyas.xlsx` con cuatro hojas. | `400`, `403`, `500` |
| `GET /admin/reports/sales.xlsx` | ADMIN | - | `200` archivo `reporte-ventas.xlsx`. | `403`, `500` |

## Notas de integración

- JSON usa Jackson y los request/response principales son records Java inmutables.
- El backend usa `/api/v1`; en desarrollo Vite proxifica `/api` y `/uploads` a `localhost:8080`.
- No se declara endpoint de refresh funcional, API REST de carrito, webhook de actualización asíncrona separado ni actuator.
