import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Feather, Headphones, Leaf, Pause, Play, ShieldCheck, Sparkles, Truck, Wind } from 'lucide-react';
import { ProductCard, ProductPhoto, Seo } from './components';
import { money, useStore } from './store';
import { productImageAlt, isGeneratedProductImage, defaultShopByCategory, type ShopByCategorySettings } from '../shared/catalog';

type ShopCategoryCSSProperties = CSSProperties & { [key: `--shop-${string}`]: string | number };
type HomeSlide = {
  eyebrow: string; title: string; subtitle: string; image: string; mobile: string; link: string;
  cta: string; detail: string; detailSub: string; imageAlt: string;
};

export default function Home() {
  const { products, categories, settings, demo } = useStore();
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState('Best Sellers');
  const reduced = useReducedMotion();
  const content: Record<string, string> = settings.siteContent || {};
  const copy = (key: string, fallback: string) => content[key] || fallback;
  const banners: HomeSlide[] = (settings.banners || []).map((banner: Record<string, string>, index: number) => ({
    eyebrow: banner.eyebrow || 'THE MAXAM EVERYDAY EDIT',
    title: banner.title || 'Thoughtful essentials.\nFor every day.',
    subtitle: banner.subtitle || 'Considered ideas for the little moments that make a day.',
    image: banner.desktopImage || '/images/maxam-category-kitchen-photo.jpg',
    mobile: banner.mobileImage || banner.desktopImage || '/images/maxam-category-kitchen-photo.jpg',
    link: banner.href || '/collections/all',
    cta: banner.cta || 'Explore the collection',
    detail: banner.detail || `MAXAM EDIT ${index + 1}`,
    detailSub: banner.detailSub || 'EVERYDAY ESSENTIALS',
    imageAlt: banner.imageAlt || 'Licensed stock campaign photograph; demonstration image only',
  }));
  const slides: HomeSlide[] = [{
    eyebrow: copy('heroEyebrow', 'THOUGHTFULLY MADE FOR EVERYDAY LIVING'),
    title: settings.heroTitle || 'Thoughtful essentials.\nFor every day.',
    subtitle: settings.heroSubtitle || 'Meet the Maxam home edit.\nEveryday comfort, considered.',
    image: settings.heroImage || '/images/maxam-category-living-photo.jpg',
    mobile: settings.heroMobileImage || settings.heroImage || '/images/maxam-category-living-photo.jpg',
    link: settings.heroLink || '/collections/living',
    cta: settings.heroCta || 'Explore Living',
    detail: 'MAXAM',
    detailSub: 'LIVING COLLECTION',
    imageAlt: copy('heroImageAlt', 'Licensed stock photograph of a family vacuuming a contemporary living room; demonstration image only'),
  }, ...banners];
  useEffect(() => {
    if (paused || reduced) return;
    const timer = setInterval(() => setSlide(current => (current + 1) % slides.length), 7000);
    return () => clearInterval(timer);
  }, [paused, reduced, slides.length]);
  const active = slides[slide] || slides[0];
  const tabs = ['Best Sellers', 'New Arrivals', ...categories.map(category => category.name)];
  const bestSellers = categories.map(category => products.find(product => product.category === category.slug)).filter((product): product is typeof products[number] => Boolean(product));
  const selected = tab === 'Best Sellers'
    ? bestSellers
    : tab === 'New Arrivals'
      ? products.filter(product => product.isNew)
      : products.filter(product => product.category === categories.find(category => category.name === tab)?.slug);
  const featured = products.find(product => product.slug === 'maxam-air-purifier') || products[0];
  const giftingProducts = products.filter(product => product.collections.includes('gifting')).slice(0, 2);
  const enabled = (id: string) => settings.homepageSections?.find((section: { id: string; enabled: boolean }) => section.id === id)?.enabled !== false;
  const shopByCategory = settings.shopByCategory || defaultShopByCategory;
  const collectionHref = tab === 'New Arrivals'
    ? '/collections/new-in'
    : `/collections/${categories.find(category => category.name === tab)?.slug || 'all'}`;

  return <>
    <Seo title={settings.seoTitle || "it's maxam | Thoughtful lifestyle and everyday appliances"} description={settings.seoDescription || 'Explore Maxam demonstration concepts across bathroom, beauty, care, kitchen, living, tech and travel. Product details, images and prices are sample data.'}/>
    {enabled('hero') && <section className="hero" aria-roledescription="carousel" aria-label="Featured Maxam collections" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <picture key={active.image}>
        <source media="(max-width: 650px)" srcSet={active.mobile}/>
        <img className="hero-image" src={active.image} alt={active.imageAlt} fetchPriority="high"/>
      </picture>
      <div className="hero-shade"/>
      <motion.div key={slide} initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .65 }} className="hero-content">
        <span className="eyebrow">{active.eyebrow}</span>
        <h1>{active.title}</h1>
        <p>{active.subtitle}</p>
        <Link className="button" to={active.link}>{active.cta}</Link>
        <span className="hero-caption">Thoughtfully designed. Made for everyday.</span>
      </motion.div>
      <div className="hero-product-caption"><span>{active.detailSub}</span><strong>{active.detail}</strong><span>by it&apos;s maxam</span></div>
      <div className="hero-controls">
        <button onClick={() => setSlide(current => (current + slides.length - 1) % slides.length)} aria-label="Previous banner"><ChevronLeft size={17}/></button>
        {slides.map((_, index) => <button className={`slide-dot ${slide === index ? 'active' : ''}`} aria-label={`Show banner ${index + 1}`} aria-pressed={slide === index} key={index} onClick={() => setSlide(index)}/>)}
        <button onClick={() => setSlide(current => (current + 1) % slides.length)} aria-label="Next banner"><ChevronRight size={17}/></button>
        <button onClick={() => setPaused(current => !current)} aria-label={paused ? 'Play banner slideshow' : 'Pause banner slideshow'}>{paused ? <Play size={13}/> : <Pause size={13}/>}</button>
      </div>
      <span className="hero-image-note">Licensed stock photography · demonstration only</span>
    </section>}
    {enabled('categories') && <ShopByCategorySection settings={shopByCategory}/>}
    <div className="service-strip">
      <span><Truck size={18}/>{copy('serviceShipping', 'Free shipping on orders ₹2,999+')}</span><i/>
      <span><ShieldCheck size={18}/>{copy('serviceSupport', 'Helpful support for your everyday')}</span><i/>
      <span><Sparkles size={18}/>{copy('serviceDesign', 'Thoughtfully designed essentials')}</span>
    </div>
    {demo && <div className="demo-note">Demonstration store: sample products, specifications, prices and stock. Stock photos and AI-generated illustrations are demonstration images only and are not verified Maxam product images.</div>}
    <div className="values-marquee" aria-label="Our design philosophy"><div>{Array.from({ length: 3 }, (_, index) => <span key={index}>THOUGHTFUL DESIGN <span>✦</span> EVERYDAY INNOVATION <span>✦</span> MADE FOR YOUR ROUTINE <span>✦</span> IT&apos;S MAXAM <span>✦</span></span>)}</div></div>
    {enabled('story') && <section className="brand-story">
      <div className="story-word">it&apos;s<br/><strong>maxam<span>.</span></strong></div>
      <div className="story-copy">
        <span className="eyebrow">{copy('storyEyebrow', 'MADE FOR THE WAY YOU LIVE')}</span>
        <h2 style={{ whiteSpace: 'pre-line' }}>{copy('storyHeading', 'Thoughtful design.\nMade for everyday.')}</h2>
        <p>{copy('storyParagraphOne', 'The things you live with should make life a little better. Easier mornings, more comfortable spaces and more time for what matters.')}</p>
        <p>{copy('storyParagraphTwo', 'Meet the Maxam concept collection: useful ideas for bathroom, beauty, care, kitchen, living, tech and travel.')}</p>
        <Link className="text-link light" to="/our-story">Get to know Maxam</Link>
      </div>
    </section>}
    {enabled('products') && <section className="section products-section">
      <div className="section-title"><div><span className="eyebrow">{copy('productsEyebrow', 'THE MAXAM EVERYDAY EDIT')}</span><h2>{copy('productsHeading', 'Thoughtful upgrades for every day.')}</h2></div><Link className="text-link" to={collectionHref}>View all</Link></div>
      <div className="product-tabs" role="tablist" aria-label="Maxam product collections">{tabs.map(name => <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={tab === name ? 'active' : ''}>{name}</button>)}</div>
      <div className="product-grid" role="tabpanel" aria-label={tab}>{selected.slice(0, 4).map(product => <ProductCard key={product.id} product={product}/>)}</div>
      {selected.length === 0 && <p className="empty-state">Thoughtful new additions are on their way.</p>}
    </section>}
    {enabled('lifestyle') && <section className="lifestyle-banner">
      <img src={copy('lifestyleImage', '/images/maxam-category-living-photo.jpg')} alt={copy('lifestyleAlt', 'Licensed stock photograph of a family vacuuming a contemporary living room; demonstration image only')} loading="lazy"/>
      <div className="lifestyle-content"><span className="eyebrow">{copy('lifestyleEyebrow', 'A LITTLE MORE COMFORT, AT HOME')}</span><h2 style={{ whiteSpace: 'pre-line' }}>{copy('lifestyleHeading', 'Your space.\nYour pace.\nYour Maxam.')}</h2><Link className="button" to={copy('lifestyleLink', '/collections/living')}>{copy('lifestyleCta', 'Explore Living')}</Link></div>
    </section>}
    {enabled('featured') && featured && <section className="featured-product section">
      <div className="featured-image"><ProductPhoto src={featured.images[0]} alt={productImageAlt(featured)} sizes="(max-width: 800px) 90vw, 45vw"/><span className="eyebrow">{copy('featuredEyebrow', 'A CLOSER LOOK AT EVERYDAY LIVING')}</span></div>
      <div className="featured-copy"><span className="eyebrow">MEET {featured.name}</span><h2 style={{ whiteSpace: 'pre-line' }}>{copy('featuredHeading', 'A little more room to breathe.')}</h2><p>{copy('featuredDescription', 'Meet the Maxam air purifier concept: considered design and everyday comfort, imagined for the home. Product imagery and specifications are demonstration data.')}</p><div className="feature-icons"><span><Wind/>Considered performance</span><span><Feather/>Effortless to use</span><span><Leaf/>Made for everyday living</span></div><Link className="button" to={`/products/${featured.slug}`}>Discover {featured.name}</Link><span className="muted">{isGeneratedProductImage(featured.images[0]) ? 'AI-generated demo illustration' : 'Demo concept'} · {money(featured.price)}</span></div>
    </section>}
    <section className="section gifting-section">
      <div><span className="eyebrow">{copy('giftingEyebrow', 'THOUGHTFUL IDEAS FOR EVERYDAY')}</span><h2 style={{ whiteSpace: 'pre-line' }}>{copy('giftingHeading', 'For their home.\nFrom your heart.')}</h2><p>{copy('giftingDescription', 'Discover useful little upgrades for new beginnings, thank-yous and just-because moments. All products shown are Maxam demonstration concepts.')}</p><Link className="text-link" to="/collections/gifting">{copy('giftingCta', 'Explore thoughtful gifts')}</Link></div>
      <div className="gifting-photos">{(giftingProducts.length ? giftingProducts : products.filter(product => product.images[0]).slice(0, 2)).filter(product => product.images[0]).map(product => <Link to={`/products/${product.slug}`} key={product.id}><ProductPhoto src={product.images[0]} alt={productImageAlt(product)}/></Link>)}</div>
    </section>
    {enabled('testimonials') && <section className="section testimonials">
      <div className="section-title"><div><span className="eyebrow">{copy('testimonialsEyebrow', 'A NOTE ABOUT THIS PREVIEW')}</span><h2>{copy('testimonialsHeading', 'Concepts made for real life.')}</h2></div><span className="sample-label">Demonstration content · not customer reviews</span></div>
      <div className="testimonial-grid">{[1, 2, 3].map(index => <article key={index}><span className="sample-label">MAXAM DEMO PREVIEW</span><blockquote>“{copy(`testimonial${index}Quote`, 'Illustrative Maxam concept content. Replace with approved brand copy before launch.')}”</blockquote><div className="reviewer"><span className="review-avatar">M</span><div><strong>{copy(`testimonial${index}Name`, 'Maxam preview')} · {copy(`testimonial${index}Place`, 'Demonstration content')}</strong><small>Concept collection · {copy(`testimonial${index}Product`, 'Maxam')}</small></div></div></article>)}</div>
    </section>}
    {enabled('benefits') && <section className="benefits">{[
      { icon: Truck, title: copy('benefitsDeliveryTitle', 'Delivered with care'), text: copy('benefitsDeliveryText', 'Free shipping on orders ₹2,999+') },
      { icon: ShieldCheck, title: copy('benefitsWarrantyTitle', 'Peace of mind, included'), text: copy('benefitsWarrantyText', 'Product-specific warranty details to be confirmed') },
      { icon: Headphones, title: copy('benefitsSupportTitle', 'A human on your side'), text: copy('benefitsSupportText', 'Friendly help, when you need it') },
      { icon: Sparkles, title: copy('benefitsDesignTitle', 'Thoughtful by design'), text: copy('benefitsDesignText', 'Made to make everyday better') },
    ].map(benefit => <div key={benefit.title}><benefit.icon size={28} strokeWidth={1.4}/><h3>{benefit.title}</h3><p>{benefit.text}</p></div>)}</section>}
  </>;
}

