import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronDown, Heart, Menu, Minus, Plus, Search, ShoppingBag, Star, Trash2, Truck, UserRound, X } from 'lucide-react';
import { lifestyles, defaultLogoUrl, isGeneratedProductImage, productImageAlt, type Product } from '../shared/catalog';
import { api, money, useStore } from './store';

export function Logo() {
  const { settings } = useStore();
  return <Link to="/" className="logo" aria-label={`${settings.brandName || "it's maxam"} home`}>
    <img src={settings.logoUrl || defaultLogoUrl} alt={settings.brandName || "it's maxam"} fetchPriority="high"/>
  </Link>;
}

export function ProductPhoto({ src, alt, className = '', sizes = '(max-width: 800px) 45vw, 23vw', priority = false }: { src?: string; alt: string; className?: string; sizes?: string; priority?: boolean }) {
  const [failedSource, setFailedSource] = useState<string>();
  const responsiveLocalImage = src?.startsWith('/images/products/') && src.endsWith('.webp');
  return src && failedSource !== src
    ? <img className={`product-photo ${className}`.trim()} src={src} alt={alt} title={alt || undefined}
        srcSet={responsiveLocalImage ? `${src.replace(/\.webp$/, '-480.webp')} 480w, ${src} 1024w` : undefined}
        sizes={responsiveLocalImage ? sizes : undefined} width={responsiveLocalImage ? 1024 : undefined} height={responsiveLocalImage ? 1024 : undefined}
        loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" onError={() => setFailedSource(src)}/>
    : <span className={`photo-unavailable ${className}`.trim()} role="img" aria-label={src ? 'Product image could not be loaded' : 'No product image available'}>{src ? 'Product image could not be loaded' : 'Product image not yet added'}</span>;
}

export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prior = document.activeElement as HTMLElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,textarea,[tabindex="0"]');
        if (!elements?.length) return;
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', key);
    return () => { document.body.style.overflow = old; document.removeEventListener('keydown', key); prior?.focus(); };
  }, [onClose]);
  return <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.div initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`drawer ${wide ? 'wide' : ''}`}>
      <div className="drawer-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X/></button></div>{children}
    </motion.div>
  </div>;
}

