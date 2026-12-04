# Especificación de Requisitos de Software - R Joyas de Plata

## 1. Introducción

### 1.1 Propósito
Este documento especifica los requisitos verificables de la tienda R Joyas de Plata para clientes, visitantes y administradores.

### 1.2 Alcance
La solución permite descubrir joyas de Plata 925, mantener un carrito local, iniciar pagos con Flow, administrar catálogo, campañas promocionales, pedidos, logística, usuarios y contenido editorial. La aplicación se compone de un frontend React y una API Spring Boot respaldada por una base relacional.

### 1.3 Actores
| Actor | Descripción |
|---|---|
| Invitado | Navega el catálogo, consulta contenido editorial y envía mensajes. |
| Cliente | Se registra o inicia sesión, gestiona su carrito y compra con Flow. |
| Administrador | Administra catálogo, campañas, usuarios, pedidos, notas de crédito, tarifas, impuestos, pagos y contenido. |

### 1.4 Definiciones
- SKU: identificador de inventario del producto.
- Plata 925: aleación con 92,5% de plata y 7,5% de otros metales.
- Nota de crédito: documento interno de devolución parcial o total; no es una factura tributaria electrónica.
- Envío por pagar: el comprador paga el transporte directamente al courier.

## 2. Descripción general

La interfaz pública incluye Inicio, Catálogo, Descuentos, Blog, Quiénes Somos, Contacto, detalle de producto, carrito, checkout y comprobante. El panel administrativo requiere rol `ADMIN`. El carrito se mantiene en `localStorage`; el backend vuelve a validar precios, cobertura y stock al crear la orden.

## 3. Requisitos funcionales

