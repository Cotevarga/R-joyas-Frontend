import { useEffect, useMemo, useState, useCallback, createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate, useParams, useSearchParams, Navigate } from 'react-router-dom';
import { calculateCartTotal, cartItemKey, effectiveProductPrice, isValidChileanRut, readStoredValue, resolveProductImage } from './lib/store.js';
import BrandLogo from './BrandLogo.jsx';
import GoogleAuthOption from './GoogleAuthOption.jsx';
import { AboutPage, AdminAboutPage, AdminBlogPage, BlogArticlePage, BlogPage } from './Editorial.jsx';
import { CampaignAdmin, HeroCarousel, PromoModal } from './StorefrontCampaigns.jsx';
import { AdminDashboardView, AdminSalesView, PaymentMethodsAdminView } from './AdminPanel.jsx';
import { chileToday, formatFechaChile } from './lib/dates.js';
import { downloadAdminReport } from './lib/adminReports.js';
import { CreditNotesPrintTotals, SalesPrintTotals } from './ReportPrintTotals.jsx';
import ConfirmDeleteDialog from './ConfirmDeleteDialog.jsx';

const API=import.meta.env.VITE_API_BASE_URL || '/api/v1';
async function api(path,options={}) {
 const token=localStorage.getItem('rjoyas_token');
 const isFormData=options.body instanceof FormData;
 const res=await fetch(path.startsWith('/api')?path:API+path,{...options,headers:{...(isFormData?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`} :{}),...options.headers},credentials:'include'});
 if(!res.ok){let msg=res.status===403?'Tu cuenta no tiene permisos de administración. Cierra sesión y vuelve a entrar con una cuenta administradora.':'Error en la solicitud';try{msg=(await res.json()).message||msg}catch{}throw new Error(msg);}
 return res.status===204?null:res.json();
}
const AuthContext=createContext(null);
export function AuthProvider({children}){
 const [user,setUser]=useState(()=>readStoredValue('rjoyas_user',null));
 const saveSession=d=>{localStorage.setItem('rjoyas_token',d.accessToken);localStorage.setItem('rjoyas_user',JSON.stringify(d.user));setUser(d.user);return d.user};
 const login=async(email,password)=>saveSession(await api('/auth/login',{method:'POST',body:JSON.stringify({email,password})}));
 const register=async data=>saveSession(await api('/auth/register',{method:'POST',body:JSON.stringify(data)}));
 const googleLogin=async credential=>saveSession(await api('/auth/google',{method:'POST',body:JSON.stringify({credential})}));
 const logout=()=>{localStorage.removeItem('rjoyas_token');localStorage.removeItem('rjoyas_user');setUser(null)};
 return <AuthContext.Provider value={{user,login,register,googleLogin,logout}}>{children}</AuthContext.Provider>
}
const useAuth=()=>useContext(AuthContext);
const CartContext=createContext(null);
export function CartProvider({children}){
 const [cart,setCart]=useState(()=>readStoredValue('rjoyas_cart',[]));
 const [drawerOpen,setDrawerOpen]=useState(false);
 useEffect(()=>localStorage.setItem('rjoyas_cart',JSON.stringify(cart)),[cart]);
 const add=(p,openDrawer=true)=>{setCart(items=>{const key=cartItemKey(p),index=items.findIndex(item=>cartItemKey(item)===key);if(index>=0)return items.map((item,n)=>n===index?{...item,quantity:item.quantity+1}:item);return [...items,{...p,quantity:1}]});if(openDrawer)setDrawerOpen(true);};
 const remove=key=>setCart(items=>items.filter(item=>cartItemKey(item)!==key));
 const setQuantity=(key,quantity)=>setCart(items=>items.map(item=>cartItemKey(item)===key?{...item,quantity:Math.max(1,Number(quantity)||1)}:item));
 const clear=useCallback(()=>setCart([]),[]);
 const total=calculateCartTotal(cart);
 return <CartContext.Provider value={{cart,add,remove,setQuantity,clear,total,count:cart.reduce((n,p)=>n+p.quantity,0),drawerOpen,setDrawerOpen}}>{children}</CartContext.Provider>
}
const useCart=()=>useContext(CartContext);

function money(v){return new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(v||0)}
function ProductImage({imageUrl,sku,alt,...props}){
 const candidates=useMemo(()=>resolveProductImage(imageUrl,sku),[imageUrl,sku]);
 const [index,setIndex]=useState(0);
 useEffect(()=>setIndex(0),[candidates]);
 const onError=event=>{if(index<candidates.length-1)setIndex(value=>value+1);else event.currentTarget.onerror=null;};
 return <img {...props} src={candidates[index]} alt={alt||''} onError={onError}/>;
}
function CartItemRow({item,onRemove,onQuantityChange}){
 const key=cartItemKey(item),unitPrice=effectiveProductPrice(item);
 const options=[item.selectedSize&&`Talla: ${item.selectedSize}`,item.engraving&&`Grabado: ${item.engraving}`].filter(Boolean).join(' · ');
 return <article className="cart-item">
  <ProductImage className="cart-item__image" imageUrl={item.imageUrl} sku={item.sku} alt={item.title}/>
  <div className="cart-item__details"><small>SKU {item.sku||'—'}</small><h2>{item.title}</h2>{options&&<p>{options}</p>}<span>Precio unitario: {money(unitPrice)}</span></div>
  <div className="cart-item__quantity" aria-label={`Cantidad de ${item.title}`}><button className="btn btn-outline-secondary btn-sm" type="button" aria-label={`Disminuir cantidad de ${item.title}`} onClick={()=>onQuantityChange(key,Math.max(1,item.quantity-1))} disabled={item.quantity<=1}>−</button><span>{item.quantity}</span><button className="btn btn-outline-secondary btn-sm" type="button" aria-label={`Aumentar cantidad de ${item.title}`} onClick={()=>onQuantityChange(key,item.quantity+1)}>+</button></div>
  <strong className="cart-item__subtotal">{money(unitPrice*item.quantity)}</strong>
  <button className="btn btn-link btn-sm cart-item__remove" type="button" onClick={()=>onRemove(key)}>Eliminar</button>
 </article>;
}
function CartDrawer(){
 const {cart,total,count,remove,setQuantity,drawerOpen,setDrawerOpen}=useCart();
 if(!drawerOpen)return null;
 const discount=cart.reduce((sum,item)=>sum+(Number(item.price||0)-effectiveProductPrice(item))*item.quantity,0);
 return <div className="drawer-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setDrawerOpen(false);}}>
  <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
   <header><h2 id="cart-drawer-title">🛍️ Resumen del pedido</h2><button className="btn btn-outline-secondary btn-sm" type="button" aria-label="Cerrar resumen" onClick={()=>setDrawerOpen(false)}><i className="bi bi-x-lg" /></button></header>
   <div className="cart-drawer__items">{cart.length===0?<p>Tu bolsa está vacía.</p>:cart.map(item=>{const key=cartItemKey(item);return <article className="drawer-item" key={key}>
    <ProductImage className="drawer-item__image" imageUrl={item.imageUrl} sku={item.sku} alt={item.title}/>
    <div className="drawer-item__copy"><small>SKU {item.sku||'—'}</small><strong>{item.title}</strong><span className="drawer-item__price">{money(effectiveProductPrice(item))}{item.discountPercent>0&&<del>{money(item.price)}</del>}</span><small>Plata 925{item.selectedSize?` · Talla ${item.selectedSize}`:''}{item.engraving?` · Grabado ${item.engraving}`:''}</small>
     <div className="drawer-item__controls"><button className="btn btn-outline-secondary btn-sm" type="button" aria-label={`Disminuir cantidad de ${item.title}`} disabled={item.quantity<=1} onClick={()=>setQuantity(key,item.quantity-1)}>−</button><span>{item.quantity}</span><button className="btn btn-outline-secondary btn-sm" type="button" aria-label={`Aumentar cantidad de ${item.title}`} onClick={()=>setQuantity(key,item.quantity+1)}>+</button><button type="button" className="btn btn-link btn-sm drawer-remove" onClick={()=>remove(key)}>Eliminar</button></div>
    </div><strong>{money(effectiveProductPrice(item)*item.quantity)}</strong>
   </article>;})}</div>
   <footer className="cart-drawer__footer"><div><span>Productos ({count})</span><strong>{money(total+discount)}</strong></div><div><span>Envío</span><span>Por calcular</span></div>{discount>0&&<div><span>Descuentos</span><strong>−{money(discount)}</strong></div>}<div className="drawer-total"><span>Total productos</span><strong>{money(total)}</strong></div><small>Los costos de envío serán calculados al momento de pagar.</small><Link className="btn btn-primary btn-burgundy" to="/checkout" onClick={()=>setDrawerOpen(false)}>PROCEDER AL PAGO</Link><Link className="btn btn-outline-secondary btn-outline" to="/carrito" onClick={()=>setDrawerOpen(false)}>IR AL CARRO</Link></footer>
  </aside>
 </div>;
}
function Navbar(){
 const {count,setDrawerOpen}=useCart();const {user,logout}=useAuth();const navigate=useNavigate();const [query,setQuery]=useState(''),[navigationOpen,setNavigationOpen]=useState(false);
 useEffect(()=>{const header=document.querySelector('.site-navbar');if(!header)return;const update=()=>document.documentElement.style.setProperty('--navbar-exact-height',`${header.getBoundingClientRect().height}px`);update();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);observer?.observe(header);window.addEventListener('resize',update);return()=>{observer?.disconnect();window.removeEventListener('resize',update);document.documentElement.style.removeProperty('--navbar-exact-height');};},[]);
 return <header className="site-header"><nav className="navbar navbar-expand-lg navbar-light site-navbar"><div className="container-fluid">
  <BrandLogo className="brand-logo--compact"/>
  <div className="site-navbar__utility">
   <form className="nav-search" role="search" onSubmit={event=>{event.preventDefault();navigate(`/catalogo?q=${encodeURIComponent(query)}`);}}>
    <input className="form-control" aria-label="Buscar en la tienda" placeholder="Buscar joyas..." value={query} onChange={event=>setQuery(event.target.value)}/><button className="btn btn-outline-secondary btn-sm" aria-label="Buscar"><i className="bi bi-search"/></button>
   </form>
   <div className="nav-account">{user?<><Link className="nav-icon-link" to="/perfil"><i className="bi bi-person-circle"/> <span>Mi cuenta</span></Link>{user.role==='admin'&&<Link to="/admin">Administrar</Link>}<button className="btn btn-link link-btn" onClick={logout}>Salir</button></>:<Link className="nav-icon-link" to="/login"><i className="bi bi-person-circle"/> Ingresar</Link>}
    <button className="btn btn-outline-secondary cart-link" type="button" onClick={()=>setDrawerOpen(true)} aria-label={`Abrir bolsa, ${count} productos`}><i className="bi bi-bag"/><span>Bolsa</span><span className="cart-count" key={count}>{count}</span></button>
    <button className="navbar-toggler d-lg-none" type="button" aria-label="Abrir menú de tienda" aria-expanded={navigationOpen} aria-controls="storefront-navigation" onClick={()=>setNavigationOpen(value=>!value)}><span className="navbar-toggler-icon"/></button>
   </div>
  </div>
  <div className={`collapse navbar-collapse${navigationOpen?' show':''}`} id="storefront-navigation"><div className="main-navigation"><Link to="/" onClick={()=>setNavigationOpen(false)}>INICIO</Link><Link to="/catalogo" onClick={()=>setNavigationOpen(false)}>CATÁLOGO</Link><Link to="/descuentos" onClick={()=>setNavigationOpen(false)}>DESCUENTOS</Link><Link to="/blog" onClick={()=>setNavigationOpen(false)}>BLOG</Link><Link to="/quienes-somos" onClick={()=>setNavigationOpen(false)}>QUIÉNES SOMOS</Link><Link to="/contacto" onClick={()=>setNavigationOpen(false)}>CONTACTO</Link></div></div></div></nav></header>
}
function Footer(){return <footer><BrandLogo/><p>Plata nacional 925 • Atención por WhatsApp</p><a href="https://wa.me/56972645760" target="_blank" rel="noreferrer">+56 9 7264 5760</a></footer>}

function ProductCard({p}){const {add}=useCart();return <article className="product-card"><Link className="product-card__photo" to={`/joyas/${p.slug}`}><ProductImage imageUrl={p.imageUrl} sku={p.sku} alt={p.title}/></Link>{p.discountPercent>0&&<span className="badge-off">-{p.discountPercent}% OFF</span>}<div className="product-info"><small>{p.category}</small><h3><Link to={`/joyas/${p.slug}`}>{p.title}</Link></h3><div className="price-row"><div className="price">{money(effectiveProductPrice(p))}</div>{p.discountPercent>0&&<del>{money(p.price)}</del>}</div><small>Hasta 3 cuotas con medios de pago seleccionados</small><button className="btn btn-primary btn-burgundy" onClick={()=>add(p)} disabled={p.stock===0}><i className="bi bi-bag-plus"></i> Agregar al carro</button></div></article>}
function Home(){const [products,setProducts]=useState([]);useEffect(()=>{api('/products').then(setProducts).catch(()=>setProducts([]));},[]);return <><HeroCarousel/><main className="container home-collection"><div className="section-heading"><span className="editorial-kicker">Selección especial</span><h2 className="section-title">Joyas para atesorar</h2></div><div className="product-grid">{products.slice(0,8).map(p=><ProductCard key={p.id} p={p}/>)}</div><Link className="text-link collection-link" to="/catalogo">Ver toda la colección ↗</Link></main></>}
export function Catalog(){const [products,setProducts]=useState([]),[q,setQ]=useState(''),[category,setCategory]=useState('');const [params]=useSearchParams();useEffect(()=>{setQ(params.get('q')||'');setCategory(params.get('categoria')||params.get('category')||'');},[params]);useEffect(()=>{api('/products').then(setProducts).catch(()=>setProducts([]));},[]);const filtered=useMemo(()=>products.filter(p=>(!category||p.category===category)&&(!q||`${p.title||''} ${p.category||''} ${p.description||''} ${p.sku||''}`.toLowerCase().includes(q.toLowerCase()))),[products,q,category]);return <main className="container page"><h1>Catálogo</h1><div className="filters sticky-filter-bar"><label className="catalog-search"><input className="form-control" aria-label="Buscar joyas" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar joyas..."/><i className="bi bi-search" aria-hidden="true"/></label><select className="form-select" aria-label="Filtrar por categoría" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas las categorías</option>{['Aros','Collar','Dijes','Pulsera'].map(c=><option key={c}>{c}</option>)}</select></div><div className="product-grid">{filtered.map(p=><ProductCard key={p.id} p={p}/>)}</div></main>}
function Discounts(){const [products,setProducts]=useState([]);useEffect(()=>{api('/products').then(p=>setProducts(p.filter(x=>x.discountPercent>0)));},[]);return <main className="container page"><h1>Descuentos</h1><div className="product-grid">{products.map(p=><ProductCard key={p.id} p={p}/>)}</div></main>}
function Detail(){const {slug}=useParams();const [p,setP]=useState(null);const [size,setSize]=useState('');const [engraving,setEngraving]=useState('');const [selectedImage,setSelectedImage]=useState('');const {add}=useCart();const navigate=useNavigate();useEffect(()=>{api(`/products/${slug}`).then(data=>{setP(data);setSelectedImage(data.imageUrl||'');}).catch(()=>setP(null));},[slug]);if(!p)return <main className="container page">Cargando...</main>;const images=[...new Set([selectedImage||p.imageUrl,...(p.galleryImages||p.images||[])].filter(Boolean))];const wa=`https://wa.me/56972645760?text=${encodeURIComponent(`Hola Rodrigo, quiero consultar por ${p.title} (${p.sku})`)}`;const variant={...p,selectedSize:size,engraving};return <main className="container page detail"><div className="product-gallery"><div className="product-gallery__thumbs">{images.map((image,index)=><button type="button" key={`${image}-${index}`} className={`btn btn-outline-secondary btn-sm${image===selectedImage?' is-selected':''}`} onClick={()=>setSelectedImage(image)} aria-label={`Ver imagen ${index+1}`}><ProductImage imageUrl={image} sku={p.sku} alt=""/></button>)}</div><ProductImage className="product-gallery__main" imageUrl={selectedImage||p.imageUrl} sku={p.sku} alt={p.title}/></div><div className="detail-copy"><span className="editorial-kicker">{p.category} · SKU {p.sku}</span><h1>{p.title}</h1><p>{p.description}</p><ul><li>Peso: {p.weightGrams||'-'} g</li><li>Ley: {p.material||'Plata 925'}</li><li>{p.stock>0?'Disponible para despacho':'Agotado'}</li></ul>{p.category!=='Aros'&&<input className="form-control" value={size} onChange={e=>setSize(e.target.value)} placeholder="Talla o medida"/>}{p.allowEngraving&&<input className="form-control" value={engraving} onChange={e=>setEngraving(e.target.value)} placeholder="Grabado opcional"/>}<div className="price-row detail-price"><div className="price">{money(effectiveProductPrice(p))}</div>{p.discountPercent>0&&<><span className="badge-off">-{p.discountPercent}% OFF</span><del>{money(p.price)}</del></>}</div><div className="detail-actions"><button className="btn btn-primary btn-burgundy" disabled={!p.stock} onClick={()=>add(variant)}>Agregar al carro</button><button className="btn btn-outline-secondary btn-outline" disabled={!p.stock} onClick={()=>{add(variant,false);navigate('/checkout');}}>Comprar ahora</button></div><a className="btn btn-success btn-whatsapp" href={wa} target="_blank" rel="noreferrer">Consultar por WhatsApp</a></div></main>}

function Login(){
 const {login,googleLogin}=useAuth();const nav=useNavigate();const [form,setForm]=useState({email:'',password:''});const [error,setError]=useState('');
 const submit=async e=>{e.preventDefault();setError('');try{const u=await login(form.email,form.password);nav(u.role==='admin'?'/admin':'/perfil')}catch(e){setError(e.message)}};
 const signInWithGoogle=async credential=>{setError('');try{const u=await googleLogin(credential);nav(u.role==='admin'?'/admin':'/perfil')}catch(e){setError(e.message)}};
 return <main className="container page auth"><form onSubmit={submit}><BrandLogo variant="dark"/><h1>Ingresar</h1>{error&&<div className="alert" role="alert">{error}</div>}<label>Correo<input className="form-control" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Contraseña<input className="form-control" type="password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><Link to="/olvide-contrasena">¿Olvidaste tu contraseña?</Link><button className="btn btn-dark btn-silver">Ingresar</button><GoogleAuthOption onCredential={signInWithGoogle}/><p>¿No tienes cuenta? <Link to="/registro">Regístrate</Link></p></form></main>
}
function ForgotPassword(){return <main className="container page auth"><section><BrandLogo variant="dark"/><h1>Recuperar acceso</h1><p>La recuperación automática de contraseña aún no está habilitada. Escríbenos por WhatsApp y te ayudaremos a recuperar tu cuenta.</p><a className="btn btn-dark btn-silver" href="https://wa.me/56972645760?text=Hola%2C%20necesito%20ayuda%20para%20recuperar%20mi%20cuenta" target="_blank" rel="noreferrer">Solicitar ayuda</a><p><Link to="/login">Volver a ingresar</Link></p></section></main>}
function Register(){
 const {register,googleLogin}=useAuth();const nav=useNavigate();const [form,setForm]=useState({name:'',email:'',password:'',phone:'',rut:''});const [error,setError]=useState('');
 const submit=async e=>{e.preventDefault();if(!isValidChileanRut(form.rut))return setError('Ingrese un RUT chileno válido');try{await register(form);nav('/perfil')}catch(e){setError(e.message)}};
 const signInWithGoogle=async credential=>{setError('');try{const u=await googleLogin(credential);nav(u.role==='admin'?'/admin':'/perfil')}catch(e){setError(e.message)}};
 return <main className="container page auth"><form onSubmit={submit}><BrandLogo variant="dark"/><h1>Crear cuenta</h1>{error&&<div className="alert" role="alert">{error}</div>}<input className="form-control" required placeholder="Nombre" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input className="form-control" required type="email" placeholder="Correo" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><input className="form-control" required type="password" minLength={6} placeholder="Contraseña" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/><input className="form-control" required placeholder="RUT (12345678-5)" value={form.rut} onChange={e=>setForm({...form,rut:e.target.value})}/><input className="form-control" required placeholder="+56 9 1234 5678" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><button className="btn btn-dark btn-silver">Crear cuenta</button><GoogleAuthOption onCredential={signInWithGoogle}/></form></main>
}
function Protected({children,admin=false}){const {user}=useAuth();if(!user)return <Navigate to="/login"/>;if(admin&&user.role!=='admin')return <Navigate to="/"/>;return children}
function Profile(){const {user}=useAuth();return <main className="container page"><h1>Hola, {user.name}</h1><p>{user.email}</p><h2>Mis pedidos</h2><p>Aún no tienes pedidos registrados.</p></main>}
export function ReceiptPage({admin=false}){
 const {saleCode}=useParams();const {clear}=useCart();const [invoice,setInvoice]=useState(null);const [error,setError]=useState('');
 useEffect(()=>{api(`${admin?'/admin':''}/orders/${encodeURIComponent(saleCode)}/invoice`).then(data=>{setInvoice(data);if(!admin&&(data.status==='pagada'||data.status==='DEVUELTA_NC'))clear();}).catch(err=>setError(err.message));},[saleCode,clear,admin]);
 if(error)return <main className="container page"><h1>Comprobante</h1><div className="alert" role="alert">{error}</div></main>;
 if(!invoice)return <main className="container page">Cargando comprobante…</main>;
 const statusLabel=invoice.status==='pagada'?'Pagado':invoice.status==='pendiente_pago'?'Pendiente de pago':invoice.status==='DEVUELTA_NC'?'Devuelto con nota de crédito':String(invoice.status||'').replaceAll('_',' ').toLowerCase();
 const delivery=invoice.deliveryMethod==='RETIRO'?'Retiro en tienda':invoice.deliveryMethod==='PAY_ON_RECEIPT'?'Envío por pagar':`${invoice.shippingAddress||''}, ${invoice.commune||''}, ${invoice.region||''}`;
 const paymentLabel={FLOW:'Flow.cl',WEBPAY:'Webpay',MERCADOPAGO:'Mercado Pago',BANK_TRANSFER:'Transferencia bancaria',WHATSAPP:'Pago por WhatsApp',CASH:'Efectivo'}[invoice.paymentMethod]||invoice.paymentMethod||'—';
 return <main className="container page receipt receipt-document">
  <header className="receipt-document__header">
   <div className="receipt-document__brand"><BrandLogo variant="dark"/></div>
   <div className="receipt-document__folio"><span className="receipt-document__eyebrow">R JOYAS DE PLATA</span><h1>Comprobante de compra</h1><p><strong>N° {invoice.saleCode}</strong></p><p>Fecha: {formatFechaChile(invoice.paidAt||invoice.createdAt)}</p><span className={`badge ${invoice.status==='pagada'?'text-bg-success':invoice.status==='pendiente_pago'?'text-bg-warning':'text-bg-secondary'}`}>{statusLabel}</span></div>
  </header>
  <section className="receipt-document__parties row g-3">
   <div className="col-md-6"><article className="receipt-detail-card"><h2>Datos del cliente</h2><dl><dt>Nombre</dt><dd>{invoice.buyerName||'—'}</dd><dt>RUT</dt><dd>{invoice.buyerRut||'—'}</dd><dt>Correo</dt><dd>{invoice.buyerEmail||'—'}</dd><dt>Teléfono</dt><dd>{invoice.buyerPhone||'—'}</dd></dl></article></div>
   <div className="col-md-6"><article className="receipt-detail-card"><h2>Entrega y pago</h2><dl><dt>Entrega</dt><dd>{delivery}</dd><dt>Medio de pago</dt><dd>{paymentLabel}</dd><dt>Despacho</dt><dd>{invoice.deliveryMethod==='PAY_ON_RECEIPT'?'Por pagar al courier':money(invoice.shippingCost)}</dd></dl></article></div>
  </section>
  <section className="receipt-document__items"><h2>Detalle de productos</h2><div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>SKU</th><th>Producto</th><th>Detalle</th><th className="text-end">Cant.</th><th className="text-end">Precio unit.</th><th className="text-end">Desc.</th><th className="text-end">Subtotal</th></tr></thead><tbody>{invoice.items.map(item=><tr key={item.id}><td>{item.sku}</td><td>{item.title}</td><td>{[item.size&&`Talla ${item.size}`,item.engraving&&`Grabado: ${item.engraving}`].filter(Boolean).join(' · ')||'—'}</td><td className="text-end">{item.quantity}</td><td className="text-end">{money(item.unitPrice)}</td><td className="text-end">{item.discountPercent||0}%</td><td className="text-end">{money(item.subtotal)}</td></tr>)}</tbody></table></div></section>
  <section className="receipt-document__totals"><div><span>Neto</span><strong>{money(invoice.netAmount)}</strong></div>{invoice.vatEnabled&&<div><span>IVA ({invoice.vatRatePercent}%)</span><strong>{money(invoice.taxAmount)}</strong></div>}<div className="receipt-document__grand-total"><span>Total</span><strong>{money(invoice.totalAmount)}</strong></div></section>
  <div className="receipt-document__actions no-print"><button className="btn btn-dark" onClick={()=>window.print()}><i className="bi bi-printer me-2"/>Imprimir comprobante</button><Link className="btn btn-outline-secondary" to="/">Volver a la tienda</Link></div>
 </main>
}
function CreditNoteReceipt(){
 const {code}=useParams();const [note,setNote]=useState(null);const [error,setError]=useState('');
 useEffect(()=>{api(`/admin/credit-notes/${encodeURIComponent(code)}`).then(setNote).catch(err=>setError(err.message));},[code]);
 if(error)return <main className="container page"><h1>Nota de crédito</h1><div className="alert" role="alert">{error}</div></main>;
 if(!note)return <main className="container page">Cargando nota de crédito…</main>;
 return <main className="container page receipt receipt-document"><header className="receipt-document__header"><div className="receipt-document__brand"><BrandLogo variant="dark"/></div><div className="receipt-document__folio"><span className="receipt-document__eyebrow">DOCUMENTO INTERNO</span><h1>Nota de crédito</h1><p><strong>N° {note.code}</strong></p><p>Venta {note.saleCode} · {formatFechaChile(note.createdAt)}</p><span className="badge text-bg-secondary">Emitida</span></div></header><p className="receipt-document__reason"><strong>Motivo:</strong> {note.reason}</p><div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>SKU</th><th>Producto</th><th>Cantidad</th><th className="text-end">Reembolso unitario</th><th className="text-end">Subtotal</th></tr></thead><tbody>{note.items.map((item,index)=><tr key={`${item.sku}-${index}`}><td>{item.sku}</td><td>{item.title}</td><td>{item.quantity}</td><td className="text-end">{money(item.unitRefund)}</td><td className="text-end">{money(item.subtotal)}</td></tr>)}</tbody></table></div><section className="receipt-document__totals"><div className="receipt-document__grand-total"><span>Total nota</span><strong>{money(note.amount)}</strong></div></section><p className="receipt-document__note">Documento interno imprimible; no corresponde a una factura tributaria electrónica.</p><button className="btn btn-dark no-print" onClick={()=>window.print()}><i className="bi bi-printer me-2"/>Imprimir nota de crédito</button></main>
}
export function CartPage(){
 const {cart,total,remove,setQuantity}=useCart();
 return <main className="container page"><h1>Tu carrito</h1>{cart.length===0?<p>Tu carrito está vacío.</p>:<section className="cart-items" aria-label="Productos en tu carrito">{cart.map(item=><CartItemRow key={cartItemKey(item)} item={item} onRemove={remove} onQuantityChange={setQuantity}/>)}</section>}<section className="totals"><p>Productos: {money(total)}</p><p>Envío: se calcula según comuna en el checkout.</p><strong>Total productos: {money(total)}</strong></section><Link className="btn-silver" to="/checkout">Ir a pagar</Link></main>;
}

export function Checkout(){
 const {cart,total,clear}=useCart();
 const [address,setAddress]=useState({name:'',rut:'',email:'',phone:'',address:'',region:'',commune:''});
 const [deliveryMethod,setDeliveryMethod]=useState('');
 const [config,setConfig]=useState(null);const [configError,setConfigError]=useState('');
 const [paymentMethods,setPaymentMethods]=useState([{id:'FLOW',label:'Flow.cl',enabled:true,description:'Pago seguro en línea.'}]);
 const [selectedPayment,setSelectedPayment]=useState('FLOW');
 const [demoToken,setDemoToken]=useState('');const [demoReceiptToken,setDemoReceiptToken]=useState('');
 const [transferInfo,setTransferInfo]=useState(null);
 const [error,setError]=useState('');const [busy,setBusy]=useState(false);const nav=useNavigate();
 useEffect(()=>{api('/logistics/config').then(setConfig).catch(err=>setConfigError(err.message));},[]);
 useEffect(()=>{api('/payments/methods').then(result=>{const methods=result.methods||[];if(methods.length){setPaymentMethods(methods);setSelectedPayment(methods.find(method=>method.enabled)?.id||'');}}).catch(err=>setConfigError(err.message));},[]);
 const subtotal=total;const regions=[...new Set((config?.rates||[]).map(rate=>rate.region))];
 const communes=(config?.rates||[]).filter(rate=>rate.region===address.region);
 const selectedRate=communes.find(rate=>rate.commune===address.commune);
 const shipping=deliveryMethod==='DESPACHO'&&config?.shippingEnabled?(selectedRate?.shippingCost||0):0;
 const dispatchAvailable=Boolean(address.region&&address.commune&&selectedRate&&(!config?.shippingEnabled||selectedRate.enabled));
 const payOnReceiptAvailable=Boolean(config?.payOnReceiptEnabled&&selectedRate?.enabled);
 const change=e=>setAddress({...address,[e.target.name]:e.target.value});
 const pay=async e=>{
  e.preventDefault();setError('');
  if(!config){setError('No se pudo cargar la configuración de envíos; intenta nuevamente.');return;}
  if(!isValidChileanRut(address.rut)){setError('Ingrese un RUT chileno válido');return;}
  if(!cart.length){setError('Agregue productos al carrito antes de pagar');return;}
  if(!deliveryMethod){setError('Selecciona un método de entrega');return;}
  if(deliveryMethod!=='RETIRO'&&!dispatchAvailable){setError('La comuna no tiene cobertura de despacho configurada');return;}
  if(deliveryMethod==='PAY_ON_RECEIPT'&&!payOnReceiptAvailable){setError('El envío por pagar no está disponible para esta comuna');return;}
  if(!selectedPayment||!paymentMethods.some(method=>method.id===selectedPayment&&method.enabled)){setError('Selecciona un medio de pago disponible');return;}
  setBusy(true);
  try{
   const payload={
    buyerName:address.name,buyerEmail:address.email,buyerPhone:address.phone,shippingAddress:address.address,
    buyerRut:address.rut,region:address.region,commune:address.commune,deliveryMethod,shippingCost:shipping,
    items:cart.map(item=>({productId:item.id,quantity:item.quantity,selectedSize:item.selectedSize||null,engravingText:item.engraving||null}))
   };
   const paths={FLOW:'/payments/flow/create',WEBPAY:'/payments/webpay/create',MERCADOPAGO:'/payments/mercadopago/create',BANK_TRANSFER:'/payments/transfer/create',WHATSAPP:'/payments/whatsapp/create'};
   const payment=await api(paths[selectedPayment],{method:'POST',body:JSON.stringify(payload)});
   if(payment.demoMode||payment.pendingConfirmation){
    const receiptToken=payment.receiptToken||(/^RJ-[0-9A-F]{32}$/.test(payment.saleCode)?payment.saleCode:null);
    if(!receiptToken)throw new Error('El servidor no devolvió el enlace privado del comprobante.');
    if(payment.demoMode){setDemoToken(payment.flowToken);setDemoReceiptToken(receiptToken);return;}
    setTransferInfo({...payment,receiptToken});clear();return;
   }
   if(!payment.redirectUrl)throw new Error('El proveedor no devolvió una URL de pago');
   window.location.assign(payment.redirectUrl);
  }catch(err){setError(err.message);}finally{setBusy(false);}
 };
 const confirmDemo=async()=>{setBusy(true);setError('');try{await api(`/payments/flow/confirm?token=${encodeURIComponent(demoToken)}`,{method:'POST'});clear();nav(`/comprobante/${encodeURIComponent(demoReceiptToken)}`);}catch(err){setError(err.message);}finally{setBusy(false);}};
 return <main className="container page checkout"><div className="checkout-heading"><span className="editorial-kicker">Compra protegida</span><h1>Finaliza tu pedido</h1><p>Completa tus datos y elige cómo quieres pagar.</p></div>{(error||configError)&&<div className="alert" role="alert">{error||configError}</div>}
  {transferInfo?<section className="transfer-confirmation"><span className="editorial-kicker">Pedido recibido</span><h2>{transferInfo.paymentMethod==='WHATSAPP'?'Coordina tu pago por WhatsApp':'Completa tu transferencia'}</h2><p>Tu orden <strong>{transferInfo.saleCode}</strong> quedó pendiente de confirmación. Comparte el código con nuestro equipo.</p>{transferInfo.bankAccountDetails&&<pre>{transferInfo.bankAccountDetails}</pre>}<strong>Total: {money(transferInfo.totalAmount)}</strong>{transferInfo.paymentMethod==='WHATSAPP'&&<a className="btn btn-primary btn-burgundy" href={`https://wa.me/${String(transferInfo.whatsappNumber||'').replace(/\D/g,'')}?text=${encodeURIComponent(`${transferInfo.whatsappMessage||'Hola, quiero coordinar el pago de mi pedido.'} Orden ${transferInfo.saleCode}. Total ${money(transferInfo.totalAmount)}.`)}`} target="_blank" rel="noreferrer">Coordinar por WhatsApp</a>}{transferInfo.paymentMethod==='BANK_TRANSFER'&&<a className="btn btn-primary btn-burgundy" href={`https://wa.me/56972645760?text=${encodeURIComponent(`Hola, envío comprobante de transferencia para la orden ${transferInfo.saleCode}`)}`} target="_blank" rel="noreferrer">Enviar comprobante por WhatsApp</a>}<Link className="text-link" to={`/comprobante/${encodeURIComponent(transferInfo.receiptToken)}`}>Ver estado del pedido</Link></section>:demoToken?<div className="flow-demo"><h2>Flow Sandbox (modo de desarrollo)</h2><p>Confirma la transacción simulada para generar el comprobante.</p><button className="btn btn-primary btn-burgundy" onClick={confirmDemo} disabled={busy}>{busy?'Procesando…':'Confirmar pago sandbox'}</button></div>:<>
   <div className="checkout-layout"><form className="checkout-form" onSubmit={pay}><section className="checkout-section"><span className="checkout-step">01</span><div><h2>Datos de contacto</h2><p>Usaremos estos datos para enviarte la confirmación.</p></div><input className="form-control" name="name" required placeholder="Nombre completo" value={address.name} onChange={change}/><input className="form-control" name="rut" required placeholder="RUT" value={address.rut} onChange={change}/><input className="form-control" name="email" type="email" required placeholder="Correo electrónico" value={address.email} onChange={change}/><input className="form-control" name="phone" required placeholder="Teléfono de contacto" value={address.phone} onChange={change}/></section>
    <section className="checkout-section"><span className="checkout-step">02</span><div><h2>Entrega</h2><p>Selecciona retiro o despacho a domicilio.</p></div>
    <label>Método de entrega<select className="form-select" value={deliveryMethod} required onChange={e=>setDeliveryMethod(e.target.value)}><option value="">Selecciona una opción</option><option value="RETIRO">Retiro en tienda</option><option value="DESPACHO" disabled={!config}>Envío pagado a domicilio</option>{config?.payOnReceiptEnabled&&<option value="PAY_ON_RECEIPT">Envío por pagar al recibir (courier)</option>}</select></label>
    {deliveryMethod&&deliveryMethod!=='RETIRO'&&<><select className="form-select" name="region" required value={address.region} onChange={e=>setAddress({...address,region:e.target.value,commune:''})}><option value="">Región</option>{regions.map(region=><option key={region}>{region}</option>)}</select><select className="form-select" name="commune" required value={address.commune} onChange={e=>setAddress({...address,commune:e.target.value})}><option value="">Comuna</option>{communes.map(rate=><option key={rate.id} value={rate.commune} disabled={config?.shippingEnabled&&!rate.enabled}>{rate.commune}{config?.shippingEnabled&&!rate.enabled?' — sin cobertura':''}</option>)}</select><input className="form-control" name="address" required placeholder="Dirección" value={address.address} onChange={change}/></>}
    {deliveryMethod==='PAY_ON_RECEIPT'&&<p className="checkout-note">El despacho se paga directamente al courier al recibir el pedido.</p>}</section>
    <section className="checkout-section checkout-payment"><span className="checkout-step">03</span><div><h2>Medio de pago</h2><p>Elige una opción segura para completar tu compra.</p></div><div className="payment-options">{paymentMethods.filter(method=>method.enabled).map(method=><label className={`payment-option${selectedPayment===method.id?' is-selected':''}`} key={method.id}><input className="form-check-input" type="radio" name="payment" value={method.id} checked={selectedPayment===method.id} onChange={()=>setSelectedPayment(method.id)}/><span><strong>{method.label}</strong><small>{method.description}</small></span></label>)}{paymentMethods.every(method=>!method.enabled)&&<p role="status">No hay medios de pago disponibles actualmente. Contáctanos para coordinar tu compra.</p>}</div></section>
    <button className="btn btn-primary btn-burgundy checkout-submit" disabled={busy||cart.length===0||!config}>{busy?'Conectando con el medio de pago…':selectedPayment==='BANK_TRANSFER'?'Crear pedido para transferir':'Continuar al pago'}</button>
   </form><aside className="checkout-summary"><h2>Resumen del pedido</h2>{cart.map(item=><div className="checkout-summary__item" key={cartItemKey(item)}><ProductImage imageUrl={item.imageUrl} sku={item.sku} alt=""/><span><strong>{item.title}</strong><small>SKU {item.sku} · Cantidad {item.quantity}</small></span><strong>{money(effectiveProductPrice(item)*item.quantity)}</strong></div>)}<div className="checkout-summary__totals"><p><span>Productos</span><strong>{money(subtotal)}</strong></p><p><span>Envío</span><strong>{deliveryMethod==='PAY_ON_RECEIPT'?'Por pagar':money(shipping)}</strong></p><strong className="checkout-summary__total"><span>Total</span>{money(subtotal+shipping)}</strong></div><small>Los costos de envío serán calculados según tu comuna. Precios finales con IVA incluido.</small></aside></div>
  </>}
 </main>
}
function Contact(){const [form,setForm]=useState({name:'',email:'',phone:'',type:'consulta',message:''});const [sent,setSent]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);const submit=async e=>{e.preventDefault();setBusy(true);setError('');try{await api('/contact-messages',{method:'POST',body:JSON.stringify(form)});setSent(true);setForm({name:'',email:'',phone:'',type:'consulta',message:''});}catch(err){setError(err.message);}finally{setBusy(false);}};return <main className="container page auth"><form onSubmit={submit}><h1>Contacto</h1>{sent&&<div className="success" role="status">Mensaje recibido. Te responderemos pronto.</div>}{error&&<div className="alert" role="alert">{error}</div>}<input className="form-control" required placeholder="Nombre" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><input className="form-control" required type="email" placeholder="Correo" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><input className="form-control" placeholder="Teléfono" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><select className="form-select" value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="consulta">Consulta / Mensaje</option><option value="reclamo">Reclamo</option></select><textarea className="form-control" required placeholder="¿En qué podemos ayudarte?" value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/><button className="btn btn-dark btn-silver" disabled={busy}>{busy?'Enviando…':'Enviar mensaje'}</button></form></main>}
function Simple({title,children}){return <main className="container page"><h1>{title}</h1>{children}</main>}

function LegacyAdmin(){
 const blankProduct={sku:'',title:'',category:'Aros',costPrice:'',price:'',stock:'',discountPercent:'0',weightGrams:'',status:'Activo',imageUrl:'',description:''};
 const [products,setProducts]=useState([]),[orders,setOrders]=useState([]),[creditNotes,setCreditNotes]=useState([]);
 const [form,setForm]=useState(blankProduct),[settings,setSettings]=useState({apiKey:'',secretKey:'',environment:'SANDBOX',businessEmail:'',bankAccountDetails:''});
 const [configured,setConfigured]=useState({apiKeyConfigured:false,secretKeyConfigured:false});
 const [editingProductId,setEditingProductId]=useState(null);
 const [pendingDeleteProduct,setPendingDeleteProduct]=useState(null);
 const [selectedOrder,setSelectedOrder]=useState(null),[invoice,setInvoice]=useState(null),[returns,setReturns]=useState({});
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const refresh=async()=>{const [p,o,n,s]=await Promise.all([api('/admin/products'),api('/admin/orders'),api('/admin/credit-notes'),api('/admin/payment-settings')]);setProducts(p);setOrders(o);setCreditNotes(n);setConfigured(s);setSettings(v=>({...v,environment:s.environment,businessEmail:s.businessEmail||'',bankAccountDetails:s.bankAccountDetails||''}));};
 useEffect(()=>{refresh().catch(err=>setError(err.message));},[]);
 const save=async e=>{e.preventDefault();setError('');try{const dto={...form,costPrice:Number(form.costPrice),price:Number(form.price),stock:Number(form.stock),discountPercent:Number(form.discountPercent),weightGrams:form.weightGrams?Number(form.weightGrams):null};const p=editingProductId?await api(`/admin/products/${editingProductId}`,{method:'PUT',body:JSON.stringify(dto)}):await api('/admin/products',{method:'POST',body:JSON.stringify(dto)});setProducts(v=>editingProductId?v.map(item=>item.id===p.id?p:item):[p,...v]);setForm(blankProduct);setEditingProductId(null);setNotice('Producto guardado.');}catch(err){setError(err.message);}};
 const editProduct=p=>{setEditingProductId(p.id);setForm({sku:p.sku,title:p.title,category:p.category,costPrice:String(p.costPrice),price:String(p.price),stock:String(p.stock),discountPercent:String(p.discountPercent||0),weightGrams:String(p.weightGrams||''),status:p.status||'Activo',imageUrl:p.imageUrl||'',description:p.description||''});window.scrollTo({top:0,behavior:'smooth'});};
 const deleteProduct=async()=>{if(!pendingDeleteProduct)return;try{await api(`/admin/products/${pendingDeleteProduct.id}`,{method:'DELETE'});setProducts(v=>v.filter(item=>item.id!==pendingDeleteProduct.id));setNotice('Producto eliminado.');}catch(err){setError(err.message);}setPendingDeleteProduct(null);};
 const saveSettings=async e=>{e.preventDefault();setError('');try{const saved=await api('/admin/payment-settings',{method:'PUT',body:JSON.stringify({...settings,clearApiKey:false,clearSecretKey:false})});setConfigured(saved);setSettings(v=>({...v,apiKey:'',secretKey:''}));setNotice('Configuración guardada; las claves no se muestran.');}catch(err){setError(err.message);}};
 const uploadImage=async e=>{const file=e.target.files?.[0];if(!file)return;setError('');try{const data=new FormData();data.append('image',file);const result=await api('/admin/media/images',{method:'POST',body:data});setForm(v=>({...v,imageUrl:result.imageUrl}));setNotice(`Imagen subida (${result.storage}).`);}catch(err){setError(err.message);}finally{e.target.value='';}};
 const openReturn=async order=>{setError('');try{const result=await api(`/admin/orders/${encodeURIComponent(order.saleCode)}/invoice`);setSelectedOrder(order);setInvoice(result);setReturns({});}catch(err){setError(err.message);}};
 const issueCreditNote=async e=>{e.preventDefault();if(!selectedOrder||!invoice)return;const items=invoice.items.filter(line=>Number(returns[line.id])>0).map(line=>({orderItemId:line.id,quantity:Number(returns[line.id])}));try{const note=await api(`/admin/orders/${encodeURIComponent(selectedOrder.saleCode)}/credit-notes`,{method:'POST',body:JSON.stringify({reason:e.currentTarget.reason.value,items})});setCreditNotes(v=>[note,...v]);setNotice(`Nota ${note.code} creada.`);setSelectedOrder(null);setInvoice(null);setOrders(await api('/admin/orders'));}catch(err){setError(err.message);}};
 const cancelOrder=async order=>{try{await api(`/admin/orders/${encodeURIComponent(order.saleCode)}/cancel`,{method:'PATCH'});setOrders(await api('/admin/orders'));}catch(err){setError(err.message);}};
 const confirmTransfer=async order=>{try{await api(`/admin/orders/${encodeURIComponent(order.saleCode)}/confirm-transfer`,{method:'PATCH'});setOrders(await api('/admin/orders'));setNotice(`Transferencia de ${order.saleCode} confirmada.`);}catch(err){setError(err.message);}};
 const downloadReport=async()=>{try{const token=localStorage.getItem('rjoyas_token');const response=await fetch(`${API}/admin/reports/sales.xlsx`,{headers:token?{Authorization:`Bearer ${token}`}:{}});if(!response.ok)throw new Error('No se pudo descargar el reporte');const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='reporte-ventas.xlsx';link.click();URL.revokeObjectURL(url);}catch(err){setError(err.message);}};
 const margin=Number(form.price)&&Number(form.costPrice)?((Number(form.price)-Number(form.costPrice))/Number(form.costPrice)*100).toFixed(1):0;
 return <main className="container page admin"><h1>Panel administrador</h1>{error&&<div className="alert" role="alert">{error}</div>}{notice&&<div className="success" role="status">{notice}</div>}
  <div className="kpis"><article><span>Productos</span><strong>{products.length}</strong></article><article><span>Ventas</span><strong>{orders.filter(order=>order.status==='pagada').length}</strong></article><article><span>Notas de crédito</span><strong>{creditNotes.length}</strong></article></div>
  <form className="admin-form" onSubmit={save}><h2>{editingProductId?'Editar joya':'Nueva joya'}</h2><input className="form-control" required placeholder="SKU" value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})}/><input className="form-control" required placeholder="Nombre" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/><select className="form-select" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Aros</option><option>Collar</option><option>Dijes</option><option>Pulsera</option></select><input className="form-control" required type="number" min="0" placeholder="Costo" value={form.costPrice} onChange={e=>setForm({...form,costPrice:e.target.value})}/><input className="form-control" required type="number" min="0" placeholder="Precio" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/><input className="form-control" required type="number" min="0" placeholder="Stock" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/><input className="form-control" type="number" min="0" max="100" placeholder="% descuento" value={form.discountPercent} onChange={e=>setForm({...form,discountPercent:e.target.value})}/><input className="form-control" type="number" min="0" step="0.01" placeholder="Peso (g)" value={form.weightGrams} onChange={e=>setForm({...form,weightGrams:e.target.value})}/><select className="form-select" aria-label="Estado del producto" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="Activo">Activo</option><option value="Agotado">Agotado</option><option value="Inactivo">Inactivo</option></select><input className="form-control" placeholder="/uploads/fotos/A001.jpg o URL" value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})}/><label>Subir foto <input className="form-control form-control-sm" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadImage}/></label><textarea className="form-control" placeholder="Descripción" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/><strong>Margen: {margin}%</strong><button className="btn btn-dark btn-silver">{editingProductId?'Actualizar joya':'Guardar joya'}</button>{editingProductId&&<button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>{setEditingProductId(null);setForm(blankProduct);}}>Cancelar edición</button>}</form>
  <section className="admin-form"><h2>Configuración de pagos</h2><p>Flow {configured.environment}: API key {configured.apiKeyConfigured?'configurada':'no configurada'}, secret {configured.secretKeyConfigured?'configurado':'no configurado'}.</p><form onSubmit={saveSettings}><select className="form-select" value={settings.environment} onChange={e=>setSettings({...settings,environment:e.target.value})}><option value="SANDBOX">Sandbox</option><option value="PRODUCTION">Producción</option></select><input className="form-control" type="password" autoComplete="new-password" placeholder="Nueva Flow API key (opcional)" value={settings.apiKey} onChange={e=>setSettings({...settings,apiKey:e.target.value})}/><input className="form-control" type="password" autoComplete="new-password" placeholder="Nueva Flow secret key (opcional)" value={settings.secretKey} onChange={e=>setSettings({...settings,secretKey:e.target.value})}/><input className="form-control" type="email" placeholder="Correo del negocio" value={settings.businessEmail} onChange={e=>setSettings({...settings,businessEmail:e.target.value})}/><textarea className="form-control" placeholder="Datos de transferencia" value={settings.bankAccountDetails} onChange={e=>setSettings({...settings,bankAccountDetails:e.target.value})}/><button className="btn btn-dark btn-silver">Guardar configuración</button></form></section>
  <section className="admin-orders"><h2>Ventas</h2><div className="admin-actions"><button className="btn btn-dark btn-silver" onClick={downloadReport}>Descargar Excel</button><button className="btn btn-dark btn-silver" onClick={()=>window.print()}>Imprimir reporte</button></div><div className="table-responsive"><table><thead><tr><th>Venta</th><th>Cliente</th><th>Estado</th><th>Pago</th><th>Fecha</th><th>Total</th><th>Acciones</th></tr></thead><tbody>{orders.map(order=><tr key={order.saleCode}><td>{order.saleCode}</td><td>{order.buyerName}<br/>{order.buyerEmail}</td><td>{order.status}</td><td>{order.paymentMethod||'FLOW'}</td><td>{formatFechaChile(order.createdAt)}</td><td>{money(order.totalAmount)}</td><td><Link to={`/admin/comprobante/${encodeURIComponent(order.saleCode)}`}>Comprobante</Link>{order.status==='pagada'&&<button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>openReturn(order)}>Devolver</button>}{order.status==='pendiente_pago'&&order.paymentMethod==='BANK_TRANSFER'&&<button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>confirmTransfer(order)}>Confirmar transferencia</button>}{order.status==='pendiente_pago'&&<button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>cancelOrder(order)}>Cancelar</button>}</td></tr>)}</tbody></table></div></section>
  <section className="admin-orders"><h2>Notas de crédito internas</h2>{creditNotes.map(note=><p key={note.code}><Link to={`/admin/notas-credito/${encodeURIComponent(note.code)}`}>{note.code}</Link> • Venta {note.saleCode} • {money(note.amount)}</p>)}</section>
  {selectedOrder&&invoice&&<section className="admin-form"><h2>Devolución de venta {selectedOrder.saleCode}</h2><form onSubmit={issueCreditNote}><label>Motivo<textarea className="form-control" name="reason" required/></label>{invoice.items.map(item=><label key={item.id}>{item.title} (compradas: {item.quantity}) <input className="form-control" type="number" min="0" max={item.quantity} value={returns[item.id]||''} onChange={e=>setReturns(v=>({...v,[item.id]:e.target.value}))}/></label>)}<button className="btn btn-dark btn-silver">Emitir nota e ingresar stock</button><button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>{setSelectedOrder(null);setInvoice(null);}}>Cerrar</button></form></section>}
  <div className="table-responsive"><table><thead><tr><th>SKU</th><th>Joya</th><th>Categoría</th><th>Stock</th><th>Costo</th><th>Venta</th><th>Ganancia</th><th>%</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.sku}</td><td>{p.title}</td><td>{p.category}</td><td>{p.stock}</td><td>{money(p.costPrice)}</td><td>{money(p.price)}</td><td>{money(p.profit)}</td><td>{p.profitMarginPercent?.toFixed?.(1)||p.profitMarginPercent}%</td><td>{p.status}</td><td><button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>editProduct(p)}>Editar</button><button className="btn btn-outline-danger btn-sm" type="button" onClick={()=>setPendingDeleteProduct(p)}>Eliminar</button></td></tr>)}</tbody></table></div>
  <ConfirmDeleteDialog itemName={`el producto "${pendingDeleteProduct?.title}"`} open={Boolean(pendingDeleteProduct)} onCancel={()=>setPendingDeleteProduct(null)} onConfirm={deleteProduct}/>
 </main>
}

