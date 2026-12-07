import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { CartDrawer, Footer, Header } from './components';
import Home from './Home';
import { CollectionPage, ProductPage, WishlistPage } from './ShopPages';
import { AccountPage, CheckoutPage, InfoPage, SupportPage, TrackingPage } from './ServicePages';
import { frontendOnlyDemo, useStore } from './store';

const Admin = frontendOnlyDemo ? null : lazy(() => import('./Admin'));

function DemoUnavailable({ feature }: { feature: string }) {
  return <section className="section prose">
    <span className="eyebrow">FRONTEND DEMONSTRATION</span>
    <h1>{feature} is unavailable in this preview.</h1>
    <p>This customer-facing storefront runs without a backend. Account, order and payment services are not connected, and no payments are processed.</p>
    <Link className="button" to="/collections/all">Continue browsing</Link>
  </section>;
}

export default function App() {
  const { pathname } = useLocation();
  const { settings } = useStore();

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  useEffect(() => {
    document.documentElement.style.setProperty('--ink', settings.primaryColor || '#303030');
    document.documentElement.style.setProperty('--gold', settings.secondaryColor || '#C9A24D');
    document.documentElement.style.setProperty('--font', settings.fontFamily || 'Arial, Helvetica, sans-serif');
  }, [settings]);

  if (pathname.startsWith('/admin')) {
    if (!Admin) return <InfoPage type="404"/>;
    return <Suspense fallback={<p className="loading">Opening store dashboard…</p>}><Admin/></Suspense>;
  }

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header/>
    <main id="main">
      <Routes>
        <Route path="/" element={<Home/>}/>
        <Route path="/collections/:slug" element={<CollectionPage/>}/>
        <Route path="/products/:slug" element={<ProductPage/>}/>
        <Route path="/wishlist" element={<WishlistPage/>}/>
        <Route path="/account" element={frontendOnlyDemo ? <DemoUnavailable feature="Account access"/> : <AccountPage/>}/>
        <Route path="/reset-password" element={frontendOnlyDemo ? <DemoUnavailable feature="Password reset"/> : <AccountPage/>}/>
        <Route path="/checkout" element={frontendOnlyDemo ? <DemoUnavailable feature="Checkout"/> : <CheckoutPage/>}/>
        <Route path="/track-order" element={frontendOnlyDemo ? <DemoUnavailable feature="Order tracking"/> : <TrackingPage/>}/>
        <Route path="/support" element={frontendOnlyDemo ? <DemoUnavailable feature="Support requests"/> : <SupportPage/>}/>
        <Route path="/our-story" element={<InfoPage type="story"/>}/>
        <Route path="/stores" element={<InfoPage type="stores"/>}/>
        <Route path="/policies/:slug" element={<InfoPage type="policy"/>}/>
        <Route path="*" element={<InfoPage type="404"/>}/>
      </Routes>
    </main>
    <Footer/>
    <CartDrawer/>
  </>;
}
