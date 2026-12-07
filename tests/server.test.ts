import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { createStore, initialState } from '../server/store.js';
import { createOrder, expireReservations } from '../server/commerce.js';
import { digest, signSession, token } from '../server/security.js';
import { categories, defaultShopByCategory, seedProducts } from '../shared/catalog.js';
import { productSchema } from '../server/validation.js';
import type { Store } from '../server/types.js';

const address = { name: 'Test Customer', email: 'customer@example.test', phone: '9876543210', line1: '12 Test Street', line2: '', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' };
const credentials = { name: 'Test Customer', email: 'customer@example.test', password: 'test-password-12345' };
const secret = 'test-session-secret-only-at-least-32-characters';
async function fixture() {
  const store = await createStore({ memory: true });
  const app = await createApp(store, { sessionSecret: secret, demo: true });
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send(credentials).expect(201);
  const state = await store.read();
  const product = state.products[0];
  const input = { items: [{ productId: product.id, color: product.colors[0].name, quantity: 1 }], address, paymentMethod: 'demo' as const, idempotencyKey: 'checkout-test-unique-01' };
  return { store, app, agent, product, input };
}

test('demo catalogue has local images for every product and permits future products without images', () => {
  for (const category of categories) assert.match(category.image, /^\/images\/.+\.jpg$/);
  for (const product of seedProducts) {
    assert.ok(product.images.length, `Missing product image: ${product.name}`);
    for (const image of product.images) assert.match(image, /^\/images\/.+\.(?:jpg|webp)$/);
  }
  const { settings } = initialState();
  const imagePaths = [
    ...categories.map(category => category.image),
    ...seedProducts.flatMap(product => product.images),
    settings.heroImage,
    settings.heroMobileImage,
    ...settings.banners.flatMap(banner => [banner.desktopImage, banner.mobileImage]),
    settings.siteContent?.lifestyleImage,
  ].filter((image): image is string => Boolean(image));
  for (const image of imagePaths) assert.ok(existsSync(new URL(`../public${image}`, import.meta.url)), `Missing local photo: ${image}`);
  assert.deepEqual(productSchema.parse({ ...seedProducts[0], images: [] }).images, []);
});

test('registration stores a password hash, ignores role escalation and sets a protected session cookie', async () => {
  const store = await createStore({ memory: true });
  const app = await createApp(store, { sessionSecret: secret, demo: true });
  const response = await request(app).post('/api/auth/register').send({ ...credentials, role: 'admin' }).expect(201);
  assert.equal(response.body.user.role, 'customer');
  assert.equal(response.body.user.passwordHash, undefined);
  assert.notEqual((await store.read()).users[0].passwordHash, credentials.password);
  const cookie = response.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  await request(app).get('/api/admin/products').set('Cookie', cookie).expect(403);
  const tampered = cookie.replace(/maxam_session=./, 'maxam_session=z');
  const me = await request(app).get('/api/auth/me').set('Cookie', tampered).expect(200);
  assert.equal(me.body.user, null);
  await store.close();
});

test('storefront category settings are validated and saved for administrators', async () => {
  const store = await createStore({ memory: true });
  const app = await createApp(store, { sessionSecret: secret, demo: true });
  const rawSession = token();
  const adminId = 'category-settings-admin';
  await store.transaction(state => {
    state.users.push({ id: adminId, name: 'Store Admin', email: 'admin@example.test', passwordHash: 'unused', role: 'admin', addresses: [], wishlist: [], createdAt: new Date().toISOString() });
    state.sessions.push({ digest: digest(rawSession), userId: adminId, expiresAt: Date.now() + 60_000 });
  });
  const cookie = `maxam_session=${signSession(rawSession, secret)}`;
  const response = await request(app).patch('/api/admin/settings').set('Cookie', cookie).send({ shopByCategory: defaultShopByCategory }).expect(200);
  assert.deepEqual(response.body.settings.shopByCategory, defaultShopByCategory);
  assert.deepEqual((await store.read()).settings.shopByCategory, defaultShopByCategory);
  await request(app).patch('/api/admin/settings').set('Cookie', cookie).send({ shopByCategory: { ...defaultShopByCategory, items: [{ ...defaultShopByCategory.items[0], href: 'https://example.test' }] } }).expect(400);
  await store.close();
});

test('checkout calculates authoritative prices and valid discounts and reserves inventory once', async () => {
  const { store, agent, product, input } = await fixture();
  const response = await agent.post('/api/orders').send({ ...input, coupon: 'welcome10', total: 1, items: [{ ...input.items[0], price: 1 }] }).expect(201);
  const order = response.body.order;
  assert.equal(order.subtotal, product.price);
  assert.equal(order.discount, Math.min(Math.floor(product.price / 10), 1500));
  assert.equal(order.total, product.price - order.discount + (await store.read()).settings.shippingFee);
  assert.equal(order.paymentStatus, 'demo');
  assert.equal((await store.read()).products[0].stock, product.stock - 1);
  const repeated = await agent.post('/api/orders').send({ ...input, coupon: 'welcome10' }).expect(200);
  assert.equal(repeated.body.order.id, order.id);
  assert.equal((await store.read()).products[0].stock, product.stock - 1);
  await agent.post('/api/orders').send({ ...input, items: [{ ...input.items[0], quantity: 2 }] }).expect(409);
  await store.close();
});

test('simultaneous checkouts cannot oversell stock', async () => {
  const { store, agent, input } = await fixture();
  await store.transaction(s => { s.products[0].stock = 1; });
  const responses = await Promise.all([
    agent.post('/api/orders').send({ ...input, idempotencyKey: 'concurrent-checkout-01' }),
    agent.post('/api/orders').send({ ...input, idempotencyKey: 'concurrent-checkout-02' }),
  ]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  const state = await store.read();
  assert.equal(state.products[0].stock, 0);
  assert.equal(state.orders.length, 1);
  await store.close();
});

test('duplicate cart lines cannot bypass the per-product stock check', async () => {
  const { store, agent, input } = await fixture();
  await store.transaction(s => { s.products[0].stock = 1; });
  await agent.post('/api/orders').send({ ...input, items: [input.items[0], input.items[0]] }).expect(409);
  assert.equal((await store.read()).products[0].stock, 1);
  await store.close();
});

test('orders and addresses are scoped to the authenticated customer', async () => {
  const { store, app, agent, input } = await fixture();
  const order = (await agent.post('/api/orders').send(input).expect(201)).body.order;
  const saved = (await agent.post('/api/account/addresses').send(address).expect(201)).body.address;
  const other = request.agent(app);
  await other.post('/api/auth/register').send({ ...credentials, email: 'other@example.test' }).expect(201);
  await other.get(`/api/orders/${order.id}`).expect(404);
  await other.get(`/api/orders/${order.number}/track`).expect(404);
  await other.put(`/api/account/addresses/${saved.id}`).send(address).expect(404);
  assert.equal((await other.get('/api/orders')).body.orders.length, 0);
  await store.close();
});

test('cross-origin mutations and form requests are refused', async () => {
  const { store, app, agent } = await fixture();
  await agent.post('/api/auth/logout').set('Origin', 'https://attacker.test').send({}).expect(403);
  await request(app).post('/api/auth/login').type('form').send(credentials).expect(415);
  assert.equal((await agent.get('/api/auth/me')).body.user.email, credentials.email);
  await agent.post('/api/auth/logout').send({}).expect(200);
  assert.equal((await agent.get('/api/auth/me')).body.user, null);
  await store.close();
});

test('reset tokens are single-use and reset invalidates all old sessions', async () => {
  const { store, app, agent } = await fixture();
  const reset = await request(app).post('/api/auth/forgot').send({ email: credentials.email }).expect(200);
  assert.equal(reset.body.demo, true);
  const resetToken = reset.body.developmentResetToken;
  await request(app).post('/api/auth/reset').send({ token: resetToken, password: 'new-password-67890' }).expect(200);
  assert.equal((await agent.get('/api/auth/me')).body.user, null);
  await request(app).post('/api/auth/reset').send({ token: resetToken, password: 'another-password-67890' }).expect(400);
  await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password }).expect(401);
  await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'new-password-67890' }).expect(200);
  await store.close();
});