function Admin(){return <AdminDashboardView/>}
function AdminLayout({children}){
 const {user,logout}=useAuth();const navigate=useNavigate();const [menuOpen,setMenuOpen]=useState(false);
 const items=[
  ['/admin','Dashboard e Inventario','bi-speedometer2'],
  ['/admin/ventas','Ventas, Boletas y Notas de Crédito','bi-receipt'],
  ['/admin/usuarios','Clientes y Usuarios','bi-people'],
  ['/admin/hero-slides','Banners y Ventana Flotante','bi-images'],
  ['/admin/blog','Blog','bi-journal-richtext'],
  ['/admin/quienes-somos','Quiénes Somos','bi-card-text'],
  ['/admin/mensajes','Mensajes y Reclamos','bi-chat-left-text'],
  ['/admin/envios-impuestos','Envíos e Impuestos','bi-truck'],
  ['/admin/configuracion-pagos','Medios de Pago','bi-credit-card'],
  ['/admin/reportes','Reportes','bi-bar-chart']
 ];
 return <div className="admin-shell">
  <header className="admin-topbar navbar navbar-expand-lg"><button className="admin-menu-toggle btn btn-outline-secondary" type="button" aria-label="Abrir navegación" aria-expanded={menuOpen} onClick={()=>setMenuOpen(value=>!value)}><i className="bi bi-list"/></button><strong>R Joyas de Plata <span>• Administración</span></strong><div className="admin-topbar__actions"><span className="badge text-bg-light border">{import.meta.env.MODE==='production'?'PRODUCCIÓN':'DESARROLLO'}</span><a className="btn btn-sm btn-outline-secondary" href="/" target="_blank" rel="noreferrer">Ver Tienda</a><button className="btn btn-sm btn-dark" type="button" onClick={()=>{logout();navigate('/login');}}>Cerrar sesión</button><small>{user?.name}</small></div></header>
  <div className="admin-workspace"><aside className={`admin-sidebar${menuOpen?' is-open':''}`} aria-label="Navegación administrativa"><div className="admin-sidebar__label">PANEL DE CONTROL</div><nav className="nav flex-column">{items.map(([path,label,icon])=><Link className="nav-link" key={path} to={path} onClick={()=>setMenuOpen(false)}><i className={`bi ${icon}`} aria-hidden="true"/><span>{label}</span></Link>)}</nav></aside><div className="admin-content">{children}</div></div>
 </div>;
}

