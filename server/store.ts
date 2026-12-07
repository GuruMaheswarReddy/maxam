import mongoose from 'mongoose';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { seedProducts, categories, defaultShopByCategory, defaultLogoUrl } from '../shared/catalog.js';
import type { State, Store } from './types.js';

export function initialState(): State {
  return {
    products: structuredClone(seedProducts), categories: structuredClone(categories), users: [], sessions: [], orders: [], reviews: [], resets: [], subscribers: [], inquiries: [],
    coupons: [{ id: 'welcome10', code: 'WELCOME10', type: 'percent', value: 10, minOrder: 1500, maxDiscount: 1500, active: true, used: 0 }],
    settings: {
      brandName: "it's maxam", logoUrl: defaultLogoUrl, primaryColor: '#303030', secondaryColor: '#C9A24D', fontFamily: 'Inter',
      announcement: 'Thoughtfully designed essentials for bathroom, beauty, care, kitchen, living, tech and travel.',
      heroTitle: 'Thoughtful essentials.\nFor every day.', heroSubtitle: 'Meet the Maxam home edit.\nEveryday comfort, considered.', heroImage: '/images/maxam-category-living-photo.jpg', heroMobileImage: '/images/maxam-category-living-photo.jpg', heroCta: 'Explore Living', heroLink: '/collections/living',
      banners: [{
        id: 'kitchen-everyday-edit', eyebrow: 'THE EVERYDAY KITCHEN EDIT', title: 'Little rituals.\nMade more thoughtful.',
        subtitle: 'Considered countertop essentials for the moments that make a day.', desktopImage: '/images/maxam-category-kitchen-photo.jpg',
        mobileImage: '/images/maxam-category-kitchen-photo.jpg', href: '/collections/kitchen', cta: 'Explore Kitchen',
        detail: 'KITCHEN', detailSub: 'EVERYDAY APPLIANCES', imageAlt: 'Licensed stock photograph of countertop appliances in a modern kitchen; demonstration image only',
      }],
      homepageSections: ['hero', 'categories', 'story', 'products', 'lifestyle', 'featured', 'testimonials', 'benefits', 'newsletter'].map(id => ({ id, title: id, enabled: true })),
      navigation: [{ label: 'New In', href: '/collections/new-in' }, { label: 'Shop', href: '/collections/all' }, { label: 'Lifestyle', href: '/collections/everyday-living' }, { label: 'Gifting', href: '/collections/gifting' }, { label: 'Support', href: '/support' }, { label: 'Find a Store', href: '/stores' }, { label: 'Our Story', href: '/our-story' }],
      footerText: 'Thoughtful essentials. Everyday joy.\nA little more you. A little more maxam.',
      footerLinks: [...categories.map(category => ({ label: category.name, href: `/collections/${category.slug}` })), { label: 'Shipping & returns', href: '/policies/shipping' }, { label: 'Privacy policy', href: '/policies/privacy' }, { label: 'Terms of service', href: '/policies/terms' }],
      siteContent: {
        heroEyebrow: 'THOUGHTFULLY MADE FOR EVERYDAY LIVING',
        heroImageAlt: 'Licensed stock photograph of a family vacuuming a contemporary living room; demonstration image only',
        storyEyebrow: 'MADE FOR THE WAY YOU LIVE',
        storyHeading: 'Thoughtful design.\nMade for everyday.',
        storyParagraphOne: 'The things you live with should make life a little better. Easier mornings, more comfortable spaces and more time for what matters.',
        storyParagraphTwo: 'Meet the Maxam concept collection: useful ideas for bathroom, beauty, care, kitchen, living, tech and travel.',
        productsEyebrow: 'THE MAXAM EVERYDAY EDIT',
        productsHeading: 'Thoughtful upgrades for every day.',
        lifestyleEyebrow: 'A LITTLE MORE COMFORT, AT HOME',
        lifestyleHeading: 'Your space.\nYour pace.\nYour Maxam.',
        lifestyleCta: 'Explore Living',
        lifestyleImage: '/images/maxam-category-living-photo.jpg',
        lifestyleLink: '/collections/living',
        lifestyleAlt: 'Licensed stock photograph of a family vacuuming a contemporary living room; demonstration image only',
        featuredEyebrow: 'A CLOSER LOOK AT EVERYDAY LIVING',
        featuredHeading: 'A little more room to breathe.',
        featuredDescription: 'Meet the Maxam air purifier concept: considered design and everyday comfort, imagined for the home. Product imagery and specifications are demonstration data.',
        giftingEyebrow: 'THOUGHTFUL IDEAS FOR EVERYDAY',
        giftingHeading: 'For their home.\nFrom your heart.',
        giftingDescription: 'Discover useful little upgrades for new beginnings, thank-yous and just-because moments. All products shown are Maxam demonstration concepts.',
        giftingCta: 'Explore thoughtful gifts',
        testimonialsEyebrow: 'A NOTE ABOUT THIS PREVIEW',
        testimonialsHeading: 'Concepts made for real life.',
        testimonialOneQuote: 'These sample product concepts show how considered design could fit into an everyday routine.',
        testimonialOneName: 'Maxam preview',
        testimonialOnePlace: 'Demonstration content',
        testimonialOneProduct: 'Bathroom',
        testimonialTwoQuote: 'The catalogue, features, prices and imagery on this preview are illustrative—not verified product information.',
        testimonialTwoName: 'Concept catalogue',
        testimonialTwoPlace: 'Demonstration content',
        testimonialTwoProduct: 'Kitchen',
        testimonialThreeQuote: 'Share the confirmed Maxam catalogue to replace every concept image, specification and price before launch.',
        testimonialThreeName: 'Launch note',
        testimonialThreePlace: 'Demonstration content',
        testimonialThreeProduct: 'Travel',
        serviceShipping: 'Free shipping on orders ₹2,999+',
        serviceSupport: 'Helpful support for your everyday',
        serviceDesign: 'Thoughtfully designed essentials',
        footerExploreTitle: 'Shop by category',
        footerHelpTitle: 'Here to help',
        footerAboutTitle: 'Get to know us',
        benefitsDeliveryTitle: 'Delivered with care',
        benefitsDeliveryText: 'Free shipping on orders ₹2,999+',
        benefitsWarrantyTitle: 'Peace of mind, included',
        benefitsWarrantyText: 'Product-specific warranty details to be confirmed',
        benefitsSupportTitle: 'A human on your side',
        benefitsSupportText: 'Friendly help, when you need it',
        benefitsDesignTitle: 'Thoughtful by design',
        benefitsDesignText: 'Made to make everyday better',
      },
      seoTitle: "it's maxam | Thoughtful lifestyle and everyday appliances", seoDescription: 'Explore Maxam demonstration concepts across bathroom, beauty, care, kitchen, living, tech and travel. Product details, images and prices are sample data.', supportEmail: '', shippingFee: 99, freeShippingAbove: 2999,
      shopByCategory: structuredClone(defaultShopByCategory),
    },
  };
}

