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
3. Elige una categoría en el selector para acotar la lista. También puedes abrir enlaces con `?q=texto` o `?categoria=Aros`; las categorías admitidas son `Aros`, `Pulsera`, `Collar` y `Dijes`.
4. Selecciona una tarjeta para revisar material, peso, stock, medidas, grabado y precio.
5. Pulsa **Agregar** o configura talla/grabado en el detalle antes de añadir la pieza.

Si una imagen no está disponible, la tienda prueba las rutas locales conocidas y finalmente muestra un placeholder negro y plata.

Los banners y las ventanas promocionales pueden enlazar directamente a una sección del catálogo. Al abrir una URL como `/catalogo?categoria=Pulsera`, el catálogo queda filtrado por esa categoría.

### Carrito y pago
1. Abre el icono del bolso para revisar el carrito.
2. En cada artículo puedes revisar foto, SKU, talla/grabado, precio unitario y subtotal; usa **−** o **+** para ajustar unidades y **Eliminar** para quitarlo.
3. Pulsa **Ir a pagar**.
4. Completa los datos de contacto y RUT.
5. Selecciona retiro, envío a domicilio o envío por pagar si la tienda lo habilitó.
6. Si eliges despacho, selecciona región y comuna con cobertura disponible.
7. Revisa subtotal, despacho e IVA cuando el desglose esté habilitado y elige uno de los medios de pago disponibles: Flow, Webpay, Mercado Pago, transferencia o WhatsApp.
8. Sigue las instrucciones del medio elegido. En sandbox, Flow permite confirmar una compra de demostración; en transferencia o WhatsApp, espera la confirmación de la tienda.

Las órdenes pendientes reservan el stock por 15 minutos. Si la reserva vence antes de completar el pago, la disponibilidad se vuelve a validar al recibir la confirmación.

### Comprobante, contacto y WhatsApp
- Las ventas nuevas reciben un código corto, por ejemplo `RJ-000123`, para compartir con el equipo. El comprobante se abre mediante un enlace privado distinto al código y puede imprimirse con **Imprimir comprobante**. No compartas ese enlace públicamente; los enlaces anteriores siguen funcionando.
- Usa Contacto para enviar una consulta o reclamo.
- El botón flotante de WhatsApp inicia una conversación con el equipo.

## Administradores

Inicia sesión con una cuenta cuyo rol sea `ADMIN`. El panel no se muestra a clientes y el backend valida el rol en cada operación.

| Sección | Uso |
|---|---|
| Dashboard e inventario | Crear o editar productos, cargar imágenes, gestionar SKU, categoría, costo, precio, descuento, stock, peso, descripción y estado. El costo y el margen son visibles solo para administradores. |
| Ventas, boletas y notas de crédito | Registrar ventas de mostrador con el POS, revisar órdenes y comprobantes, confirmar pagos manuales, cancelar órdenes pendientes y emitir devoluciones parciales o totales de ventas pagadas. |
| Clientes y usuarios | Consultar clientes y administrar cuentas, datos y roles. No es posible desactivar ni eliminar la cuenta administradora con la que se está operando. |
| Banners y ventanas flotantes | Administrar el carrusel de inicio y múltiples ventanas promocionales con imágenes o videos MP4 o WebM de hasta 100 MB. Los videos se reproducen silenciados; en el carrusel se muestra el video completo antes de avanzar, o se repite si es el único elemento. Las ventanas promocionales reproducen el video en bucle. |
| Blog y Quiénes Somos | Mantener artículos publicados y editar títulos y párrafos de historia, calidad de Plata 925 y compromiso del equipo. |
| Mensajes y reclamos | Revisar mensajes y cambiar su estado a NUEVO, EN_REVISION o RESUELTO. |
| Envíos e impuestos | Activar/desactivar cobro de envío, IVA y envío por pagar; filtrar comunas por región o texto, fijar tarifa y habilitar cobertura. |
| Medios de pago | Habilitar o deshabilitar los medios disponibles y configurar los datos requeridos por cada proveedor. Las claves se guardan protegidas y no se vuelven a mostrar. |
| Reportes | Seleccionar fechas o un período predefinido, exportar el libro consolidado `.xlsx` e imprimir secciones individuales o el conjunto. |

Los reportes impresos y exportados incluyen los totales de cada sección: ventas pagadas y canceladas, montos brutos y cancelados, notas de crédito y reembolsos, usuarios registrados, productos y unidades en stock. El inventario refleja el stock actual, independientemente de las fechas seleccionadas; su valorización usa el costo registrado e indica cuántos productos no tienen costo. El monto bruto pagado incluye ventas devueltas con nota de crédito y no descuenta reembolsos, que se muestran por separado. Los demás totales respetan los filtros del reporte.

### Administrar banners y ventanas promocionales
1. En el panel, abre **Banners y Ventanas Flotantes** y elige la pestaña **Carrusel de banners** o **Ventanas flotantes**.
2. Crea una campaña o selecciona **Editar** en una existente. Sube una imagen o indica su URL; la imagen es el único contenido obligatorio.
3. El título, subtítulo, descripción y texto del botón son opcionales. Si título y subtítulo están vacíos, la tienda muestra la imagen sin caja de texto ni degradado. En celulares, los banners y las imágenes de las ventanas se ajustan conservando sus proporciones para evitar recortes.
4. En **Sección de destino**, selecciona el catálogo completo o una categoría: Aros, Pulseras, Collares o Dijes. Para un producto o artículo específico, usa **URL específica de producto o artículo**, por ejemplo `/joyas/slug`.
5. Si la campaña tiene destino, al hacer clic en la imagen se abre ese enlace. El botón solo aparece cuando tiene texto y un destino configurado.
6. Activa **Activa / Publicada** para mostrar la campaña. Las ventanas flotantes se administran individualmente y al cerrar una ventana no vuelve a mostrarse durante esa sesión del navegador.

### Emitir una nota de crédito
1. Abre una venta pagada y selecciona **Devolver**.
2. Indica el motivo y la cantidad por cada línea devuelta.
3. Confirma la emisión. El sistema valida cantidades previas, calcula el reembolso y repone el stock.
4. La nota puede abrirse desde la lista administrativa e imprimirse como documento interno.

## Ayuda

Para una consulta de compra, garantía o acceso, usa Contacto o WhatsApp. La página de recuperación de contraseña informa que el restablecimiento automatizado todavía no está habilitado.