function LogisticsAdmin(){
 const [config,setConfig]=useState(null),[drafts,setDrafts]=useState({});
 const [query,setQuery]=useState(''),[region,setRegion]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [saving,setSaving]=useState(false),[savingRateId,setSavingRateId]=useState(null),[savedRateId,setSavedRateId]=useState(null),[page,setPage]=useState(1);
 useEffect(()=>{api('/admin/logistics').then(setConfig).catch(err=>setError(err.message));},[]);
 const updateGlobal=async e=>{e.preventDefault();setSaving(true);setError('');try{const saved=await api('/admin/logistics/config',{method:'PUT',body:JSON.stringify({shippingEnabled:config.shippingEnabled,vatEnabled:config.vatEnabled,vatRatePercent:Number(config.vatRatePercent),payOnReceiptEnabled:config.payOnReceiptEnabled})});setConfig(saved);setNotice('Configuración general actualizada.');}catch(err){setError(err.message);}finally{setSaving(false);}};
 const updateRate=async rate=>{const value=drafts[rate.id]||rate;setSavingRateId(rate.id);setSavedRateId(null);setError('');try{const saved=await api(`/admin/logistics/rates/${rate.id}`,{method:'PUT',body:JSON.stringify({shippingCost:Number(value.shippingCost),enabled:value.enabled})});setConfig(current=>({...current,rates:current.rates.map(item=>item.id===saved.id?saved:item)}));setDrafts(current=>{const next={...current};delete next[rate.id];return next;});setSavedRateId(rate.id);setNotice(`Tarifa de ${saved.commune} guardada.`);}catch(err){setError(err.message);}finally{setSavingRateId(null);}};
 const regions=[...new Set((config?.rates||[]).map(rate=>rate.region))];
 const filtered=(config?.rates||[]).filter(rate=>(!region||rate.region===region)&&(!query||`${rate.region} ${rate.commune}`.toLowerCase().includes(query.toLowerCase())));
 const pageSize=25,pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)),shown=filtered.slice((page-1)*pageSize,page*pageSize);
 if(!config)return <main className="admin-page container-fluid"><h1>Envíos e impuestos</h1>{error||'Cargando configuración…'}</main>;
 return <main className="admin-page container-fluid"><div className="admin-page-heading"><div><span className="text-secondary small">OPERACIÓN</span><h1>Envíos e Impuestos</h1></div></div>{error&&<div className="alert alert-danger" role="alert">{error}</div>}{notice&&<div className="alert alert-success" role="status">{notice}</div>}
  <form className="card admin-card mb-4" onSubmit={updateGlobal}><div className="card-header"><h2 className="h5 mb-0">Configuración global</h2></div><div className="card-body row g-3 align-items-center">
   <div className="col-md-4"><div className="form-check form-switch"><input className="form-check-input" id="shipping-enabled" type="checkbox" checked={config.shippingEnabled} onChange={e=>setConfig({...config,shippingEnabled:e.target.checked})}/><label className="form-check-label" htmlFor="shipping-enabled">Cobrar envío al cliente</label></div></div>
   <div className="col-md-4"><div className="form-check form-switch"><input className="form-check-input" id="vat-enabled" type="checkbox" checked={config.vatEnabled} onChange={e=>setConfig({...config,vatEnabled:e.target.checked})}/><label className="form-check-label" htmlFor="vat-enabled">Desglosar IVA</label></div></div>
   <div className="col-md-4"><label className="form-label" htmlFor="vat-rate">Tasa de IVA (%)</label><input className="form-control form-control-sm" id="vat-rate" type="number" min="0" max="100" step="0.01" value={config.vatRatePercent} onChange={e=>setConfig({...config,vatRatePercent:e.target.value})}/></div>
   <div className="col-12"><div className="form-check form-switch"><input className="form-check-input" id="pay-on-receipt" type="checkbox" checked={config.payOnReceiptEnabled} onChange={e=>setConfig({...config,payOnReceiptEnabled:e.target.checked})}/><label className="form-check-label" htmlFor="pay-on-receipt">Habilitar envío por pagar al courier</label></div></div>
  </div><div className="card-footer text-end"><button className="btn btn-primary" disabled={saving}>{saving?'Guardando…':'Guardar configuración'}</button></div></form>
  <section className="card admin-card"><div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2"><div><h2 className="h5 mb-1">Tarifas por comuna</h2><small className="text-secondary">{filtered.length} comunas. El directorio inicial contiene 346; activa y asigna una tarifa antes de habilitar despachos.</small></div><div className="d-flex flex-wrap gap-2"><input className="form-control form-control-sm admin-search" aria-label="Buscar comuna" placeholder="Buscar por región o comuna" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/><select className="form-select form-select-sm admin-category" aria-label="Filtrar por región" value={region} onChange={e=>{setRegion(e.target.value);setPage(1);}}><option value="">Todas las regiones</option>{regions.map(item=><option key={item}>{item}</option>)}</select></div></div>
   <div className="table-responsive"><table className="table table-sm table-hover align-middle mb-0"><thead><tr><th>Región</th><th>Comuna</th><th>Tarifa CLP</th><th>Cobertura activa</th><th>Acción</th></tr></thead><tbody>{shown.map(rate=>{const draft=drafts[rate.id]||rate;return <tr key={rate.id}><td>{rate.region}</td><th scope="row">{rate.commune}</th><td><input className="form-control form-control-sm admin-rate-input" aria-label={`Tarifa ${rate.commune}`} type="number" min="0" step="1" value={draft.shippingCost} onChange={e=>{setSavedRateId(null);setDrafts(current=>({...current,[rate.id]:{...draft,shippingCost:e.target.value}}));}}/></td><td><div className="form-check form-switch"><input className="form-check-input" aria-label={`Activar cobertura ${rate.commune}`} type="checkbox" checked={draft.enabled} onChange={e=>{setSavedRateId(null);setDrafts(current=>({...current,[rate.id]:{...draft,enabled:e.target.checked}}));}}/></div></td><td><button className={`btn btn-sm ${savedRateId===rate.id?'btn-success':'btn-primary'}`} type="button" disabled={savingRateId===rate.id} onClick={()=>updateRate(rate)}>{savingRateId===rate.id?'Guardando…':savedRateId===rate.id?'Guardado ✓':'Guardar'}</button></td></tr>;})}{filtered.length===0&&<tr><td className="text-center text-secondary py-4" colSpan="5">No hay comunas que coincidan.</td></tr>}</tbody></table></div>
   <div className="card-footer d-flex justify-content-between align-items-center"><small className="text-secondary">Página {page} de {pageCount} · mostrando {shown.length} de {filtered.length}</small><nav aria-label="Paginación de comunas"><ul className="pagination pagination-sm mb-0"><li className={`page-item${page===1?' disabled':''}`}><button className="page-link" type="button" disabled={page===1} onClick={()=>setPage(value=>Math.max(1,value-1))}>Anterior</button></li><li className={`page-item${page===pageCount?' disabled':''}`}><button className="page-link" type="button" disabled={page===pageCount} onClick={()=>setPage(value=>Math.min(pageCount,value+1))}>Siguiente</button></li></ul></nav></div>
  </section>
 </main>;
}

