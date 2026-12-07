import { createHash, createHmac } from 'node:crypto';
import { HttpError } from './security.js';
import type { Order } from './types.js';

export function paymentsConfigured() { return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET); }
export async function razorpay(path: string, body?: unknown) {
  if (!paymentsConfigured()) throw new HttpError(503, 'Payments are not configured yet. Please contact the store.');
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new HttpError(502, 'The payment provider could not complete this request. Please try again.');
  return response.json() as Promise<any>;
}
export const paymentSignature = (value: string, secret: string) => createHmac('sha256', secret).update(value).digest('hex');
export function uploadSignature(resourceType: 'image' | 'video') {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) throw new HttpError(503, 'Media uploads need Cloudinary configuration. You can use existing HTTPS media URLs in the meantime.');
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'maxam';
  const signature = createHash('sha256').update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest('hex');
  return { signature, timestamp, cloudName, apiKey, folder, signatureAlgorithm: 'sha256', uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload` };
}
export async function sendPasswordReset(email: string, resetUrl: string) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new HttpError(503, 'Password reset emails are not configured. Please contact store support.');
  const response = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email], subject: 'Reset your Maxam password', text: `Use this link to reset your password. It expires in 30 minutes.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.` }) });
  if (!response.ok) throw new HttpError(502, 'The reset email could not be sent. Please try again later.');
}
export async function shipOrder(order: Order) {
  if (!process.env.SHIPROCKET_TOKEN || !process.env.SHIPROCKET_PICKUP_LOCATION) throw new HttpError(503, 'Shipping integration needs SHIPROCKET_TOKEN and SHIPROCKET_PICKUP_LOCATION.');
  if (order.paymentStatus !== 'paid') throw new HttpError(400, 'Only paid live orders can be sent to the shipping provider.');
  const a = order.address;
  const names = a.name.split(' ');
  const response = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${process.env.SHIPROCKET_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: order.number, order_date: order.createdAt.slice(0, 19).replace('T', ' '), pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION, billing_customer_name: names[0], billing_last_name: names.slice(1).join(' '), billing_address: a.line1, billing_address_2: a.line2, billing_city: a.city, billing_pincode: a.pincode, billing_state: a.state, billing_country: 'India', billing_email: a.email, billing_phone: a.phone.replace(/\D/g, '').slice(-10), shipping_is_billing: true, order_items: order.items.map(i => ({ name: i.name, sku: i.productId, units: i.quantity, selling_price: i.price })), payment_method: 'Prepaid', sub_total: order.subtotal, total_discount: order.discount, shipping_charges: order.shipping, length: Number(process.env.SHIPROCKET_PACKAGE_LENGTH || 30), breadth: Number(process.env.SHIPROCKET_PACKAGE_BREADTH || 30), height: Number(process.env.SHIPROCKET_PACKAGE_HEIGHT || 30), weight: Number(process.env.SHIPROCKET_PACKAGE_WEIGHT || 2) }) });
  if (!response.ok) throw new HttpError(502, 'The shipping provider could not create this shipment.');
  const result = await response.json() as any;
  if (!result.shipment_id) throw new HttpError(502, 'The shipping provider did not return a shipment ID.');
  return { shipmentId: String(result.shipment_id), courier: 'Shiprocket', number: result.awb_code || '', url: result.awb_code ? `https://shiprocket.co/tracking/${encodeURIComponent(result.awb_code)}` : undefined };
}
