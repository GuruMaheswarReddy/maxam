import type { Product, Category, ShopByCategorySettings } from '../shared/catalog.js';

export type Address = { id?: string; name: string; email: string; phone: string; line1: string; line2?: string; city: string; state: string; pincode: string };
export type User = { id: string; name: string; email: string; passwordHash: string; role: 'customer' | 'admin'; addresses: Address[]; wishlist: string[]; createdAt: string };
export type Session = { digest: string; userId: string; expiresAt: number };
export type Coupon = { id: string; code: string; type: 'percent' | 'fixed'; value: number; minOrder: number; maxDiscount?: number; active: boolean; expiresAt?: string; usageLimit?: number; used: number };
export type Order = {
  id: string; number: string; userId: string; idempotencyKey: string; requestDigest: string;
  items: { productId: string; name: string; image: string; color: string; quantity: number; price: number }[];
  address: Address; subtotal: number; discount: number; shipping: number; total: number; coupon?: string;
  status: 'confirmed' | 'awaiting-payment' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'payment-review';
  paymentStatus: 'demo' | 'pending' | 'paid' | 'failed' | 'refunded'; paymentMethod: 'demo' | 'razorpay';
  createdAt: string; updatedAt: string; reservedUntil?: number; stockReleased?: boolean;
  razorpayOrderId?: string; razorpayPaymentId?: string;
  tracking?: { courier: string; number: string; url?: string; shipmentId?: string };
};
export type Settings = {
  brandName: string; logoUrl: string; primaryColor: string; secondaryColor: string; fontFamily: string;
  announcement: string; heroTitle: string; heroSubtitle: string; heroImage: string; heroMobileImage: string; heroCta: string; heroLink: string;
  banners: { id: string; title: string; subtitle: string; desktopImage: string; mobileImage: string; href: string; eyebrow?: string; cta?: string; detail?: string; detailSub?: string; imageAlt?: string }[];
  homepageSections: { id: string; title: string; enabled: boolean }[];
  navigation: { label: string; href: string }[]; footerText: string; footerLinks: { label: string; href: string }[];
  seoTitle: string; seoDescription: string; supportEmail: string; shippingFee: number; freeShippingAbove: number;
  shopByCategory?: ShopByCategorySettings;
  siteContent?: Record<string, string>;
};
export type Review = { id: string; productId: string; userId: string; name: string; rating: number; title: string; body: string; approved: boolean; demo: boolean; createdAt: string };
export type State = { products: Product[]; categories: Category[]; users: User[]; sessions: Session[]; coupons: Coupon[]; orders: Order[]; settings: Settings; reviews: Review[]; resets: { digest: string; userId: string; expiresAt: number }[]; subscribers: { email: string; createdAt: string }[]; inquiries: { id: string; name: string; email: string; message: string; createdAt: string }[] };
export interface Store { read(): Promise<State>; transaction<T>(fn: (state: State) => T | Promise<T>): Promise<T>; close(): Promise<void>; mode: 'mongo' | 'demo' | 'memory' }