function AdminUsers(){
 const blank={name:'',email:'',password:'',role:'customer',rut:'',phone:'',active:true};
 const [users,setUsers]=useState([]),[form,setForm]=useState(blank),[editing,setEditing]=useState(null),[error,setError]=useState('');
 const load=()=>api('/admin/users').then(setUsers).catch(err=>setError(err.message));
 useEffect(()=>{load();},[]);
 const submit=async e=>{e.preventDefault();setError('');try{const saved=await api(editing?`/admin/users/${editing}`:'/admin/users',{method:editing?'PUT':'POST',body:JSON.stringify(form)});setUsers(current=>editing?current.map(user=>user.id===saved.id?saved:user):[saved,...current]);setForm(blank);setEditing(null);}catch(err){setError(err.message);}};
 const edit=user=>{setEditing(user.id);setForm({name:user.name,email:user.email,password:'',role:user.role,rut:user.rut||'',phone:user.phone||'',active:user.active});};
 const [pendingDeleteUser,setPendingDeleteUser]=useState(null);
 const remove=async()=>{if(!pendingDeleteUser)return;try{await api(`/admin/users/${pendingDeleteUser.id}`,{method:'DELETE'});setUsers(current=>current.filter(item=>item.id!==pendingDeleteUser.id));}catch(err){setError(err.message);}setPendingDeleteUser(null);};
 return <main className="admin"><h1>Usuarios</h1>{error&&<div className="alert alert-danger" role="alert">{error}</div>}
  <form className="admin-form" onSubmit={submit}>
   <h2>{editing?'Editar usuario':'Crear usuario'}</h2>
   <input className="form-control" required placeholder="Nombre" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
   <input className="form-control" required type="email" placeholder="Correo" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
   <input className="form-control" type="password" minLength="8" required={!editing} placeholder={editing?'Nueva contraseña (opcional)':'Contraseña inicial (mín. 8 caracteres)'} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
   <select className="form-select" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="customer">Cliente</option><option value="admin">Administrador</option></select>
   <input className="form-control" placeholder="RUT" value={form.rut} onChange={e=>setForm({...form,rut:e.target.value})}/>
   <input className="form-control" placeholder="Teléfono" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/>
   <label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/><span className="form-check-label">Cuenta activa</span></label>
   <div className="d-flex gap-2"><button className="btn btn-primary" type="submit">{editing?'Actualizar':'Crear usuario'}</button>{editing&&<button className="btn btn-outline-secondary btn-sm" type="button" onClick={()=>{setEditing(null);setForm(blank);}}>Cancelar</button>}</div>
  </form>
  <div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Activo</th><th>RUT</th><th>Teléfono</th><th>Acciones</th></tr></thead><tbody>{users.map(user=><tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{user.role}</td><td>{user.active?'Sí':'No'}</td><td>{user.rut}</td><td>{user.phone}</td><td className="text-nowrap"><button className="btn btn-outline-secondary btn-sm me-1" type="button" onClick={()=>edit(user)}>Editar</button><button className="btn btn-outline-danger btn-sm" type="button" onClick={()=>setPendingDeleteUser(user)}>Eliminar</button></td></tr>)}</tbody></table></div>
  <ConfirmDeleteDialog itemName={`la cuenta ${pendingDeleteUser?.email}`} open={Boolean(pendingDeleteUser)} onCancel={()=>setPendingDeleteUser(null)} onConfirm={remove}/>
 </main>;
}