function ShopByCategorySection({ settings }: { settings: ShopByCategorySettings }) {
  const style: ShopCategoryCSSProperties = {
    '--shop-max-width': `${settings.maxWidth}px`,
    '--shop-heading-color': settings.headingLeadColor,
    '--shop-heading-accent': settings.headingAccentColor,
    '--shop-title-color': settings.titleColor,
    '--shop-heading-size': `${settings.headingSize}px`,
    '--shop-mobile-heading-size': `${settings.mobileHeadingSize}px`,
    '--shop-title-size': `${settings.titleSize}px`,
    '--shop-mobile-title-size': `${settings.mobileTitleSize}px`,
    '--shop-column-gap': `${settings.columnGap}px`,
    '--shop-row-gap': `${settings.rowGap}px`,
    '--shop-mobile-column-gap': `${settings.mobileColumnGap}px`,
    '--shop-mobile-row-gap': `${settings.mobileRowGap}px`,
    '--shop-image-radius': `${settings.imageRadius}px`,
    '--shop-section-top': `${settings.sectionPaddingTop}px`,
    '--shop-section-bottom': `${settings.sectionPaddingBottom}px`,
  };
  return <section className="shop-by-category" style={style} aria-labelledby="shop-by-category-title">
    <div className="shop-by-category-inner"><h2 id="shop-by-category-title"><span>{settings.headingLead}</span>{' '}<span>{settings.headingAccent}</span></h2>
      <div className="shop-category-grid">{settings.items.map((item, index) => <Link className="shop-category-card" to={item.href} key={`${item.href}-${index}`}><div className="shop-category-image"><img src={item.image} alt="" loading="lazy" width="1200" height="720"/></div><h3>{item.name}</h3></Link>)}</div>
    </div>
  </section>;
}
