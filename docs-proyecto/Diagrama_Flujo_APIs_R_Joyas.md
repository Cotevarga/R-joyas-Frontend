# Diagramas de Flujo de APIs - R Joyas de Plata

Los diagramas reflejan los controladores y servicios actuales. El endpoint de refresh se muestra como no implementado (HTTP 501); Flow llama al endpoint de confirmación y el backend consulta el estado de la transacción antes de marcar la venta pagada. Los pedidos pendientes reservan stock durante 15 minutos sin descontarlo; al vencer la reserva, un pago tardío vuelve a validar la disponibilidad.

## 1. Autenticación JWT, intento de refresh y Google OAuth2

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Client as "React Client"
    participant AuthApi as "Auth Controller"
    participant AuthService as "Auth Service"
    participant Users as "Users Database"
    participant Google as "Google Token Verification"
    participant Jwt as "JWT Filter"

    Client->>AuthApi: POST login with email and password
    AuthApi->>AuthService: Verify password and account status
    AuthService->>Users: Find account by normalized email
    Users-->>AuthService: Account and BCrypt hash
    AuthService-->>AuthApi: Signed access JWT and user profile
    AuthApi-->>Client: 200 session and HTTP only cookie
    Client->>Jwt: Protected request with bearer JWT
    Jwt->>Users: Resolve active user and current role
    Users-->>Jwt: Enabled account and role
    Jwt-->>Client: Continue request if token is valid

    Client->>AuthApi: POST Google credential
    AuthApi->>Google: Verify token, audience and verified email
    Google-->>AuthApi: Verified identity
    AuthApi->>AuthService: Find or create account and sign JWT
    AuthService->>Users: Save identity and role
    Users-->>AuthService: Account
    AuthService-->>AuthApi: Signed access JWT
    AuthApi-->>Client: 200 session

    Client->>AuthApi: POST refresh
    AuthApi-->>Client: 501 refresh token is not implemented
```

## 2. Compra, Flow HMAC-SHA256, confirmación y comprobante

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Client as "React Checkout"
    participant FlowApi as "Flow Controller"
    participant FlowService as "Flow Payment Service"
    participant OrderService as "Order Service"
    participant Logistics as "Logistics Service"
    participant DB as "Relational Database"
    participant Flow as "Flow Payment Platform"

    Client->>FlowApi: Create payment with buyer and item data
    FlowApi->>FlowService: Create payment request
    FlowService->>OrderService: Create order and validate items
    OrderService->>Logistics: Quote delivery and load tax settings
    Logistics-->>OrderService: Valid delivery cost and tax rule
    OrderService->>DB: Lock products and verify stock
    DB-->>OrderService: Current stock and catalog prices
    OrderService->>DB: Reserve stock for 15 minutes and save pending order without deduction
    DB-->>OrderService: Sale code and order token
    OrderService-->>FlowService: Total and sale code
    FlowService->>FlowService: Sign sorted request with HMAC SHA256
    alt Sandbox without credentials
        FlowService-->>Client: Demo payment token
    else Flow credentials configured
        FlowService->>Flow: POST signed payment creation
        Flow-->>FlowService: Payment URL and Flow token
        FlowService-->>Client: Redirect URL
        Client->>Flow: Complete payment
        Flow->>FlowApi: POST confirmation with token
        FlowApi->>FlowService: Query payment status
        FlowService->>Flow: GET signed payment status
        Flow-->>FlowService: Approved status and commerce order
        FlowService->>OrderService: Confirm approved payment
        OrderService->>DB: Lock order and decrement stock transactionally
        DB-->>OrderService: Paid order
        OrderService-->>FlowService: Sale code and paid status
        FlowService-->>FlowApi: Confirmation complete
        FlowApi-->>Flow: 200 confirmation
        Flow->>FlowApi: Return customer with token
        FlowApi-->>Client: Redirect using private receipt token or legacy sale code
    end
```

## 3. Cancelación y nota de crédito

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    Start["Admin chooses order action"]
    Check["Check order status"]
    Pending["Order pending payment"]
    Cancel["Set order to CANCELADA"]
    Paid["Order paid"]
    Lines["Select returned order lines and quantities"]
    Validate["Validate remaining returnable quantity"]
    Lock["Lock order and product rows"]
    Restock["Restore returned quantity to stock"]
    Note["Save internal credit note"]
    Full["All purchased quantities returned"]
    Returned["Set order to DEVUELTA_NC"]
    Partial["Keep paid status"]
    Reject["Reject invalid state or quantity"]
    End["Show result to administrator"]

    Start --> Check --> Pending
    Pending -->|"yes"| Cancel --> End
    Pending -->|"no"| Paid
    Paid -->|"yes"| Lines --> Validate
    Validate -->|"valid"| Lock --> Restock --> Note --> Full
    Full -->|"yes"| Returned --> End
    Full -->|"no"| Partial --> End
    Paid -->|"no"| Reject --> End
    Validate -->|"invalid"| Reject
```

## 4. Integración React, Spring Boot, base de datos y servicios externos

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    Browser["Browser"]
    Frontend["React and Vite frontend"]
    Proxy["Vite proxy for api and uploads"]
    Backend["Spring Boot REST API"]
    Security["JWT filter and role authorization"]
    Services["Auth, catalog, orders, CMS and admin services"]
    Database[("H2 development or MariaDB production")]
    Photos["Local Fotos directory"]
    Cloudinary["Optional Cloudinary image storage"]
    Flow["Flow payment API"]
    Google["Google token verification"]
    LocalStorage["Browser localStorage cart and token"]

    Browser -->|"Render pages and forms"| Frontend
    Frontend -->|"Development API and image requests"| Proxy
    Proxy -->|"HTTP requests"| Backend
    Frontend -->|"Persist client cart and access token"| LocalStorage
    Backend -->|"Authenticate protected request"| Security
    Security -->|"Authorized calls"| Services
    Services -->|"Read and write transaction data"| Database
    Services -->|"Resolve public images"| Photos
    Services -->|"Upload image when configured"| Cloudinary
    Services -->|"Signed payment calls and status checks"| Flow
    Services -->|"Verify Google identity token"| Google
```