function AdminMessages(){
 const [messages,setMessages]=useState([]),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [dates,setDates]=useState({from:'',to:''}),[busy,setBusy]=useState(false);
 useEffect(()=>{api('/admin/contact-messages').then(setMessages).catch(err=>setError(err.message));},[]);
 const update=async(message,status)=>{setError('');setNotice('');try{const saved=await api(`/admin/contact-messages/${message.id}?status=${status}`,{method:'PATCH'});setMessages(current=>current.map(item=>item.id===saved.id?saved:item));setNotice('Estado del mensaje actualizado.');}catch(err){setError(err.message);}};
 const filtered=messages.filter(message=>{const date=String(message.createdAt||'').slice(0,10);return(!dates.from||date>=dates.from)&&(!dates.to||date<=dates.to);});
 const exportMessages=async()=>{setBusy(true);setError('');try{await downloadAdminReport({...dates,section:'messages'});}catch(err){setError(err.message);}finally{setBusy(false);}};
 return <main className="admin-page container-fluid admin-messages-page">
  <div className="print-branding"><BrandLogo variant="dark"/></div>
  <div className="admin-page-heading"><div><span className="text-secondary small">ATENCIÓN</span><h1>Mensajes y Reclamos</h1></div></div>
  {error&&<div className="alert alert-danger" role="alert">{error}</div>}{notice&&<div className="alert alert-success" role="status">{notice}</div>}
  <section className="card admin-card mb-3 no-print"><div className="card-body d-flex flex-wrap align-items-end gap-3">
   <label className="admin-filter">Desde<input className="form-control form-control-sm" type="date" value={dates.from} onChange={event=>setDates({...dates,from:event.target.value})}/></label>
   <label className="admin-filter">Hasta<input className="form-control form-control-sm" type="date" value={dates.to} onChange={event=>setDates({...dates,to:event.target.value})}/></label>
   <button className="btn btn-outline-secondary" type="button" onClick={()=>setDates({from:'',to:''})}>Limpiar fechas</button>
   <button className="btn btn-outline-secondary ms-auto" type="button" onClick={()=>window.print()}>Imprimir mensajes</button>
   <button className="btn btn-primary" type="button" disabled={busy} onClick={exportMessages}>{busy?'Exportando…':'Exportar Excel'}</button>
  </div></section>
  <section className="card admin-card admin-message-print"><div className="card-header d-flex justify-content-between align-items-center"><h2 className="h5 mb-0">Mensajes y reclamos</h2><small className="text-secondary">{filtered.length} registros</small></div>
   <div className="table-responsive"><table className="table table-sm table-hover align-middle mb-0"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Mensaje</th><th>Estado</th><th className="no-print">Acción</th></tr></thead><tbody>{filtered.map(message=><tr key={message.id}><td>{formatFechaChile(message.createdAt)}</td><td>{message.type}</td><td>{message.name}<br/>{message.email}</td><td>{message.message}</td><td><span className={`badge ${message.status==='RESUELTO'?'text-bg-success':message.status==='NUEVO'?'text-bg-warning':'text-bg-secondary'}`}>{message.status}</span></td><td className="no-print"><select className="form-select form-select-sm" aria-label={`Estado del mensaje de ${message.name}`} value={message.status} onChange={event=>update(message,event.target.value)}><option>NUEVO</option><option>EN_REVISION</option><option>RESUELTO</option></select></td></tr>)}</tbody></table></div>
  </section>
 </main>;
}