test('production rejects local demo storage and missing production configuration', async () => {
  const store = await createStore({ memory: true });
  await assert.rejects(() => createApp(store, { production: true, sessionSecret: secret }), /Production requires/);
  await store.close();
});

test('expired unpaid stock reservations are restored exactly once', async () => {
  const { store, input, product } = await fixture();
  await store.transaction(state => {
    state.products[0].demo = false;
    const result = createOrder(state, state.users[0].id, { ...input, paymentMethod: 'razorpay' }, false);
    result.order.reservedUntil = Date.now() - 1000;
    assert.equal(state.products[0].stock, product.stock - 1);
    expireReservations(state); expireReservations(state);
    assert.equal(state.products[0].stock, product.stock);
    assert.equal(state.orders[0].status, 'cancelled');
  });
  await store.close();
});

test('demo products never accept a real-money order, and malformed quantities fail validation', async () => {
  const { store, agent, input } = await fixture();
  await assert.rejects(() => store.transaction(state => createOrder(state, state.users[0].id, { ...input, paymentMethod: 'razorpay' }, false)), /Demo products/);
  await agent.post('/api/orders').send({ ...input, items: [{ ...input.items[0], quantity: -1 }] }).expect(400);
  await agent.post('/api/orders').send({ ...input, items: [{ ...input.items[0], color: 'Unknown' }] }).expect(400);
  await store.close();
});
