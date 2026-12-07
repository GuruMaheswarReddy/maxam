import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { categories, lifestyles } from '../shared/catalog.js';
import { addressSchema, categorySchema, checkoutSchema, couponSchema, email, itemSchema, password, productSchema, settingsSchema } from './validation.js';
import { digest, hashPassword, HttpError, publicUser, safeEqual, signSession, token, verifyPassword, verifySession } from './security.js';
import { calculateCart, createOrder, markPaid, releaseStock } from './commerce.js';
import { paymentsConfigured, paymentSignature, razorpay, sendPasswordReset, shipOrder, uploadSignature } from './integrations.js';
import type { Order, Store, User } from './types.js';

type AuthRequest = Request & { user?: User; sessionDigest?: string };
const wrap = (handler: (req: AuthRequest, res: Response, next: NextFunction) => unknown) => (req: Request, res: Response, next: NextFunction) => Promise.resolve(handler(req, res, next)).catch(next);
const params = (req: Request, key: string) => String(req.params[key]);
const now = () => new Date().toISOString();

export async function createApp(store: Store, options: { sessionSecret?: string; demo?: boolean; production?: boolean; allowedOrigins?: string[] } = {}) {
  const production = options.production ?? process.env.NODE_ENV === 'production';
  const demo = options.demo ?? (!production && store.mode !== 'mongo');
  const secret = options.sessionSecret || process.env.SESSION_SECRET || (production ? '' : token());
  if (production && (secret.length < 32 || store.mode !== 'mongo' || !process.env.APP_URL)) throw new Error('Production requires MongoDB, APP_URL and a SESSION_SECRET with at least 32 characters.');
  if (production && demo) throw new Error('Demo checkout cannot be enabled in production.');
  const allowedOrigins = new Set(options.allowedOrigins || (process.env.ALLOWED_ORIGINS || process.env.APP_URL || 'http://localhost:5173,http://localhost:4173,http://localhost:3001,http://127.0.0.1:5173').split(',').map(s => s.trim()));
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", 'https://checkout.razorpay.com'], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'], imgSrc: ["'self'", 'https:', 'data:'], mediaSrc: ["'self'", 'https:'], connectSrc: ["'self'", 'https://api.cloudinary.com', 'https://api.razorpay.com'], frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'], upgradeInsecureRequests: production ? [] : null } }, crossOriginEmbedderPolicy: false, strictTransportSecurity: production ? undefined : false }));
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many requests. Please try again shortly.' } }));
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), wrap(async (req, res) => {
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) throw new HttpError(503, 'Webhook is not configured.');
    const signature = String(req.headers['x-razorpay-signature'] || '');
    if (!Buffer.isBuffer(req.body) || !safeEqual(signature, paymentSignature(req.body.toString('utf8'), process.env.RAZORPAY_WEBHOOK_SECRET))) throw new HttpError(400, 'Invalid webhook signature.');
    const event = JSON.parse(req.body.toString('utf8'));
    if (event.event === 'payment.captured') {
      const entity = event.payload?.payment?.entity;
      if (!entity?.order_id || !entity.id || entity.status !== 'captured') throw new HttpError(400, 'Invalid payment event.');
      await store.transaction(state => markPaid(state, entity.order_id, entity.id, entity.amount, entity.currency));
    }
    res.json({ received: true });
  }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!req.is('application/json')) return res.status(415).json({ error: 'Requests must use application/json.' });
      const origin = req.get('origin');
      if (origin && !allowedOrigins.has(origin) || production && !origin) return res.status(403).json({ error: 'This request origin is not allowed.' });
    }
    next();
  });
  app.use('/api', wrap(async (req, _res, next) => {
    const raw = verifySession(req.cookies?.maxam_session, secret);
    if (raw) {
      const state = await store.read();
      const session = state.sessions.find(s => s.digest === digest(raw) && s.expiresAt > Date.now());
      if (session) { req.user = state.users.find(u => u.id === session.userId); req.sessionDigest = session.digest; }
    }
    next();
  }));
  const requireUser = (req: AuthRequest, _res: Response, next: NextFunction) => req.user ? next() : next(new HttpError(401, 'Please sign in to continue.'));
  const requireAdmin = (req: AuthRequest, _res: Response, next: NextFunction) => req.user?.role === 'admin' ? next() : next(new HttpError(req.user ? 403 : 401, 'Store administrator access is required.'));
  const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: production, path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 };
  async function issueSession(userId: string, req: AuthRequest, res: Response) {
    const raw = token();
    await store.transaction(state => {
      state.sessions = state.sessions.filter(s => s.expiresAt > Date.now() && s.digest !== req.sessionDigest);
      state.sessions.push({ digest: digest(raw), userId, expiresAt: Date.now() + cookieOptions.maxAge });
    });
    res.cookie('maxam_session', signSession(raw, secret), cookieOptions);
  }
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' } });
  const resetLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many reset attempts. Please try again later.' } });
  const dummyHash = await hashPassword(token());
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const adminEmail = email.parse(process.env.ADMIN_EMAIL);
    const adminPassword = z.string().min(12).max(128).parse(process.env.ADMIN_PASSWORD);
    const passwordHash = await hashPassword(adminPassword);
    await store.transaction(state => {
      const existing = state.users.find(u => u.email === adminEmail);
      if (existing && existing.role !== 'admin') throw new Error('ADMIN_EMAIL belongs to a customer. Choose a separate administrator address.');
      if (!existing) state.users.push({ id: randomUUID(), name: 'Maxam administrator', email: adminEmail, passwordHash, role: 'admin', addresses: [], wishlist: [], createdAt: now() });
    });
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true, mode: demo ? 'demo' : 'live', database: store.mode }));
  app.get('/api/catalog', wrap(async (_req, res) => {
    const state = await store.read();
    res.json({ products: state.products, categories: state.categories, lifestyles, settings: state.settings, demo, paymentsConfigured: paymentsConfigured() });
  }));
  app.get('/api/auth/me', (req: AuthRequest, res) => res.json({ user: req.user ? publicUser(req.user) : null, demo }));
  app.post('/api/auth/register', authLimiter, wrap(async (req, res) => {
    const input = z.object({ name: z.string().trim().min(2).max(100), email, password }).parse(req.body);
    const passwordHash = await hashPassword(input.password);
    const user = await store.transaction(state => {
      if (state.users.some(u => u.email === input.email)) throw new HttpError(409, 'An account already exists with this email. Please sign in.');
      const created: User = { id: randomUUID(), name: input.name, email: input.email, passwordHash, role: 'customer', addresses: [], wishlist: [], createdAt: now() };
      state.users.push(created); return created;
    });
    await issueSession(user.id, req, res);
    res.status(201).json({ user: publicUser(user) });
  }));
  app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
    const input = z.object({ email, password: z.string().min(1).max(128) }).parse(req.body);
    const user = (await store.read()).users.find(u => u.email === input.email);
    const valid = await verifyPassword(input.password, user?.passwordHash || dummyHash);
    if (!user || !valid) throw new HttpError(401, 'Email or password is incorrect.');
    await issueSession(user.id, req, res); res.json({ user: publicUser(user) });
  }));
  app.post('/api/auth/logout', wrap(async (req, res) => {
    if (req.sessionDigest) await store.transaction(state => { state.sessions = state.sessions.filter(s => s.digest !== req.sessionDigest); });
    res.clearCookie('maxam_session', { httpOnly: true, sameSite: 'lax', secure: production, path: '/' }).json({ ok: true });
  }));
  app.post('/api/auth/forgot', resetLimiter, wrap(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    if (!demo && (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)) throw new HttpError(503, 'Password reset email is not configured. Please contact store support.');
    const user = (await store.read()).users.find(u => u.email === input.email);
    const raw = token();
    if (user) {
      await store.transaction(state => { state.resets = state.resets.filter(r => r.userId !== user.id && r.expiresAt > Date.now()); state.resets.push({ digest: digest(raw), userId: user.id, expiresAt: Date.now() + 30 * 60 * 1000 }); });
      if (!demo) await sendPasswordReset(user.email, `${process.env.APP_URL}/account?reset=${raw}`);
    }
    res.json({ message: 'If an account exists for this email, password reset instructions are ready.', ...(demo && user ? { developmentResetToken: raw, demo: true } : {}) });
  }));
  app.post('/api/auth/reset', resetLimiter, wrap(async (req, res) => {
    const input = z.object({ token: z.string().length(64), password }).parse(req.body);
    const passwordHash = await hashPassword(input.password);
    await store.transaction(state => {
      const reset = state.resets.find(r => r.digest === digest(input.token) && r.expiresAt > Date.now());
      if (!reset) throw new HttpError(400, 'This reset link is invalid or has expired.');
      const user = state.users.find(u => u.id === reset.userId)!; user.passwordHash = passwordHash;
      state.resets = state.resets.filter(r => r.userId !== user.id); state.sessions = state.sessions.filter(s => s.userId !== user.id);
    });
    res.clearCookie('maxam_session', { path: '/' }).json({ message: 'Password updated. Please sign in with your new password.' });
  }));

  app.put('/api/account/wishlist', requireUser, wrap(async (req, res) => {
    const { productIds } = z.object({ productIds: z.array(z.string()).max(200) }).parse(req.body);
    const user = await store.transaction(state => { const u = state.users.find(u => u.id === req.user!.id)!; u.wishlist = [...new Set(productIds)].filter(id => state.products.some(p => p.id === id)); return u; });
    res.json({ user: publicUser(user), wishlist: user.wishlist });
  }));
  app.get('/api/account/addresses', requireUser, (req: AuthRequest, res) => res.json({ addresses: req.user!.addresses }));
  app.post('/api/account/addresses', requireUser, wrap(async (req, res) => {
    const address = { ...addressSchema.parse(req.body), id: randomUUID() };
    const addresses = await store.transaction(state => { const u = state.users.find(u => u.id === req.user!.id)!; if (u.addresses.length >= 20) throw new HttpError(400, 'You can save up to 20 addresses.'); u.addresses.push(address); return u.addresses; });
    res.status(201).json({ address, addresses });
  }));
  app.put('/api/account/addresses/:id', requireUser, wrap(async (req, res) => {
    const address = { ...addressSchema.parse(req.body), id: params(req, 'id') };
    const addresses = await store.transaction(state => { const u = state.users.find(u => u.id === req.user!.id)!; const index = u.addresses.findIndex(a => a.id === address.id); if (index < 0) throw new HttpError(404, 'Address not found.'); u.addresses[index] = address; return u.addresses; });
    res.json({ address, addresses });
  }));
  app.delete('/api/account/addresses/:id', requireUser, wrap(async (req, res) => {
    const addresses = await store.transaction(state => { const u = state.users.find(u => u.id === req.user!.id)!; u.addresses = u.addresses.filter(a => a.id !== params(req, 'id')); return u.addresses; }); res.json({ addresses });
  }));
  app.post('/api/coupons/validate', wrap(async (req, res) => {
    const input = z.object({ code: z.string().min(1).max(40), items: z.array(itemSchema).min(1).max(50) }).parse(req.body);
    const cart = calculateCart(await store.read(), input.items, input.code);
    res.json({ code: cart.coupon!.code, discount: cart.discount, subtotal: cart.subtotal, shipping: cart.shipping, total: cart.total });
  }));
  app.get('/api/delivery', wrap(async (req, res) => {
    const pincode = z.string().regex(/^[1-9]\d{5}$/).parse(req.query.pincode);
    // A format check is deliberately not advertised as confirmed provider serviceability.
    res.json({ pincode, available: demo ? true : null, demo, estimate: demo ? 'Demo estimate: delivery in 3–7 business days.' : 'PIN format accepted. Delivery availability is confirmed by our shipping team.', message: demo ? 'Demo estimate: delivery in 3–7 business days.' : 'Delivery availability will be confirmed before dispatch.' });
  }));
  app.post('/api/orders', requireUser, wrap(async (req, res) => {
    const input = checkoutSchema.parse(req.body);
    if (input.paymentMethod === 'razorpay' && !paymentsConfigured()) throw new HttpError(503, 'Online payments are not configured yet.');
    const result = await store.transaction(state => createOrder(state, req.user!.id, input, demo));
    let order = result.order;
    if (input.paymentMethod === 'razorpay' && !result.existing) {
      try {
        const providerOrder = await razorpay('orders', { amount: order.total * 100, currency: 'INR', receipt: order.number, notes: { maxamOrderId: order.id } });
        order = await store.transaction(state => { const found = state.orders.find(o => o.id === order.id)!; found.razorpayOrderId = providerOrder.id; return found; });
      } catch (error) {
        await store.transaction(state => { const found = state.orders.find(o => o.id === order.id)!; releaseStock(state, found); found.status = 'cancelled'; found.paymentStatus = 'failed'; }); throw error;
      }
    }
    res.status(result.existing ? 200 : 201).json({ order, ...(order.razorpayOrderId && order.paymentStatus === 'pending' ? { payment: { key: process.env.RAZORPAY_KEY_ID, order_id: order.razorpayOrderId, amount: order.total * 100, currency: 'INR' } } : {}), demo });
  }));
  app.get('/api/orders', requireUser, wrap(async (req, res) => { res.json({ orders: (await store.read()).orders.filter(o => o.userId === req.user!.id).reverse() }); }));
  app.get('/api/orders/:id', requireUser, wrap(async (req, res) => {
    const order = (await store.read()).orders.find(o => (o.id === params(req, 'id') || o.number === params(req, 'id')) && o.userId === req.user!.id);
    if (!order) throw new HttpError(404, 'Order not found.'); res.json({ order });
  }));
  app.get('/api/orders/:id/track', requireUser, wrap(async (req, res) => {
    const order = (await store.read()).orders.find(o => (o.id === params(req, 'id') || o.number === params(req, 'id')) && o.userId === req.user!.id);
    if (!order) throw new HttpError(404, 'Order not found.'); res.json({ order, tracking: order.tracking || null, status: order.status, demo: order.paymentMethod === 'demo' });
  }));
  app.post('/api/payments/verify', requireUser, wrap(async (req, res) => {
    const input = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }).parse(req.body);
    const order = (await store.read()).orders.find(o => o.razorpayOrderId === input.razorpay_order_id && o.userId === req.user!.id);
    if (!order || !process.env.RAZORPAY_KEY_SECRET) throw new HttpError(404, 'Payment order not found.');
    if (!safeEqual(input.razorpay_signature, paymentSignature(`${input.razorpay_order_id}|${input.razorpay_payment_id}`, process.env.RAZORPAY_KEY_SECRET))) throw new HttpError(400, 'Payment signature is invalid.');
    const payment = await razorpay(`payments/${encodeURIComponent(input.razorpay_payment_id)}`);
    if (payment.status !== 'captured' || payment.order_id !== order.razorpayOrderId) throw new HttpError(409, 'Payment is awaiting capture. Your order will update after confirmation.');
    const confirmed = await store.transaction(state => markPaid(state, input.razorpay_order_id, input.razorpay_payment_id, payment.amount, payment.currency));
    res.json({ order: confirmed });
  }));
  app.post('/api/newsletter', resetLimiter, wrap(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    await store.transaction(state => { if (!state.subscribers.some(s => s.email === input.email)) state.subscribers.push({ email: input.email, createdAt: now() }); });
    res.status(201).json({ message: 'You’re on the list. Thanks for joining Maxam.' });
  }));
  app.post('/api/support', resetLimiter, wrap(async (req, res) => {
    const input = z.object({ name: z.string().trim().min(2).max(100), email, message: z.string().trim().min(10).max(5000) }).parse(req.body);
    const inquiry = { ...input, id: randomUUID(), createdAt: now() };
    await store.transaction(state => { state.inquiries.push(inquiry); });
    res.status(201).json({ id: inquiry.id, message: 'Your message has been saved for the Maxam support team.' });
  }));
  app.get('/api/products/:id/reviews', wrap(async (req, res) => { res.json({ reviews: (await store.read()).reviews.filter(r => r.productId === params(req, 'id') && r.approved) }); }));
  app.post('/api/products/:id/reviews', requireUser, wrap(async (req, res) => {
    const input = z.object({ rating: z.number().int().min(1).max(5), title: z.string().trim().min(3).max(150), body: z.string().trim().min(10).max(3000) }).parse(req.body);
    const review = await store.transaction(state => {
      const productId = params(req, 'id');
      if (!state.products.some(p => p.id === productId)) throw new HttpError(404, 'Product not found.');
      const purchased = state.orders.some(o => o.userId === req.user!.id && ['paid', 'demo'].includes(o.paymentStatus) && o.items.some(i => i.productId === productId));
      if (!purchased) throw new HttpError(403, 'Reviews are available after purchasing this product.');
      if (state.reviews.some(r => r.userId === req.user!.id && r.productId === productId)) throw new HttpError(409, 'You already reviewed this product.');
      const created = { ...input, id: randomUUID(), productId, userId: req.user!.id, name: req.user!.name, approved: false, demo, createdAt: now() };
      state.reviews.push(created); return created;
    }); res.status(201).json({ review, message: 'Your review is awaiting moderation.' });
  }));

  app.use('/api/admin', requireAdmin);
  app.get('/api/admin/overview', wrap(async (_req, res) => {
    const s = await store.read(); const orders = [...s.orders].reverse();
    res.json({ stats: { revenue: orders.filter(o => o.paymentStatus === 'paid').reduce((sum, o) => sum + o.total, 0), demoRevenue: orders.filter(o => o.paymentStatus === 'demo').reduce((sum, o) => sum + o.total, 0), orders: orders.length, customers: s.users.filter(u => u.role === 'customer').length, lowStock: s.products.filter(p => p.stock < 10).length }, orders: orders.slice(0, 20), customers: s.users.filter(u => u.role === 'customer').map(publicUser), demo });
  }));
  app.get('/api/admin/products', wrap(async (_req, res) => res.json({ products: (await store.read()).products })));
  app.post('/api/admin/products', wrap(async (req, res) => {
    const product = productSchema.parse({ ...req.body, id: req.body.id || randomUUID() });
    await store.transaction(state => { if (state.products.some(p => p.slug === product.slug || p.id === product.id)) throw new HttpError(409, 'Product ID or URL already exists.'); state.products.push(product); });
    res.status(201).json({ product });
  }));
  app.put('/api/admin/products/:id', wrap(async (req, res) => {
    const product = productSchema.parse({ ...req.body, id: params(req, 'id') });
    await store.transaction(state => { const index = state.products.findIndex(p => p.id === product.id); if (index < 0) throw new HttpError(404, 'Product not found.'); if (state.products.some(p => p.slug === product.slug && p.id !== product.id)) throw new HttpError(409, 'Product URL already exists.'); state.products[index] = product; });
    res.json({ product });
  }));
  app.delete('/api/admin/products/:id', wrap(async (req, res) => { await store.transaction(state => { state.products = state.products.filter(p => p.id !== params(req, 'id')); }); res.json({ ok: true }); }));
  app.get('/api/admin/categories', wrap(async (_req, res) => res.json({ categories: (await store.read()).categories })));
  app.put('/api/admin/categories', wrap(async (req, res) => {
    const input = z.object({ categories: z.array(categorySchema).max(100) }).parse(req.body);
    const slugs = input.categories.flatMap(c => [c.slug, ...c.subcategories.filter(s => s.slug !== c.slug).map(s => s.slug)]);
    if (new Set(slugs).size !== slugs.length) throw new HttpError(400, 'Category URL slugs must be unique.');
    await store.transaction(state => { state.categories = input.categories; }); res.json(input);
  }));
  app.get('/api/admin/settings', wrap(async (_req, res) => res.json({ settings: (await store.read()).settings })));
  app.patch('/api/admin/settings', wrap(async (req, res) => {
    const input = settingsSchema.parse(req.body);
    const settings = await store.transaction(state => { state.settings = { ...state.settings, ...input }; return state.settings; }); res.json({ settings });
  }));
  app.get('/api/admin/coupons', wrap(async (_req, res) => res.json({ coupons: (await store.read()).coupons })));
  app.post('/api/admin/coupons', wrap(async (req, res) => {
    const input = couponSchema.parse(req.body); const coupon = { ...input, id: randomUUID(), used: 0 };
    await store.transaction(state => { if (state.coupons.some(c => c.code === coupon.code)) throw new HttpError(409, 'Coupon code already exists.'); state.coupons.push(coupon); }); res.status(201).json({ coupon });
  }));
  app.put('/api/admin/coupons/:id', wrap(async (req, res) => {
    const input = couponSchema.parse(req.body);
    const coupon = await store.transaction(state => { const index = state.coupons.findIndex(c => c.id === params(req, 'id')); if (index < 0) throw new HttpError(404, 'Coupon not found.'); if (state.coupons.some(c => c.code === input.code && c.id !== params(req, 'id'))) throw new HttpError(409, 'Coupon code already exists.'); state.coupons[index] = { ...state.coupons[index], ...input, id: params(req, 'id') }; return state.coupons[index]; }); res.json({ coupon });
  }));
  app.delete('/api/admin/coupons/:id', wrap(async (req, res) => { await store.transaction(state => { state.coupons = state.coupons.filter(c => c.id !== params(req, 'id')); }); res.json({ ok: true }); }));
  app.get('/api/admin/orders', wrap(async (_req, res) => res.json({ orders: [...(await store.read()).orders].reverse() })));
  app.patch('/api/admin/orders/:id', wrap(async (req, res) => {
    const input = z.object({ status: z.enum(['processing', 'shipped', 'delivered', 'cancelled', 'confirmed']), tracking: z.object({ courier: z.string().max(100), number: z.string().max(100), url: z.string().url().startsWith('https://').optional() }).optional() }).parse(req.body);
    const order = await store.transaction(state => {
      const found = state.orders.find(o => o.id === params(req, 'id')); if (!found) throw new HttpError(404, 'Order not found.');
      if (found.status === 'cancelled' || found.status === 'delivered') throw new HttpError(409, 'This order cannot be changed.');
      if (input.status === 'cancelled') {
        if (found.paymentStatus === 'paid') throw new HttpError(409, 'Refund this payment in Razorpay before cancelling. Automatic refunds are not enabled.');
        releaseStock(state, found);
      } else if (!['paid', 'demo'].includes(found.paymentStatus) || found.status === 'payment-review') throw new HttpError(409, 'Payment and inventory must be confirmed before fulfilment.');
      found.status = input.status; found.updatedAt = now(); if (input.tracking) found.tracking = input.tracking; return found;
    }); res.json({ order });
  }));
  app.post('/api/admin/orders/:id/ship', wrap(async (req, res) => {
    const order = (await store.read()).orders.find(o => o.id === params(req, 'id'));
    if (!order) throw new HttpError(404, 'Order not found.');
    if (order.tracking?.shipmentId || !['confirmed', 'processing'].includes(order.status)) throw new HttpError(409, 'This order is not ready for a new shipment.');
    const tracking = await shipOrder(order);
    const updated = await store.transaction(state => { const found = state.orders.find(o => o.id === order.id)!; found.tracking = tracking; found.status = 'processing'; found.updatedAt = now(); return found; }); res.json({ order: updated });
  }));
  app.get('/api/admin/customers', wrap(async (_req, res) => res.json({ customers: (await store.read()).users.filter(u => u.role === 'customer').map(publicUser) })));
  app.get('/api/admin/reviews', wrap(async (_req, res) => res.json({ reviews: (await store.read()).reviews })));
  app.patch('/api/admin/reviews/:id', wrap(async (req, res) => {
    const input = z.object({ approved: z.boolean() }).parse(req.body);
    const review = await store.transaction(state => { const review = state.reviews.find(r => r.id === params(req, 'id')); if (!review) throw new HttpError(404, 'Review not found.'); review.approved = input.approved; const reviews = state.reviews.filter(r => r.productId === review.productId && r.approved); const product = state.products.find(p => p.id === review.productId); if (product) { product.reviewCount = reviews.length; product.rating = reviews.length ? Math.round(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length * 10) / 10 : 0; } return review; }); res.json({ review });
  }));
  app.delete('/api/admin/reviews/:id', wrap(async (req, res) => { await store.transaction(state => { const removed = state.reviews.find(r => r.id === params(req, 'id')); state.reviews = state.reviews.filter(r => r.id !== params(req, 'id')); if (removed) { const reviews = state.reviews.filter(r => r.productId === removed.productId && r.approved); const product = state.products.find(p => p.id === removed.productId); if (product) { product.reviewCount = reviews.length; product.rating = reviews.length ? Math.round(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length * 10) / 10 : 0; } } }); res.json({ ok: true }); }));
  app.get('/api/admin/inquiries', wrap(async (_req, res) => res.json({ inquiries: [...(await store.read()).inquiries].reverse() })));
  app.get('/api/admin/subscribers', wrap(async (_req, res) => res.json({ subscribers: (await store.read()).subscribers })));
  app.post('/api/admin/uploads/sign', wrap(async (req, res) => { const { resourceType } = z.object({ resourceType: z.enum(['image', 'video']) }).parse(req.body); res.json(uploadSignature(resourceType)); }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  const siteOrigin = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  const xmlEscape = (s: string) => s.replace(/[<>&'\"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
  app.get('/sitemap.xml', wrap(async (_req, res) => {
    const state = await store.read();
    const urls = ['/', '/our-story', '/support', '/collections/all', ...state.products.map(p => `/products/${p.slug}`), ...state.categories.flatMap(c => [`/collections/${c.slug}`, ...c.subcategories.map(s => `/collections/${s.slug}`)]), ...lifestyles.map((l: any) => `/collections/${typeof l === 'string' ? l.toLowerCase().replace(/\s+/g, '-') : l.slug}`)];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].map(path => `<url><loc>${xmlEscape(siteOrigin + path)}</loc></url>`).join('')}</urlset>`);
  }));
  app.get('/robots.txt', (_req, res) => res.type('text/plain').send(`User-agent: *\n${demo ? 'Disallow: /' : 'Allow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\nDisallow: /api/'}\nSitemap: ${siteOrigin}/sitemap.xml\n`));
  const dist = resolve('dist');
  if (existsSync(resolve(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: production ? '1h' : 0 }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => res.sendFile(resolve(dist, 'index.html')));
  }
  app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.issues[0]?.message || 'Please check the supplied values.', issues: error.issues.map(i => ({ path: i.path.join('.'), message: i.message })) });
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ error: 'Request JSON is invalid.' });
    console.error('Request failed:', error?.name || 'Error', error?.code || '');
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });
  return app;
}