export function AdminReports(){
 const [range,setRange]=useState('all'),[dates,setDates]=useState({from:'',to:''}),[error,setError]=useState('');
 const [report,setReport]=useState({orders:[],notes:[],users:[],products:[],messages:[]}),[profitability,setProfitability]=useState(null),[activeTab,setActiveTab]=useState('sales'),[printReport,setPrintReport]=useState('');
 useEffect(()=>{Promise.all([api('/admin/orders'),api('/admin/credit-notes'),api('/admin/users'),api('/admin/products'),api('/admin/contact-messages')]).then(([orders,notes,users,products,messages])=>setReport({orders,notes,users,products,messages})).catch(err=>setError(err.message));},[]);
 useEffect(()=>{const query=new URLSearchParams();if(dates.from)query.set('from',dates.from);if(dates.to)query.set('to',dates.to);const suffix=query.toString();api(`/admin/reports/profitability${suffix?`?${suffix}`:''}`).then(setProfitability).catch(err=>setError(err.message));},[dates.from,dates.to]);
 const setPreset=value=>{setRange(value);const to=chileToday();let from='';if(value!=='all'){const start=new Date(`${to}T12:00:00`);if(value==='week')start.setDate(start.getDate()-((start.getDay()+6)%7));else if(value==='month')start.setDate(1);else if(value==='year')start.setMonth(0,1);from=`${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,'0')}-${String(start.getDate()).padStart(2,'0')}`;}setDates({from,to:value==='all'?'':to});};
 const download=async(section='all')=>{setError('');try{await downloadAdminReport({...dates,section});}catch(err){setError(err.message);}};
 const isInRange=value=>{if(!value)return true;const date=String(value).slice(0,10);return(!dates.from||date>=dates.from)&&(!dates.to||date<=dates.to);};
 const print=section=>{setPrintReport(section);setTimeout(()=>window.print(),0);};
 useEffect(()=>{const clearPrintMode=()=>setPrintReport('');window.addEventListener('afterprint',clearPrintMode);return()=>window.removeEventListener('afterprint',clearPrintMode);},[]);
 const sales=report.orders.filter(item=>isInRange(item.createdAt));
 const paidSales=sales.filter(item=>['pagada','devuelta_nc'].includes(String(item.status).toLowerCase()));
 const notes=report.notes.filter(item=>isInRange(item.createdAt));
 const users=report.users.filter(item=>isInRange(item.createdAt));
 const messages=report.messages.filter(item=>isInRange(item.createdAt));
 const sumSales=field=>paidSales.reduce((sum,item)=>sum+Number(item[field]||0),0);
 const reportActions=section=><div className="d-flex gap-2 no-print"><button className="btn btn-outline-secondary btn-sm" onClick={()=>print(section)}>Imprimir</button><button className="btn btn-primary btn-sm" onClick={()=>download(section)}>Exportar Excel</button></div>;
 return <main className={`admin reports-page${printReport?` reports-page--print-${printReport}`:''}`}>
  <div className="print-branding"><BrandLogo variant="dark"/></div>
  <div className="no-print"><h1>Dashboard & reportes</h1><p>Filtra por fecha y revisa cada informe por separado.</p>{error&&<div className="alert alert-danger" role="alert">{error}</div>}</div>
  <div className="report-controls no-print"><label>Período<select className="form-select" value={range} onChange={e=>setPreset(e.target.value)}><option value="today">Hoy</option><option value="week">Semana</option><option value="month">Mes</option><option value="year">Año</option><option value="all">Todo</option><option value="custom">Personalizado</option></select></label><label>Desde<input className="form-control" type="date" value={dates.from} onChange={e=>{setRange('custom');setDates({...dates,from:e.target.value});}}/></label><label>Hasta<input className="form-control" type="date" value={dates.to} onChange={e=>{setRange('custom');setDates({...dates,to:e.target.value});}}/></label><button className="btn btn-primary" onClick={()=>download('all')}>Exportar Excel consolidado</button><button className="btn btn-outline-secondary" onClick={()=>print('all')}>Imprimir consolidado</button></div>
  <section className="kpis no-print"><article><span>Ventas pagadas</span><strong>{paidSales.length}</strong></article><article><span>Notas de crédito</span><strong>{notes.length}</strong></article><article><span>Clientes / mensajes</span><strong>{users.length} / {messages.length}</strong></article></section>
  <div className="report-tabs no-print" role="tablist" aria-label="Tipo de reporte">
   <button className={`btn ${activeTab==='sales'?'btn-dark':'btn-outline-secondary'}`} role="tab" aria-selected={activeTab==='sales'} onClick={()=>setActiveTab('sales')}>Ventas</button>
   <button className={`btn ${activeTab==='credit-notes'?'btn-dark':'btn-outline-secondary'}`} role="tab" aria-selected={activeTab==='credit-notes'} onClick={()=>setActiveTab('credit-notes')}>Notas de crédito</button>
   <button className={`btn ${activeTab==='profitability'?'btn-dark':'btn-outline-secondary'}`} role="tab" aria-selected={activeTab==='profitability'} onClick={()=>setActiveTab('profitability')}>Ganancias</button>
  </div>
  <section className={`admin-orders report-section${activeTab==='sales'?'':' report-tab-inactive'}`} data-report="sales">
   <div className="admin-actions"><h2>Ventas y boletas</h2>{reportActions('sales')}</div>
   <section className="kpis report-financial-kpis"><article><span>Ingresos brutos cobrados</span><strong>{money(sumSales('totalAmount'))}</strong></article><article><span>Neto</span><strong>{money(sumSales('netAmount'))}</strong></article><article><span>IVA</span><strong>{money(sumSales('taxAmount'))}</strong></article><article><span>Despacho</span><strong>{money(sumSales('shippingCost'))}</strong></article></section>
   <div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>Venta</th><th>Cliente</th><th>Medio de pago</th><th>Estado</th><th>Fecha</th><th>Total</th></tr></thead><tbody>
    {sales.map(item=><tr key={item.saleCode}><td>{item.saleCode}</td><td>{item.buyerName} · {item.buyerEmail}</td><td>{item.paymentMethod||'—'}</td><td>{String(item.status||'').replaceAll('_',' ')}</td><td>{formatFechaChile(item.createdAt)}</td><td>{money(item.totalAmount)}</td></tr>)}
    {sales.length===0&&<tr><td colSpan="6" className="text-center">No hay ventas para este período.</td></tr>}
   </tbody></table></div>
   <SalesPrintTotals sales={sales} formatMoney={money}/>
  </section>
  <section className={`admin-orders report-section${activeTab==='credit-notes'?'':' report-tab-inactive'}`} data-report="credit-notes">
   <div className="admin-actions"><h2>Notas de crédito</h2>{reportActions('credit-notes')}</div>
   <div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>Código NC</th><th>Venta</th><th>Cliente</th><th>Motivo</th><th>Fecha</th><th>Total</th></tr></thead><tbody>
    {notes.map(item=><tr key={item.code}><td>{item.code}</td><td>{item.saleCode}</td><td>{item.buyerName||'—'}</td><td>{item.reason}</td><td>{formatFechaChile(item.createdAt)}</td><td>{money(item.amount)}</td></tr>)}
    {notes.length===0&&<tr><td colSpan="6" className="text-center">No hay notas de crédito para este período.</td></tr>}
   </tbody></table></div>
   <CreditNotesPrintTotals notes={notes} formatMoney={money}/>
  </section>
  <section className={`admin-orders report-section${activeTab==='profitability'?'':' report-tab-inactive'}`} data-report="profitability">
   <div className="admin-actions"><h2>Rentabilidad por producto vendido</h2>{reportActions('profitability')}</div>
   <section className="kpis report-financial-kpis"><article><span>Unidades vendidas</span><strong>{profitability?.unitsSold||0}</strong></article><article><span>Ingreso total</span><strong>{money(profitability?.incomeTotal)}</strong></article><article><span>Costo total</span><strong>{money(profitability?.costTotal)}</strong></article><article><span>Ganancia neta · Margen</span><strong>{money(profitability?.netProfit)} · {Number(profitability?.marginPercent||0).toFixed(2)}%</strong></article></section>
   <div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>SKU</th><th>Producto</th><th>Unidades</th><th>Ingreso total</th><th>Costo total</th><th>Ganancia neta</th><th>Margen</th><th>Costo</th></tr></thead><tbody>{(profitability?.products||[]).map((item,index)=><tr key={`${item.sku}-${index}`}><td>{item.sku}</td><td>{item.title}</td><td>{item.unitsSold}</td><td>{money(item.incomeTotal)}</td><td>{money(item.costTotal)}</td><td>{money(item.netProfit)}</td><td>{Number(item.marginPercent||0).toFixed(2)}%</td><td>{item.costMissing?'No registrado (considerado $0)':'Registrado'}</td></tr>)}{!profitability?.products?.length&&<tr><td colSpan="8" className="text-center">{profitability?'No hay productos vendidos para este período.':'Cargando rentabilidad…'}</td></tr>}</tbody></table></div>
  </section>
  <section className="admin-orders report-section" data-report="users"><div className="admin-actions"><h2>Clientes y usuarios</h2>{reportActions('users')}</div><div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>RUT</th><th>Teléfono</th><th>Proveedor</th></tr></thead><tbody>{users.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.email}</td><td>{item.role}</td><td>{item.rut}</td><td>{item.phone}</td><td>{item.authProvider}</td></tr>)}</tbody></table></div><div className="report-print-totals"><strong>Total de usuarios registrados: {users.length}</strong></div></section>
  <section className="admin-orders report-section" data-report="catalog"><div className="admin-actions"><h2>Catálogo e inventario actual</h2>{reportActions('catalog')}</div><div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>SKU</th><th>Producto</th><th>Stock</th><th>Costo</th><th>Precio</th><th>Valorización costo</th></tr></thead><tbody>{report.products.map(item=><tr key={item.id}><td>{item.sku}</td><td>{item.title}</td><td>{item.stock}</td><td>{money(item.costPrice)}</td><td>{money(item.price)}</td><td>{money(Number(item.costPrice||0)*Number(item.stock||0))}</td></tr>)}</tbody></table></div><div className="report-print-totals"><strong>Resumen del inventario actual</strong><div>Total de productos: {report.products.length}</div><div>Total de unidades en stock: {report.products.reduce((sum,item)=>sum+Number(item.stock||0),0)}</div><div>Valorización del inventario al costo: {money(report.products.reduce((sum,item)=>sum+Number(item.costPrice||0)*Number(item.stock||0),0))}</div><div>Productos sin costo registrado: {report.products.filter(item=>item.costPrice==null).length}</div></div></section>
  <section className="admin-orders report-section" data-report="messages"><div className="admin-actions"><h2>Mensajes y reclamos</h2>{reportActions('messages')}</div><div className="table-responsive"><table className="table table-sm table-hover align-middle"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Estado</th><th>Mensaje</th></tr></thead><tbody>{messages.map(item=><tr key={item.id}><td>{formatFechaChile(item.createdAt)}</td><td>{item.type}</td><td>{item.name} · {item.email}</td><td>{item.status}</td><td>{item.message}</td></tr>)}</tbody></table></div></section>
 </main>;
}