| ID | Requisito |
|---|---|
| RF-01 | El sistema presentará el catálogo público con nombre, SKU, categoría, precio, descuento, stock e imagen, sin costo ni margen. |
| RF-02 | El visitante podrá filtrar el catálogo por texto y categoría; la búsqueda incluirá nombre, categoría, descripción y SKU. |
| RF-03 | El sistema mantendrá compatibilidad con enlaces al catálogo que incluyan `?q=...` y filtrará la categoría indicada en `?categoria=...`. |
| RF-04 | El visitante podrá abrir el detalle de una joya y ver material, peso, medidas, stock e información de grabado cuando corresponda. |
| RF-05 | El sistema probará la URL de imagen del producto y las extensiones locales conocidas antes de mostrar el placeholder. |
| RF-06 | El cliente podrá registrarse con correo, contraseña, RUT y teléfono; el backend almacenará la contraseña con BCrypt. |
| RF-07 | El cliente podrá iniciar sesión con correo y contraseña o validar una credencial Google cuando OAuth esté configurado. |
| RF-08 | El sistema emitirá un JWT de acceso de duración limitada y rechazará tokens expirados, usuarios inexistentes o cuentas desactivadas. |
| RF-09 | El cierre de sesión eliminará el token de acceso del cliente y limpiará la cookie HTTP-only. |
| RF-10 | El carrito permitirá agregar productos y variantes, actualizar cantidades, quitar artículos y calcular subtotales y total. |
| RF-11 | El checkout validará el RUT y requerirá un método de entrega antes de crear una orden. |
| RF-12 | El administrador podrá habilitar o deshabilitar cobro de envío, desglose de IVA y envío por pagar. |
| RF-13 | El administrador podrá modificar precio y cobertura de cada comuna; la configuración inicial registra las comunas con tarifa cero y cobertura desactivada. |
| RF-14 | El checkout ofrecerá retiro, despacho pagado o envío por pagar cuando la configuración y cobertura lo permitan. |
| RF-15 | El backend recalculará los precios desde catálogo y validará stock con bloqueo transaccional antes de aceptar la orden. |
| RF-16 | El sistema creará una sesión Flow firmada con HMAC-SHA256 cuando existan credenciales; en sandbox podrá usar el flujo de demostración. |
| RF-17 | El sistema verificará pagos aprobados con el proveedor correspondiente y descontará stock transaccionalmente solo después de confirmar el pago. |
| RF-18 | Las ventas nuevas tendrán un código corto basado en el identificador de la orden y un enlace privado distinto para consultar el comprobante; la numeración puede tener saltos y los enlaces antiguos seguirán funcionando. El administrador podrá consultar por código de venta. El comprobante mostrará artículos, cantidades, descuentos, despacho e IVA cuando aplique. |
| RF-19 | El administrador podrá cancelar órdenes pendientes de pago. |
| RF-20 | El administrador podrá emitir notas de crédito parciales o totales para ventas pagadas; el stock devuelto se repondrá y la venta quedará marcada como devuelta cuando todas las líneas se restituyan. |
| RF-21 | El administrador podrá crear, editar, activar, desactivar y eliminar productos, incluidos costo, precio, descuento, stock, peso, descripción y foto. |
| RF-22 | El administrador podrá listar, crear, editar roles y datos, activar o desactivar y eliminar usuarios; no podrá eliminarse ni desactivarse a sí mismo. |
| RF-23 | El visitante podrá leer el Blog y Quiénes Somos desde contenido persistido; el administrador podrá mantener ambos contenidos desde el panel. |
| RF-24 | El visitante podrá enviar una consulta o reclamo; el administrador podrá revisar y cambiar su estado. |
| RF-25 | El administrador podrá filtrar información por fecha, descargar reportes Excel de ventas, clientes, catálogo y mensajes, e imprimir reportes. |
| RF-26 | El administrador podrá crear, editar, activar, desactivar, reordenar y eliminar slides del carrusel y múltiples ventanas promocionales. |
| RF-27 | Las campañas requerirán una imagen o video (`mediaType` IMAGE o VIDEO); título, subtítulo, descripción y texto de botón serán opcionales. Los videos MP4/WebM se reproducirán silenciados y en línea. El carrusel avanzará al terminar cada video y repetirá un video único; las ventanas promocionales reproducirán los videos en bucle. Si el título y el subtítulo están vacíos, el medio se mostrará sin texto superpuesto ni degradado. |
| RF-28 | El administrador podrá asignar a una campaña el catálogo completo o una categoría (`Aros`, `Pulsera`, `Collar`, `Dijes`), o indicar una URL personalizada. Si existe destino, la imagen completa será clickeable; el botón solo se mostrará cuando tenga texto. |
| RF-29 | Cada ventana promocional podrá activarse o pausarse por separado; la tienda mostrará las activas y recordará por sesión el cierre de cada ventana según su ID. |
| RF-30 | Al iniciar, el sistema importará el catálogo base si no hay productos y agregará por SKU los productos del maestro que falten, sin sobrescribir los existentes. Para los nuevos registros usará costo y peso promedio de `Joyas.xlsx`, su precio de venta y las unidades marcadas como disponibles. |

## 4. Requisitos no funcionales

| ID | Requisito |
|---|---|
| RNF-01 | Las rutas administrativas requerirán autorización JWT y rol `ADMIN`; el backend será la fuente de verdad del rol y estado activo. |
| RNF-02 | Las contraseñas se almacenarán como hashes BCrypt; las credenciales Flow persistidas se cifrarán con AES-GCM. |
| RNF-03 | El tráfico de producción deberá usar HTTPS en el hosting o proxy de terminación TLS. |
| RNF-04 | Las operaciones de stock, devoluciones y órdenes mantendrán consistencia mediante transacciones y bloqueos de fila. |
| RNF-05 | La interfaz deberá ser utilizable en resoluciones móviles y de escritorio. |
| RNF-06 | Los filtros de catálogo y Blog actualizarán resultados sin recargar la página. |
| RNF-07 | La carga pública del frontend no dependerá de que Google OAuth esté configurado. |
| RNF-08 | Los errores de negocio usarán respuestas HTTP explícitas con `error`, `status`, `message` y `timestamp`. |
| RNF-09 | El esquema se mantendrá con Hibernate; las pruebas backend usarán H2 y la configuración productiva puede usar MariaDB. |
| RNF-10 | La compilación de producción del frontend y la suite de pruebas backend y frontend deberán terminar sin fallos. |

