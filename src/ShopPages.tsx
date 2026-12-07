import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductCard, ProductPhoto, Breadcrumb, Seo, Modal } from './components';
import { api, money, useStore } from './store';
import { lifestyles, productImageAlt, isGeneratedProductImage } from '../shared/catalog';

export function CollectionPage() {
  const { slug } = useParams();
  const { products, categories } = useStore();
  const [sort, setSort] = useState('popular');
  const [price, setPrice] = useState(50000);
  const [stockOnly, setStockOnly] = useState(false);
  const [color, setColor] = useState('');
  const category = categories.find(item => item.slug === slug);
  const subcategory = categories.flatMap(item => item.subcategories).find(item => item.slug === slug);
  const lifestyle = lifestyles.find(item => item.slug === slug);
  const title = category?.name || subcategory?.name || lifestyle?.name || (slug === 'all' ? 'All products' : slug?.replaceAll('-', ' ') || 'All products');
  const description = category?.description || `Explore Maxam ${title.toLowerCase()} demonstration concepts. Product imagery, prices and specifications are illustrative until the verified Maxam catalogue is provided.`;
  const categoryMatches = (product: typeof products[number]) =>
    slug === 'all'
    || slug === 'gifting' && product.collections.includes('gifting')
    || slug === 'new-in' && product.isNew
    || Boolean(slug && (product.category === slug || product.subcategory === slug || product.collections.includes(slug)));
  let list = products.filter(categoryMatches).filter(product =>
    product.price <= price && (!stockOnly || product.stock > 0) && (!color || product.colors.some(variant => variant.name === color)),
  );
  list = [...list].sort((a, b) => sort === 'low'
    ? a.price - b.price
    : sort === 'high'
      ? b.price - a.price
      : sort === 'new'
        ? Number(b.isNew) - Number(a.isNew)
        : b.reviewCount - a.reviewCount);
  const [limit, setLimit] = useState(12);
  return <div className="section">
    <Seo title={category?.seoTitle || `Maxam ${title}`} description={category?.seoDescription || description}/>
    <Breadcrumb items={[{ name: title }]}/>
    <div className="collection-banner"><span className="eyebrow">IT&apos;S MAXAM · DEMO IMAGES: STOCK PHOTOS & AI ILLUSTRATIONS</span><h1>{title}</h1><p>{description}</p></div>
    <div className="filters">
      <label>Price up to {money(price)}<input type="range" min="500" max="50000" value={price} onChange={event => setPrice(+event.target.value)}/></label>
      <label><input type="checkbox" checked={stockOnly} onChange={event => setStockOnly(event.target.checked)}/> In stock</label>
      <select aria-label="Colour" value={color} onChange={event => setColor(event.target.value)}><option value="">All colours</option>{[...new Set(products.flatMap(product => product.colors.map(variant => variant.name)))].map(variant => <option key={variant}>{variant}</option>)}</select>
      <select aria-label="Sort products" value={sort} onChange={event => setSort(event.target.value)}><option value="popular">Curated</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="new">Newest</option></select>
      <span>{list.length} demonstration products</span>
    </div>
    <div className="chips">{categories.map(item => <Link key={item.slug} to={`/collections/${item.slug}`}>{item.name}</Link>)}</div>
    <div className="product-grid">{list.slice(0, limit).map(product => <ProductCard key={product.id} product={product}/>)}</div>
    {!list.length && <p className="empty-state">No demonstration products match these filters.</p>}
    {list.length > limit && <button className="button" onClick={() => setLimit(limit + 12)}>Load more</button>}
  </div>;
}

export function WishlistPage() {
  const { products, wishlist } = useStore();
  return <section className="section"><h1>Your favourites.</h1><div className="product-grid">{products.filter(product => wishlist.includes(product.id)).map(product => <ProductCard key={product.id} product={product}/>)}</div>{!wishlist.length && <p>Your wishlist is waiting. <Link to="/collections/all">Explore products</Link></p>}</section>;
}