export function Header() {
  const { categories, products, settings, count, setCartOpen, wishlist } = useStore();
  const [menu, setMenu] = useState('');
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const location = useLocation();
  useEffect(() => { setMenu(''); setMobile(false); setSearch(false); }, [location.pathname]);
  const navigation = settings.navigation?.length ? settings.navigation : [
    { label: 'New In', href: '/collections/new-in' }, { label: 'Shop', href: '/collections/all' },
    { label: 'Lifestyle', href: '/collections/everyday-living' }, { label: 'Gifting', href: '/collections/gifting' },
    { label: 'Support', href: '/support' }, { label: 'Find a Store', href: '/stores' }, { label: 'Our Story', href: '/our-story' },
  ];
  const menuFeature = products.find(product => product.category === 'living' && product.images[0]) || products.find(product => product.images[0]);
  return <>
    <div className="announcement"><div className="announcement-track">{Array.from({ length: 4 }, (_, index) => <span key={index}>{settings.announcement || 'Thoughtfully designed essentials for your everyday.'}<span className="announcement-spark">✦</span>Meet the Maxam concept collection <span className="announcement-spark">✦</span></span>)}</div></div>
    <header className="header" onMouseLeave={() => setMenu('')}>
      <div className="header-main">
        <button className="icon-button mobile-menu" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu/></button><Logo/>
        <nav className="desktop-nav" aria-label="Main navigation">{navigation.map((item: { label: string; href: string }) => <div className="nav-item" key={item.label}>
          <Link to={item.href} onMouseEnter={() => setMenu(['Shop', 'Lifestyle', 'New In', 'Support'].includes(item.label) ? item.label : '')} onFocus={() => setMenu('')} className={item.label === 'New In' ? 'new-nav' : ''}>{item.label}</Link>
          {['Shop', 'Lifestyle', 'New In', 'Support'].includes(item.label) && <button aria-label={`Open ${item.label} menu`} aria-expanded={menu === item.label} onClick={() => setMenu(menu === item.label ? '' : item.label)}><ChevronDown size={12}/></button>}
        </div>)}</nav>
        <div className="header-actions">
          <button className="icon-button" onClick={() => { setSearch(true); setMenu(''); }} aria-label="Search products"><Search size={21}/></button>
          <Link className="icon-button account-icon" to="/account" aria-label="Your account"><UserRound size={21}/></Link>
          <Link className="icon-button wishlist-icon" to="/wishlist" aria-label={`Wishlist with ${wishlist.length} items`}><Heart size={21}/></Link>
          <button className="icon-button bag-button" onClick={() => setCartOpen(true)} aria-label={`Open bag with ${count} items`}><ShoppingBag size={21}/><span className="bag-count">{count}</span></button>
        </div>
      </div>
      {menu && <div className="mega-menu" onKeyDown={event => event.key === 'Escape' && setMenu('')}>
        <div className="mega-content">
          {menu === 'Shop' ? <>
            <div className="mega-title"><span className="eyebrow">THE MAXAM COLLECTION</span><h2>Thoughtful essentials.<br/>For every day.</h2><Link className="text-link" to="/collections/all">Explore every category</Link></div>
            <div className="mega-categories">{categories.map(category => <div key={category.slug}><Link className="mega-category" to={`/collections/${category.slug}`}>{category.name}</Link>{category.subcategories.map(subcategory => <Link key={subcategory.slug} to={`/collections/${subcategory.slug}`}>{subcategory.name}</Link>)}</div>)}</div>
            {menuFeature && <Link to={`/products/${menuFeature.slug}`} className="mega-feature"><ProductPhoto src={menuFeature.images[0]} alt={productImageAlt(menuFeature)}/><span>Meet the Living edit{isGeneratedProductImage(menuFeature.images[0]) && ' · AI-generated illustration'}</span></Link>}
          </> : menu === 'Lifestyle' ? <>
            <div><span className="eyebrow">MADE FOR YOUR EVERYDAY</span><h2>A little upgrade.<br/>Everywhere.</h2></div>
            <div className="lifestyle-links">{lifestyles.map(lifestyle => <Link key={lifestyle.slug} to={`/collections/${lifestyle.slug}`}>{lifestyle.name}</Link>)}</div>
            <img className="mega-lifestyle" src="/images/maxam-category-living-photo.jpg" alt="Licensed stock photograph of a family vacuuming a contemporary living room; demonstration image only"/>
          </> : menu === 'New In' ? <>
            <div><span className="eyebrow">NEW POSSIBILITIES</span><h2>Fresh concepts.<br/>Thoughtful details.</h2><Link className="text-link" to="/collections/new-in">Explore new arrivals</Link></div>
            {categories.slice(0, 3).map(category => <Link className="mega-feature" key={category.slug} to={`/collections/${category.slug}`}><img src={category.image} alt={`Licensed demonstration stock photograph illustrating ${category.name}; not a verified Maxam product photo`}/><span>{category.name}</span></Link>)}
          </> : <>
            <div><span className="eyebrow">WE&apos;RE HERE TO HELP</span><h2>Good care.<br/>Comes standard.</h2></div>
            <div className="lifestyle-links"><Link to="/support">Product support & FAQs</Link><Link to="/track-order">Track your order</Link><Link to="/policies/shipping">Shipping information</Link><Link to="/policies/returns">Returns & warranty</Link><Link to="/account">Your account</Link></div>
          </>}
        </div>
      </div>}
    </header>
    {mobile && <Modal title="Explore Maxam" onClose={() => setMobile(false)}><div className="mobile-links">
      {navigation.map((item: { label: string; href: string }) => <Link key={item.label} to={item.href}>{item.label}<ChevronDown size={16}/></Link>)}
      <hr/>{categories.map(category => <details key={category.slug}><summary>{category.name}</summary><Link to={`/collections/${category.slug}`}>View all {category.name.toLowerCase()}</Link>{category.subcategories.map(subcategory => <Link to={`/collections/${subcategory.slug}`} key={subcategory.slug}>{subcategory.name}</Link>)}</details>)}
      <Link to="/account">My account</Link><Link to="/wishlist">Wishlist</Link>
    </div></Modal>}
    {search && <SearchDrawer onClose={() => setSearch(false)}/>}
  </>;
}

function SearchDrawer({ onClose }: { onClose: () => void }) {
  const { products, categories } = useStore();
  const [query, setQuery] = useState('');
  const results = products.filter(product => {
    const category = categories.find(item => item.slug === product.category)?.name || '';
    const subcategory = categories.flatMap(item => item.subcategories).find(item => item.slug === product.subcategory)?.name || '';
    return `${product.name} ${product.subtitle} ${product.description} ${category} ${subcategory}`.toLowerCase().includes(query.toLowerCase());
  });
  return <Modal title="Find your everyday upgrade" onClose={onClose}><div className="drawer-body">
    <div className="search-input"><Search size={20}/><input autoFocus placeholder="Search products or categories…" aria-label="Search Maxam products" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={16}/></button>}</div>
    {!query && <><p className="eyebrow search-label">SHOP BY CATEGORY</p><div className="chips">{categories.map(category => <button key={category.slug} onClick={() => setQuery(category.name)}>{category.name}</button>)}</div></>}
    <p className="muted">{query ? `${results.length} results` : 'Explore the Maxam collection'} · Demo images include AI illustrations</p>
    <div className="search-results">{results.slice(0, 10).map(product => <Link key={product.id} to={`/products/${product.slug}`} onClick={onClose}><ProductPhoto src={product.images[0]} alt={productImageAlt(product)} sizes="90px"/><div><strong>{product.name}</strong><span>{product.subtitle}</span><b>{money(product.price)}</b></div><ArrowUpRight size={18}/></Link>)}
      {results.length === 0 && <div className="empty-state"><Search/><h3>No matches just yet.</h3><p>Try a product type or browse the Maxam categories.</p><Link to="/collections/all" className="button" onClick={onClose}>Explore all products</Link></div>}
    </div>
  </div></Modal>;
}