function SalesAdmin(){return <AdminSalesView/>}

function LegacyAdminPayments(){
 const [settings,setSettings]=useState({apiKey:'',secretKey:'',environment:'SANDBOX',businessEmail:'',bankAccountDetails:''});
 const [configured,setConfigured]=useState({apiKeyConfigured:false,secretKeyConfigured:false,environment:'SANDBOX'}),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{api('/admin/payment-settings').then(saved=>{setConfigured(saved);setSettings(value=>({...value,environment:saved.environment,businessEmail:saved.businessEmail||'',bankAccountDetails:saved.bankAccountDetails||''}));}).catch(err=>setError(err.message));},[]);
 const save=async e=>{e.preventDefault();try{const result=await api('/admin/payment-settings',{method:'PUT',body:JSON.stringify({...settings,clearApiKey:false,clearSecretKey:false})});setConfigured(result);setSettings(value=>({...value,apiKey:'',secretKey:''}));setNotice('Configuración guardada; las claves no se muestran.');}catch(err){setError(err.message);}};
 return <main className="admin"><h1>Configuración Flow.cl</h1>{error&&<div className="alert" role="alert">{error}</div>}{notice&&<div className="success">{notice}</div>}<p>Entorno {configured.environment}; API key {configured.apiKeyConfigured?'configurada':'no configurada'}, secret {configured.secretKeyConfigured?'configurado':'no configurado'}.</p><form className="admin-form" onSubmit={save}><select className="form-select" value={settings.environment} onChange={e=>setSettings({...settings,environment:e.target.value})}><option value="SANDBOX">Sandbox</option><option value="PRODUCTION">Producción</option></select><input className="form-control" type="password" autoComplete="new-password" placeholder="Nueva Flow API key (opcional)" value={settings.apiKey} onChange={e=>setSettings({...settings,apiKey:e.target.value})}/><input className="form-control" type="password" autoComplete="new-password" placeholder="Nueva Flow secret key (opcional)" value={settings.secretKey} onChange={e=>setSettings({...settings,secretKey:e.target.value})}/><input className="form-control" type="email" placeholder="Correo del negocio" value={settings.businessEmail} onChange={e=>setSettings({...settings,businessEmail:e.target.value})}/><textarea className="form-control" placeholder="Datos de transferencia" value={settings.bankAccountDetails} onChange={e=>setSettings({...settings,bankAccountDetails:e.target.value})}/><button className="btn btn-dark btn-silver">Guardar configuración</button></form></main>;
}
function AdminPayments(){return <PaymentMethodsAdminView/>}

