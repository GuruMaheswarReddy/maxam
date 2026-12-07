import { z } from 'zod';

export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(10, 'Use at least 10 characters for your password.').max(128);
const pathOrUrl = z.string().max(2000).refine(value => value === '' || value.startsWith('/') && !value.startsWith('//') || /^https:\/\//.test(value), 'Use an HTTPS URL or a local asset path.');
export const addressSchema = z.object({ id: z.string().optional(), name: z.string().trim().min(2).max(100), email, phone: z.string().regex(/^(?:\+91[- ]?)?[6-9]\d{9}$/, 'Enter a valid Indian mobile number.'), line1: z.string().trim().min(5).max(200), line2: z.string().trim().max(200).optional().default(''), city: z.string().trim().min(2).max(100), state: z.string().trim().min(2).max(100), pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid six-digit PIN code.') });
export const itemSchema = z.object({ productId: z.string().max(100), color: z.string().min(1).max(100), quantity: z.number().int().min(1).max(10) });
export const checkoutSchema = z.object({ items: z.array(itemSchema).min(1).max(50), address: addressSchema, coupon: z.string().trim().max(40).optional(), paymentMethod: z.enum(['demo', 'razorpay']), idempotencyKey: z.string().min(12).max(120) });
export const productSchema = z.object({ id: z.string().min(1).max(100), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200), name: z.string().min(1).max(150), subtitle: z.string().max(300), description: z.string().max(10000), category: z.string().max(100), subcategory: z.string().max(100), collections: z.array(z.string().max(100)).max(30), price: z.number().int().min(0).max(10000000), mrp: z.number().int().min(0).max(10000000), stock: z.number().int().min(0).max(1000000), colors: z.array(z.object({ name: z.string().min(1).max(60), hex: z.string().regex(/^#[0-9a-f]{6}$/i) })).min(1).max(30), images: z.array(pathOrUrl).max(20), video: pathOrUrl.optional(), rating: z.number().min(0).max(5), reviewCount: z.number().int().min(0), demo: z.boolean(), features: z.array(z.string().max(500)).max(30), specs: z.record(z.string().max(100), z.string().max(500)), isNew: z.boolean() }).refine(p => p.mrp >= p.price, { message: 'MRP must be at least the selling price.' });
export const categorySchema = z.object({ name: z.string().trim().min(1).max(100), slug: z.string().regex(/^[a-z0-9-]+$/), subcategories: z.array(z.object({ name: z.string().max(100), slug: z.string().regex(/^[a-z0-9-]+$/) })), image: pathOrUrl, description: z.string().max(2000).optional(), seoTitle: z.string().max(160).optional(), seoDescription: z.string().max(500).optional() });
export const couponSchema = z.object({ id: z.string().optional(), code: z.string().trim().min(3).max(40).transform(s => s.toUpperCase()), type: z.enum(['percent', 'fixed']), value: z.number().positive().max(100000), minOrder: z.number().min(0).default(0), maxDiscount: z.number().positive().optional(), active: z.boolean(), expiresAt: z.string().datetime().optional(), usageLimit: z.number().int().positive().optional() }).refine(c => c.type !== 'percent' || c.value <= 100, { message: 'Percent discounts cannot exceed 100.' });
const shopByCategorySchema = z.object({
  headingLead: z.string().min(1).max(80), headingAccent: z.string().min(1).max(80),
  headingLeadColor: z.string().regex(/^#[0-9a-f]{6}$/i), headingAccentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  titleColor: z.string().regex(/^#[0-9a-f]{6}$/i), headingSize: z.number().int().min(20).max(80),
  mobileHeadingSize: z.number().int().min(16).max(48), titleSize: z.number().int().min(10).max(36),
  mobileTitleSize: z.number().int().min(8).max(24), maxWidth: z.number().int().min(600).max(1920),
  columnGap: z.number().int().min(0).max(100), rowGap: z.number().int().min(0).max(100),
  mobileColumnGap: z.number().int().min(0).max(64), mobileRowGap: z.number().int().min(0).max(80),
  imageRadius: z.number().int().min(0).max(64), sectionPaddingTop: z.number().int().min(0).max(160),
  sectionPaddingBottom: z.number().int().min(0).max(160),
  items: z.array(z.object({
    name: z.string().trim().min(1).max(40),
    href: z.string().regex(/^\/collections\/[a-z0-9-]+$/),
    image: pathOrUrl,
  })).min(1).max(20),
});
export const settingsSchema = z.object({ brandName: z.string().min(1).max(100), logoUrl: pathOrUrl, primaryColor: z.string().regex(/^#[0-9a-f]{6}$/i), secondaryColor: z.string().regex(/^#[0-9a-f]{6}$/i), fontFamily: z.enum(['Inter', 'Arial', 'Georgia', 'system-ui']), announcement: z.string().max(500), heroTitle: z.string().max(300), heroSubtitle: z.string().max(500), heroImage: pathOrUrl, heroMobileImage: pathOrUrl, heroCta: z.string().max(100), heroLink: pathOrUrl, banners: z.array(z.object({ id: z.string(), title: z.string().max(300), subtitle: z.string().max(500), desktopImage: pathOrUrl, mobileImage: pathOrUrl, href: pathOrUrl, eyebrow: z.string().max(120).optional(), cta: z.string().max(100).optional(), detail: z.string().max(100).optional(), detailSub: z.string().max(100).optional(), imageAlt: z.string().max(300).optional() })), homepageSections: z.array(z.object({ id: z.string().max(50), title: z.string().max(200), enabled: z.boolean() })), navigation: z.array(z.object({ label: z.string().max(100), href: pathOrUrl })), footerText: z.string().max(2000), footerLinks: z.array(z.object({ label: z.string().max(100), href: pathOrUrl })), seoTitle: z.string().max(160), seoDescription: z.string().max(500), supportEmail: z.union([email, z.literal('')]), shippingFee: z.number().int().min(0).max(10000), freeShippingAbove: z.number().int().min(0).max(10000000), siteContent: z.record(z.string().max(100), z.string().max(2000)) }).partial().extend({ shopByCategory: shopByCategorySchema.optional() });