export function ProductCard({ product }: { product: Product }) {
  const { addCart, wishlist, toggleWish } = useStore();
  const [color, setColor] = useState(product.colors[0]?.name);
  return <article className="product-card">
    <div className="product-image"><Link to={`/products/${product.slug}`} tabIndex={-1} aria-label={`View ${product.name}`}><ProductPhoto src={product.images[0]} alt={productImageAlt(product)}/>{product.images[1] && <ProductPhoto className="product-secondary" src={product.images[1]} alt=""/>}</Link>
      <span className="discount">{Math.round((1 - product.price / product.mrp) * 100)}% OFF</span><button className={`wish-button ${wishlist.includes(product.id) ? 'active' : ''}`} aria-label={`${wishlist.includes(product.id) ? 'Remove' : 'Add'} ${product.name} ${wishlist.includes(product.id) ? 'from' : 'to'} wishlist`} onClick={() => toggleWish(product.id)}><Heart size={18} fill={wishlist.includes(product.id) ? 'currentColor' : 'none'}/></button>{product.isNew && <span className="new-badge">NEW ARRIVAL</span>}
    </div>
    <div className="product-info">
      <div className="rating">{product.reviewCount > 0 ? <><Star size={13} fill="currentColor"/><span>{product.rating.toFixed(1)}</span><span className="muted">({product.reviewCount} {product.demo ? 'sample reviews' : 'reviews'})</span></> : <span className="muted">{isGeneratedProductImage(product.images[0]) ? 'AI-generated demo image' : 'Demonstration concept'} · no customer reviews</span>}</div>
      <Link to={`/products/${product.slug}`} className="product-name">{product.name}</Link><p className="product-description">{product.subtitle}</p>
      <div className="swatch-row">{product.colors.map(variant => <button key={variant.name} className={`swatch ${color === variant.name ? 'selected' : ''}`} style={{ background: variant.hex }} title={variant.name} aria-label={`Select ${variant.name}`} aria-pressed={color === variant.name} onClick={() => setColor(variant.name)}/>)}<span>{color}</span></div>
      <div className="price-row"><strong>{money(product.price)}</strong><del>{money(product.mrp)}</del></div><div className="tax-note">{product.demo ? 'Demo price · ' : ''}MRP incl. of all taxes</div>
      <button className="add-button" disabled={!product.stock} onClick={() => addCart(product, color)}>{product.stock ? 'Add to Cart' : 'Sold out'}{product.stock > 0 && <Plus size={17}/>}</button>
    </div>
  </article>;
}

export function CartDrawer() {
  const { cartOpen, setCartOpen, cart, products, updateCart, subtotal, count } = useStore();
  return <AnimatePresence>{cartOpen && <Modal title={`Your bag (${count})`} onClose={() => setCartOpen(false)}>
    {cart.length ? <>
      <div className="cart-shipping"><Truck size={18}/><span>{subtotal >= 2999 ? 'Your order qualifies for free shipping.' : `${money(2999 - subtotal)} away from free shipping.`}</span></div>
      <div className="cart-items">{cart.map(item => {
        const product = products.find(candidate => candidate.id === item.productId);
        if (!product) return <div key={item.productId + item.color}>This product is unavailable.<button onClick={() => updateCart(item.productId, item.color, 0)}>Remove</button></div>;
        return <div className="cart-item" key={item.productId + item.color}><Link to={`/products/${product.slug}`} onClick={() => setCartOpen(false)}><ProductPhoto src={product.images[0]} alt={productImageAlt(product)} sizes="110px"/></Link><div className="cart-item-content"><Link to={`/products/${product.slug}`} onClick={() => setCartOpen(false)}><strong>{product.name}</strong></Link><p>{item.color}{isGeneratedProductImage(product.images[0]) && ' · AI-generated illustration'}</p><b>{money(product.price)}</b><div className="quantity"><button onClick={() => updateCart(item.productId, item.color, item.quantity - 1)} aria-label={`Decrease ${product.name} quantity`}><Minus size={14}/></button><span>{item.quantity}</span><button onClick={() => updateCart(item.productId, item.color, item.quantity + 1)} aria-label={`Increase ${product.name} quantity`}><Plus size={14}/></button></div></div><button className="icon-button" onClick={() => updateCart(item.productId, item.color, 0)} aria-label={`Remove ${product.name}`}><Trash2 size={17}/></button></div>;
      })}</div>
      <div className="cart-summary"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p className="muted">Shipping and discounts calculated at checkout.</p><Link className="button full" to="/checkout" onClick={() => setCartOpen(false)}>Checkout <ShoppingBag size={17}/></Link><button className="text-link" onClick={() => setCartOpen(false)}>Continue exploring</button></div>
    </> : <div className="empty-state"><ShoppingBag size={42} strokeWidth={1}/><h3>Good things belong here.</h3><p>Your next everyday favourite is waiting.</p><Link className="button" to="/collections/all" onClick={() => setCartOpen(false)}>Explore the collection</Link></div>}
  </Modal>}</AnimatePresence>;
}