export function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { products, categories, cart, addCart, setCartOpen, notify, online } = useStore();
  const product = products.find(item => item.slug === slug);
  const [image, setImage] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pin, setPin] = useState('');
  const [delivery, setDelivery] = useState('');
  if (!product) return <section className="section"><h1>Product not found</h1><Link to="/collections/all">Explore the Maxam collection</Link></section>;
  const selectedProduct = product;
  const category = categories.find(item => item.slug === selectedProduct.category);
  const recommendations = products.filter(item => item.id !== selectedProduct.id && (item.category === selectedProduct.category || item.collections.some(collection => selectedProduct.collections.includes(collection)))).slice(0, 4);
  if (recommendations.length < 4) recommendations.push(...products.filter(item => item.id !== selectedProduct.id && !recommendations.some(existing => existing.id === item.id)).slice(0, 4 - recommendations.length));
  const maxQuantity = Math.max(1, Math.min(10, selectedProduct.stock));
  const selectedColor = color || selectedProduct.colors[0].name;
  function buyNow() {
    const alreadyInCart = cart.filter(item => item.productId === selectedProduct.id).reduce((total, item) => total + item.quantity, 0);
    if (!selectedProduct.stock || alreadyInCart + quantity > selectedProduct.stock) {
      notify('This quantity is not available.');
      return;
    }
    addCart(selectedProduct, selectedColor, quantity);
    setCartOpen(false);
    navigate('/checkout');
  }
  return <section className="section">
    <Seo title={product.name} description={product.description} product={product}/>
    <Breadcrumb items={[{ name: 'Shop', href: '/collections/all' }, ...(category ? [{ name: category.name, href: `/collections/${category.slug}` }] : []), { name: product.name }]}/>
    <div className="product-detail">
      <div>
        {product.images.length
          ? <button className="gallery" onClick={() => setZoom(true)} aria-label="Zoom product demonstration image"><ProductPhoto src={product.images[image] || product.images[0]} alt={productImageAlt(product, product.images[image] || product.images[0])} sizes="(max-width: 800px) 90vw, 46vw" priority/></button>
          : <ProductPhoto className="gallery" alt="No product image available"/>}
        {product.images.length > 1 && <div className="thumbnails">{product.images.map((imageUrl, index) => <button key={imageUrl} onClick={() => setImage(index)} aria-label={`View demonstration image ${index + 1}`} aria-pressed={image === index}><ProductPhoto className="thumbnail-photo" src={imageUrl} alt="" sizes="70px"/></button>)}</div>}
        {product.video && <video controls src={product.video} preload="none"/>}
      </div>
      <div>
        <span className="eyebrow">THOUGHTFUL DESIGN · MAXAM DEMONSTRATION CONCEPT</span>
        <h1>{product.name}</h1><h3>{product.subtitle}</h3>
        <p>{product.description}</p>
        <div className="price-row"><strong>{money(product.price)}</strong><del>{money(product.mrp)}</del><span>{Math.round((1 - product.price / product.mrp) * 100)}% off</span></div>
        <small>Demo product, specification and pricing—not verified Maxam catalogue information. {isGeneratedProductImage(product.images[image] || product.images[0]) ? 'AI-generated product illustration; not a verified Maxam product photograph.' : 'Licensed stock photograph for demonstration only; not a verified Maxam product photograph.'} Inclusive of taxes.</small>
        <p className="muted">{product.stock > 0 ? 'In stock · demonstration inventory' : 'Currently unavailable · demonstration inventory'}</p>
        <div className="chips">{product.colors.map(variant => <button key={variant.name} className={(color || product.colors[0].name) === variant.name ? 'selected' : ''} onClick={() => setColor(variant.name)}>{variant.name}</button>)}</div>
        <label>Quantity <input type="number" min="1" max={maxQuantity} value={quantity} onChange={event => setQuantity(Math.max(1, Math.min(maxQuantity, +event.target.value)))}/></label>
        <button className="button full" disabled={!product.stock} onClick={() => addCart(product, selectedColor, quantity)}>{product.stock ? 'Add to Cart' : 'Sold out'}</button>
        <button className="button full" disabled={!product.stock} onClick={buyNow}>Buy Now</button>
        {online ? <form className="inline-form" onSubmit={async event => { event.preventDefault(); try { const result = await api('/delivery?pincode=' + pin); setDelivery(result.message || JSON.stringify(result)); } catch (error) { notify((error as Error).message); } }}>
          <input placeholder="Delivery PIN code" pattern="[1-9][0-9]{5}" required value={pin} onChange={event => setPin(event.target.value)}/><button>Check</button>
        </form> : <p className="muted">Delivery checks are unavailable in this frontend demonstration.</p>}
        {online && <p role="status">{delivery}</p>}
        {[
          ['Features', product.features.join(' · ')],
          ['Specifications', Object.entries(product.specs).map(([key, value]) => `${key}: ${value}`).join(' · ')],
          ['Warranty', product.specs.Warranty || 'Demonstration placeholder — confirm before publication.'],
          ['Shipping & returns', 'Free shipping on orders ₹2,999+. See the shipping and returns pages for details.'],
          ['Frequently asked questions', 'For help choosing a product or using an appliance, visit Maxam support.'],
        ].map(([title, body]) => <details key={title}><summary>{title}</summary><p>{body}</p></details>)}
      </div>
    </div>
    <h2>You might also love.</h2><div className="product-grid">{recommendations.map(item => <ProductCard key={item.id} product={item}/>)}</div>
    {zoom && product.images.length > 0 && <Modal title={`${product.name} demonstration image`} onClose={() => setZoom(false)} wide><ProductPhoto className="zoom-image" src={product.images[image] || product.images[0]} alt={productImageAlt(product, product.images[image] || product.images[0])} sizes="(max-width: 800px) 100vw, 800px" priority/></Modal>}
  </section>;
}