## 5. Reglas de negocio

1. Los precios del catálogo son los precios finales que se presentan al comprador. Cuando el desglose de IVA está habilitado se calcula el neto separando el impuesto desde el total; cuando está deshabilitado no se presenta el desglose.
2. El retiro tiene costo de despacho cero. El envío pagado usa la tarifa de comuna solo cuando la cobertura está habilitada. El envío por pagar tiene costo cero cobrado por la tienda y exige cobertura.
3. La tarifa y la cobertura provienen de configuración administrable; el navegador no puede imponer un importe confiable.
4. El precio y descuento se recalculan en el backend. Las solicitudes con cantidad inferior a uno, producto inexistente o stock insuficiente se rechazan.
5. Cada orden pendiente reserva sus unidades durante 15 minutos sin descontar el stock físico. Al confirmar un pago aprobado, el backend valida la reserva y descuenta el stock una sola vez. Al vencer el plazo, la reserva se libera; un pago tardío se acepta solo si aún hay stock disponible y, si no, queda para revisión manual.
6. La devolución no puede superar la cantidad comprada menos devoluciones previas. Una nota de crédito repone el stock de las líneas devueltas.
7. El acceso a costos, márgenes y funciones de administración requiere rol `ADMIN`.
8. La desactivación de un usuario invalida el uso de sus JWT existentes en solicitudes posteriores.
9. El endpoint de refresco existe, pero actualmente devuelve HTTP 501; no hay refresh token implementado.

## 6. Modelo entidad-relación

El modelo persistente incluye catálogo, campañas (slides y ventanas promocionales), cuentas, pedidos, detalle de pedido, logística, pagos, mensajes y contenido editorial.

<!-- mermaid-checked: every attribute is `<type> <name> [<key>] ["<description>"]` with at most one of PK/FK/UK, no \n in descriptions, no {} in descriptions, every relationship label is double-quoted -->
```mermaid
erDiagram
    PurchaseOrder ||--o{ OrderLine : "contains"
    Product ||--o{ OrderLine : "sold as"
    PurchaseOrder ||--o{ CreditNote : "may receive"
    CreditNote ||--o{ CreditNoteLine : "contains"
    OrderLine ||--o{ CreditNoteLine : "returned from"
    User {
        long id PK
        string email UK
        string role
        boolean enabled
    }
    Product {
        long id PK
        string sku UK
        string slug UK
        decimal costPrice
        decimal price
        int stock
    }
    PurchaseOrder {
        long id PK
        string saleCode UK
        string buyerEmail
        string status
        decimal totalAmount
    }
    OrderLine {
        long id PK
        long orderId FK
        long productId FK
        int quantity
        decimal subtotal
    }
    CreditNote {
        long id PK
        string code UK
        long orderId FK
        decimal amount
    }
    CreditNoteLine {
        long id PK
        long creditNoteId FK
        long orderItemId FK
        int quantity
    }
    StoreLogisticsConfig {
        long id PK
        boolean shippingEnabled
        boolean vatEnabled
        decimal vatRatePercent
    }
    CommuneShippingRate {
        long id PK
        string region
        string commune
        decimal shippingCost
    }
    PaymentSettings {
        long id PK
        string environment
        string apiKeyEncrypted
        string secretKeyEncrypted
    }
    ContactMessage {
        long id PK
        string email
        string type
        string status
    }
    AboutContent {
        long id PK
        string heroTitle
        string historyTitle
        datetime updatedAt
    }
    BlogPost {
        long id PK
        string slug UK
        string category
        boolean published
    }
```

## 7. Supuestos y límites conocidos

- La recuperación automática de contraseña no está habilitada; la página de ayuda dirige al canal de WhatsApp.
- El endpoint `/api/v1/auth/refresh` responde 501.
- La integración de producción con Flow requiere credenciales y URL pública configuradas.
- Las notas de crédito son documentos internos y no sustituyen documentos tributarios electrónicos.