export function Footer() {
  const { settings, categories, notify, online } = useStore();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const content: Record<string, string> = settings.siteContent || {};
  async function subscribe(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    if (!online) { notify('Newsletter sign-up is unavailable in this frontend demonstration.'); setBusy(false); return; }
    try { await api('/newsletter', { method: 'POST', body: JSON.stringify({ email }) }); setDone(true); }
    catch (error) { notify((error as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <section className="newsletter"><div><span className="eyebrow">GOOD THINGS, IN YOUR INBOX.</span><h2>Be in the Maxam loop.</h2><p>New concepts, thoughtful ideas and a little something extra.</p></div><form onSubmit={subscribe}>
      {done ? <p className="newsletter-success"><Check size={20}/>You&apos;re on the list. Welcome to Maxam.</p> : <><div className="newsletter-input"><input type="email" required aria-label="Email for newsletter" value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email address" disabled={!online}/><button disabled={busy || !online} type="submit">{busy ? 'Joining…' : 'Count me in'}</button></div><small>{online ? <>By subscribing, you agree to our <Link to="/policies/privacy">privacy policy</Link>. Unsubscribe anytime.</> : 'Newsletter sign-up is disabled in this frontend demonstration.'}</small></>}
    </form></section>
    <footer><div className="footer-grid">
      <div className="footer-brand"><Logo/><p>{settings.footerText || 'Thoughtful essentials. Everyday joy.\nA little more you. A little more maxam.'}</p><span className="footer-origin">Designed for the way you live.</span></div>
      <div><h3>{content.footerExploreTitle || 'Shop by category'}</h3>{categories.map(category => <Link key={category.slug} to={`/collections/${category.slug}`}>{category.name}</Link>)}<Link to="/collections/new-in">New arrivals</Link><Link to="/collections/gifting">Gifting</Link><Link to="/collections/all">All products</Link></div>
      <div><h3>{content.footerHelpTitle || 'Here to help'}</h3><Link to="/support">Contact & support</Link><Link to="/track-order">Track your order</Link><Link to="/policies/shipping">Shipping & delivery</Link><Link to="/policies/returns">Returns & warranty</Link></div>
      <div><h3>{content.footerAboutTitle || 'Get to know us'}</h3><Link to="/our-story">Our story</Link><Link to="/stores">Find a store</Link><Link to="/account">My account</Link><Link to="/wishlist">Your wishlist</Link></div>
    </div>
    {settings.footerLinks?.length > 0 && <div className="extra-footer-links">{settings.footerLinks.map((item: { label: string; href: string }) => <Link key={item.label} to={item.href}>{item.label}</Link>)}</div>}
    <div className="footer-bottom"><span>© {new Date().getFullYear()} it&apos;s maxam. All rights reserved.</span><div><Link to="/policies/privacy">Privacy</Link><Link to="/policies/terms">Terms of use</Link><Link to="/admin">Store admin</Link></div><span className="payment-label">UPI &nbsp; VISA &nbsp; Mastercard &nbsp; RuPay</span></div>
    </footer>
  </>;
}

export function Breadcrumb({ items }: { items: { name: string; href?: string }[] }) {
  return <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link>{items.map((item, index) => <span key={index}><span className="crumb-separator">/</span>{item.href ? <Link to={item.href}>{item.name}</Link> : <span aria-current="page">{item.name}</span>}</span>)}</nav>;
}

export function Seo({ title, description, product }: { title: string; description?: string; product?: Product }) {
  useEffect(() => {
    document.title = `${title} | it's maxam`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta && description) meta.setAttribute('content', description);
    if (!product) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.description,
      image: product.images.map(image => new URL(image, location.origin).href), sku: product.id,
      brand: { '@type': 'Brand', name: "it's maxam" },
      ...(!product.demo ? { offers: { '@type': 'Offer', priceCurrency: 'INR', price: product.price, availability: `https://schema.org/${product.stock ? 'InStock' : 'OutOfStock'}`, url: location.href } } : {}),
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, [title, description, product]);
  return null;
}
