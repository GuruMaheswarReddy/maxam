import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { checkoutSchema } from './validation.js';
import type { State, Order, Coupon } from './types.js';
import { digest, HttpError } from './security.js';

export function releaseStock(state: State, order: Order) {
  if (order.stockReleased) return;
  for (const item of order.items) { const product = state.products.find(p => p.id === item.productId); if (product) product.stock += item.quantity; }
  if (order.coupon) { const coupon = state.coupons.find(c => c.code === order.coupon); if (coupon) coupon.used = Math.max(0, coupon.used - 1); }
  order.stockReleased = true;
}
export function expireReservations(state: State) {
  for (const order of state.orders) {
    if (order.status === 'awaiting-payment' && order.reservedUntil && order.reservedUntil < Date.now()) {
      releaseStock(state, order); order.status = 'cancelled'; order.paymentStatus = 'failed'; order.updatedAt = new Date().toISOString();
    }
  }
}
export function calculateCart(state: State, input: { productId: string; color: string; quantity: number }[], code?: string) {
  const merged = new Map<string, { productId: string; color: string; quantity: number }>();
  const productQuantities = new Map<string, number>();
  for (const item of input) {
    const key = `${item.productId}:${item.color}`;
    const previous = merged.get(key);
    merged.set(key, { ...item, quantity: (previous?.quantity || 0) + item.quantity });
    productQuantities.set(item.productId, (productQuantities.get(item.productId) || 0) + item.quantity);
  }
  const items = [...merged.values()].map(item => {
    const product = state.products.find(p => p.id === item.productId);
    if (!product) throw new HttpError(400, 'A product in your cart is no longer available.');
    if (!product.colors.some(c => c.name === item.color)) throw new HttpError(400, `Choose an available colour for ${product.name}.`);
    if ((productQuantities.get(product.id) || 0) > 10) throw new HttpError(400, 'A maximum of 10 units per product is allowed.');
    if (product.stock < (productQuantities.get(product.id) || 0)) throw new HttpError(409, `${product.name} has insufficient stock. Please update your cart.`);
    return { ...item, name: product.name, image: product.images[0], price: product.price };
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let coupon: Coupon | undefined;
  let discount = 0;
  if (code) {
    coupon = state.coupons.find(c => c.code === code.trim().toUpperCase());
    if (!coupon || !coupon.active || coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now() || coupon.usageLimit && coupon.used >= coupon.usageLimit) throw new HttpError(400, 'This coupon is not available.');
    if (subtotal < coupon.minOrder) throw new HttpError(400, `This coupon requires an order of ₹${coupon.minOrder.toLocaleString('en-IN')} or more.`);
    discount = coupon.type === 'percent' ? Math.floor(subtotal * coupon.value / 100) : coupon.value;
    discount = Math.min(subtotal, discount, coupon.maxDiscount ?? Infinity);
  }
  const shipping = subtotal >= state.settings.freeShippingAbove ? 0 : state.settings.shippingFee;
  return { items, subtotal, discount, shipping, total: subtotal - discount + shipping, coupon };
}

export function createOrder(state: State, userId: string, input: z.infer<typeof checkoutSchema>, demoAllowed: boolean) {
  const requestDigest = digest(JSON.stringify({ items: input.items, address: input.address, coupon: input.coupon || '', paymentMethod: input.paymentMethod }));
  const previous = state.orders.find(o => o.userId === userId && o.idempotencyKey === input.idempotencyKey);
  if (previous) {
    if (previous.requestDigest !== requestDigest) throw new HttpError(409, 'This checkout key was already used for another cart. Please start a new checkout.');
    return { order: previous, existing: true };
  }
  expireReservations(state);
  if (input.paymentMethod === 'demo' && !demoAllowed) throw new HttpError(400, 'Demo checkout is disabled.');
  if (input.paymentMethod === 'razorpay' && input.items.some(item => state.products.find(p => p.id === item.productId)?.demo)) throw new HttpError(400, 'Demo products cannot be purchased with real payments.');
  const cart = calculateCart(state, input.items, input.coupon);
  const timestamp = new Date().toISOString();
  const order: Order = {
    id: randomUUID(), number: `MX-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`, userId, requestDigest, idempotencyKey: input.idempotencyKey,
    items: cart.items, address: input.address, subtotal: cart.subtotal, discount: cart.discount, shipping: cart.shipping, total: cart.total,
    coupon: cart.coupon?.code, status: input.paymentMethod === 'demo' ? 'confirmed' : 'awaiting-payment', paymentStatus: input.paymentMethod === 'demo' ? 'demo' : 'pending', paymentMethod: input.paymentMethod,
    createdAt: timestamp, updatedAt: timestamp, reservedUntil: input.paymentMethod === 'razorpay' ? Date.now() + 15 * 60 * 1000 : undefined,
  };
  for (const item of cart.items) state.products.find(p => p.id === item.productId)!.stock -= item.quantity;
  if (cart.coupon) cart.coupon.used += 1;
  state.orders.push(order);
  return { order, existing: false };
}

export function markPaid(state: State, providerOrderId: string, paymentId: string, amount: number, currency: string) {
  const order = state.orders.find(o => o.razorpayOrderId === providerOrderId);
  if (!order || order.total * 100 !== amount || currency !== 'INR') throw new HttpError(400, 'Payment does not match this order.');
  if (order.paymentStatus === 'paid') return order;
  if (state.orders.some(o => o.id !== order.id && o.razorpayPaymentId === paymentId)) throw new HttpError(400, 'Payment was already used.');
  order.razorpayPaymentId = paymentId;
  order.paymentStatus = 'paid';
  order.status = order.stockReleased ? 'payment-review' : 'confirmed';
  order.updatedAt = new Date().toISOString();
  delete order.reservedUntil;
  return order;
}
