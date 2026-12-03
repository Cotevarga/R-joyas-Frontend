# Manual de Usuario - R Joyas de Plata

## Acceso a la tienda

Abre la URL publicada de R Joyas de Plata. En desarrollo, el frontend se sirve normalmente en `http://localhost:5173` y el backend en `http://localhost:8080`. La navegación principal contiene Inicio, Catálogo, Descuentos, Blog, Quiénes Somos y Contacto.

## Clientes

### Crear una cuenta o ingresar
1. Selecciona **Ingresar** y luego **Regístrate** para crear una cuenta con nombre, correo, contraseña, RUT y teléfono.
2. El RUT se valida en el navegador antes de enviar el registro.
3. Si Google OAuth está habilitado, puedes continuar con Google desde Ingresar o Registro. Si no está configurado, la tienda sigue funcionando y muestra un aviso.
4. Si olvidaste tu contraseña, usa el enlace de recuperación para contactar al equipo por WhatsApp; el restablecimiento automático no está habilitado.

### Explorar el catálogo
1. Abre **Catálogo**.
2. Escribe nombre, categoría, descripción o SKU en **Buscar joyas...**. Los resultados se actualizan mientras escribes.
3. Elige una categoría en el selector para acotar la lista. También puedes abrir un enlace con `?q=texto`.
4. Selecciona una tarjeta para revisar material, peso, stock, medidas, grabado y precio.
5. Pulsa **Agregar** o configura talla/grabado en el detalle antes de añadir la pieza.

Si una imagen no está disponible, la tienda prueba las rutas locales conocidas y finalmente muestra un placeholder negro y plata.

### Carrito y pago
1. Abre el icono del bolso para revisar el carrito.
2. En cada artículo puedes revisar foto, SKU, talla/grabado, precio unitario y subtotal; usa **−** o **+** para ajustar unidades y **Eliminar** para quitarlo.
3. Pulsa **Ir a pagar**.
4. Completa los datos de contacto y RUT.
5. Selecciona retiro, envío a domicilio o envío por pagar si la tienda lo habilitó.
6. Si eliges despacho, selecciona región y comuna con cobertura disponible.
7. Revisa subtotal, despacho e IVA cuando el desglose esté habilitado y continúa con Flow.
8. En sandbox sin credenciales, confirma la compra de demostración. En producción, completa el pago en la página de Flow.

### Comprobante, contacto y WhatsApp
- El comprobante se abre en `/comprobante/<código-de-venta>` y puede imprimirse con **Imprimir comprobante**.
- Usa Contacto para enviar una consulta o reclamo.
- El botón flotante de WhatsApp inicia una conversación con el equipo.

## Administradores

Inicia sesión con una cuenta cuyo rol sea `ADMIN`. El panel no se muestra a clientes y el backend valida el rol en cada operación.

| Sección | Uso |
|---|---|
| Dashboard y productos | Crear o editar productos, cargar imágenes, gestionar SKU, categoría, costo, precio, descuento, stock, peso, descripción y estado. El costo y el margen son visibles solo para administradores. |
| Ventas y boletas | Revisar órdenes, abrir comprobantes, cancelar órdenes pendientes y preparar devoluciones de ventas pagadas. |
| Usuarios | Crear cuentas, editar datos y rol, activar/desactivar o eliminar. No es posible desactivar ni eliminar la cuenta administradora con la que se está operando. |
| Blog | Mantener título, tema, resumen, contenido, imagen y estado publicado. Los artículos no publicados no aparecen en la parte pública. |
| Quiénes Somos | Editar títulos y párrafos de historia, calidad de Plata 925 y compromiso del equipo. Los cambios se guardan en la base de datos. |
| Envíos e impuestos | Activar/desactivar cobro de envío, IVA y envío por pagar; filtrar comunas por región o texto, fijar tarifa y habilitar cobertura. |
| Configuración Flow | Elegir sandbox o producción y configurar credenciales. Las claves se guardan cifradas y no se vuelven a mostrar. |
| Reportes | Seleccionar fechas o un período predefinido, exportar el libro consolidado `.xlsx` e imprimir secciones individuales o el conjunto. |
| Mensajes y reclamos | Revisar mensajes y cambiar su estado a NUEVO, EN_REVISION o RESUELTO. |

### Emitir una nota de crédito
1. Abre una venta pagada y selecciona **Devolver**.
2. Indica el motivo y la cantidad por cada línea devuelta.
3. Confirma la emisión. El sistema valida cantidades previas, calcula el reembolso y repone el stock.
4. La nota puede abrirse desde la lista administrativa e imprimirse como documento interno.

## Ayuda

Para una consulta de compra, garantía o acceso, usa Contacto o WhatsApp. La página de recuperación de contraseña informa que el restablecimiento automatizado todavía no está habilitado.