function WhatsAppWidget(){const [open,setOpen]=useState(false);return <div className="whatsapp-widget">{open&&<div className="chat"><strong>Asistente R Joyas</strong><p>¿Qué necesitas? Plata 925, tallas, envíos, pagos o grabados.</p><a href="https://wa.me/56972645760?text=Hola%20Rodrigo%2C%20quiero%20una%20consulta" target="_blank" rel="noreferrer">Hablar con Rodrigo</a></div>}<button className="btn btn-outline-secondary btn-sm" aria-label="Abrir asistente de WhatsApp" onClick={()=>setOpen(v=>!v)}><i className="bi bi-whatsapp"></i></button></div>}
function AppRoutes(){
 const {pathname}=useLocation();const isAdmin=pathname.startsWith('/admin');
 useEffect(()=>{
  const seo={
   '/': ['R Joyas de Plata | Joyería en Plata Nacional 925 en Chile','Joyas exclusivas en Plata 925 con envío a todo Chile.'],
   '/catalogo': ['Catálogo de Joyas | R Joyas de Plata','Explora aros, pulseras, collares, anillos y dijes en Plata 925.'],
   '/descuentos': ['Ofertas en Joyas de Plata | R Joyas de Plata','Descubre ofertas y descuentos en joyas de Plata 925.'],
   '/blog': ['Blog de Joyería | R Joyas de Plata','Consejos, novedades y cuidados para tus joyas de Plata 925.'],
   '/quienes-somos': ['Quiénes Somos | R Joyas de Plata','Conoce R Joyas de Plata y nuestra joyería en Plata 925.'],
   '/contacto': ['Contacto | R Joyas de Plata','Contacta a R Joyas de Plata para resolver tus consultas.']
  };
  const [title,description]=seo[pathname]||['R Joyas de Plata | Joyería en Plata 925', 'Joyas exclusivas en Plata 925 con envío a todo Chile.'];
  document.title=title;
  document.querySelector('meta[name="description"]')?.setAttribute('content',description);
  const canonical=`https://r-joyas.vercel.app${pathname==='/'?'':pathname}`;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content',title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content',description);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content',canonical);
 },[pathname]);
 return <>{!isAdmin&&<><Navbar/><PromoModal/></>}<Routes>
  <Route path="/" element={<Home/>}/><Route path="/catalogo" element={<Catalog/>}/><Route path="/joyas/:slug" element={<Detail/>}/><Route path="/descuentos" element={<Discounts/>}/>
  <Route path="/quienes-somos" element={<AboutPage/>}/><Route path="/blog" element={<BlogPage/>}/><Route path="/Blog" caseSensitive element={<BlogPage/>}/><Route path="/blog/:slug" element={<BlogArticlePage/>}/><Route path="/contacto" element={<Contact/>}/>
  <Route path="/login" element={<Login/>}/><Route path="/registro" element={<Register/>}/><Route path="/olvide-contrasena" element={<ForgotPassword/>}/><Route path="/perfil" element={<Protected><Profile/></Protected>}/>
  <Route path="/carrito" element={<CartPage/>}/><Route path="/checkout" element={<Checkout/>}/><Route path="/comprobante/:saleCode" element={<ReceiptPage/>}/>
  <Route path="/admin/notas-credito/:code" element={<Protected admin><AdminLayout><CreditNoteReceipt/></AdminLayout></Protected>}/>
  <Route path="/admin/comprobante/:saleCode" element={<Protected admin><AdminLayout><ReceiptPage admin/></AdminLayout></Protected>}/>
  <Route path="/admin" element={<Protected admin><AdminLayout><Admin/></AdminLayout></Protected>}/>
  <Route path="/admin/ventas" element={<Protected admin><AdminLayout><SalesAdmin/></AdminLayout></Protected>}/>
  <Route path="/admin/usuarios" element={<Protected admin><AdminLayout><AdminUsers/></AdminLayout></Protected>}/>
  <Route path="/admin/hero-slides" element={<Protected admin><AdminLayout><CampaignAdmin type="hero"/></AdminLayout></Protected>}/>
  <Route path="/admin/promo-modal" element={<Protected admin><AdminLayout><CampaignAdmin type="promo"/></AdminLayout></Protected>}/>
  <Route path="/admin/blog" element={<Protected admin><AdminLayout><AdminBlogPage/></AdminLayout></Protected>}/>
  <Route path="/admin/quienes-somos" element={<Protected admin><AdminLayout><AdminAboutPage/></AdminLayout></Protected>}/>
  <Route path="/admin/mensajes" element={<Protected admin><AdminLayout><AdminMessages/></AdminLayout></Protected>}/>
  <Route path="/admin/envios-impuestos" element={<Protected admin><AdminLayout><LogisticsAdmin/></AdminLayout></Protected>}/>
  <Route path="/admin/configuracion-pagos" element={<Protected admin><AdminLayout><AdminPayments/></AdminLayout></Protected>}/>
  <Route path="/admin/reportes" element={<Protected admin><AdminLayout><AdminReports/></AdminLayout></Protected>}/>
  <Route path="/admin/carritos-abandonados" element={<Protected admin><AdminLayout><Simple title="Carritos abandonados"><p>Gestión de recordatorios pendiente de conexión a un proveedor de correo.</p></Simple></AdminLayout></Protected>}/>
 </Routes>{!isAdmin&&<><CartDrawer/><WhatsAppWidget/><Footer/></>}</>;
}
export default function App(){return <BrowserRouter><AuthProvider><CartProvider><AppRoutes/></CartProvider></AuthProvider></BrowserRouter>}