/** Backfill empty images and replace known missing demo defaults; preserve merchant edits. */
export function backfillDemoImages(state: State): boolean {
  let changed = false;
  for (const product of state.products) {
    const seed = seedProducts.find(candidate => candidate.id === product.id);
    if (!product.demo || !seed || product.subcategory !== seed.subcategory || product.category !== seed.category) continue;
    const obsoleteDefaultImage = `/images/products/${seed.subcategory}-demo.webp`;
    const hasMissingDefault = product.images?.length === 1
      && product.images[0] === obsoleteDefaultImage
      && !seed.images.includes(obsoleteDefaultImage);
    if (product.images?.some(image => image.trim()) && !hasMissingDefault) continue;
    product.images = [...seed.images];
    product.specs = { ...product.specs, 'Image status': seed.specs['Image status'] };
    changed = true;
  }
  if (!state.settings.logoUrl?.trim()) {
    state.settings.logoUrl = defaultLogoUrl;
    changed = true;
  }
  return changed;
}

export async function createStore(options: { mongoUri?: string; file?: string; memory?: boolean } = {}): Promise<Store> {
  let state = initialState();
  let queue: Promise<unknown> = Promise.resolve();
  const file = resolve(options.file || process.env.DATA_FILE || '.local/store.json');
  let connection: mongoose.Connection | undefined;
  let model: mongoose.Model<any, any, any, any> | undefined;
  if (options.mongoUri) {
    connection = await mongoose.createConnection(options.mongoUri, { serverSelectionTimeoutMS: 10000 }).asPromise();
    model = connection.model('StoreState', new mongoose.Schema({ key: { type: String, unique: true }, revision: Number, payload: mongoose.Schema.Types.Mixed }, { minimize: false }));
    await model.init();
    await model.updateOne({ key: 'main' }, { $setOnInsert: { key: 'main', revision: 0, payload: state } }, { upsert: true });
  } else if (!options.memory) {
    try { state = { ...state, ...JSON.parse(await readFile(file, 'utf8')) }; } catch (error: any) { if (error.code !== 'ENOENT') throw error; }
  }
  async function persist(next: State) {
    if (!options.memory) {
      await mkdir(dirname(file), { recursive: true });
      const temporary = `${file}.${process.pid}.tmp`;
      await writeFile(temporary, JSON.stringify(next, null, 2), { mode: 0o600 });
      await rename(temporary, file);
    }
    state = next;
  }
  const store: Store = {
    mode: model ? 'mongo' : options.memory ? 'memory' : 'demo',
    async read() {
      await queue;
      if (model) { const record = await model.findOne({ key: 'main' }).lean() as any; return structuredClone(record.payload); }
      return structuredClone(state);
    },
    transaction<T>(fn: (state: State) => T | Promise<T>): Promise<T> {
      const operation = queue.then(async () => {
        if (model) {
          for (let attempt = 0; attempt < 12; attempt++) {
            const current = await model.findOne({ key: 'main' }).lean() as any;
            const next: State = structuredClone(current.payload);
            const result = await fn(next);
            const update = await model.updateOne({ key: 'main', revision: current.revision }, { $set: { payload: next }, $inc: { revision: 1 } });
            if (update.modifiedCount === 1) return result;
          }
          throw new Error('The store is busy. Please retry this request.');
        }
        const next = structuredClone(state);
        const result = await fn(next);
        await persist(next);
        return result;
      });
      queue = operation.catch(() => undefined);
      return operation;
    },
    async close() { await queue; await connection?.close(); },
  };
  // The transaction rechecks the latest record, including MongoDB revision retries.
  if (backfillDemoImages(await store.read())) await store.transaction(backfillDemoImages);
  return store;
}

