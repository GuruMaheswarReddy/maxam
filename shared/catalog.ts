/** Original Maxam demonstration catalog. Product data and stock photos are illustrative, not launch claims. */
export type Product = {
  id: string; slug: string; name: string; subtitle: string; description: string;
  category: string; subcategory: string; collections: string[];
  price: number; mrp: number; stock: number;
  colors: { name: string; hex: string }[]; images: string[];
  rating: number; reviewCount: number; demo: boolean;
  features: string[]; specs: Record<string, string>; isNew: boolean;
  video?: string;
};
export type Category = {
  name: string; slug: string; subcategories: { name: string; slug: string }[];
  image: string; description?: string; seoTitle?: string; seoDescription?: string;
};
export type ShopByCategoryItem = { name: string; href: string; image: string };
export type ShopByCategorySettings = {
  headingLead: string; headingAccent: string; headingLeadColor: string; headingAccentColor: string;
  titleColor: string; headingSize: number; mobileHeadingSize: number; titleSize: number; mobileTitleSize: number;
  maxWidth: number; columnGap: number; rowGap: number; mobileColumnGap: number; mobileRowGap: number;
  imageRadius: number; sectionPaddingTop: number; sectionPaddingBottom: number; items: ShopByCategoryItem[];
};
export const defaultShopByCategory: ShopByCategorySettings = {
  headingLead: 'Shop By', headingAccent: 'Category', headingLeadColor: '#303030', headingAccentColor: '#C9A24D',
  titleColor: '#303030', headingSize: 42, mobileHeadingSize: 28, titleSize: 18, mobileTitleSize: 14,
  maxWidth: 1280, columnGap: 32, rowGap: 30, mobileColumnGap: 12, mobileRowGap: 20,
  imageRadius: 10, sectionPaddingTop: 44, sectionPaddingBottom: 52,
  items: [
    { name: 'BATHROOM', href: '/collections/bathroom', image: '/images/maxam-category-bathroom-photo.jpg' },
    { name: 'BEAUTY', href: '/collections/beauty', image: '/images/maxam-category-beauty-photo.jpg' },
    { name: 'CARE', href: '/collections/care', image: '/images/maxam-category-care-photo.jpg' },
    { name: 'KITCHEN', href: '/collections/kitchen', image: '/images/maxam-category-kitchen-photo.jpg' },
    { name: 'LIVING', href: '/collections/living', image: '/images/maxam-category-living-photo.jpg' },
    { name: 'TECH', href: '/collections/tech', image: '/images/maxam-category-tech-workspace-photo.jpg' },
    { name: 'TRAVEL', href: '/collections/travel', image: '/images/maxam-category-travel-photo.jpg' },
  ],
};
export const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const defaultLogoUrl = '/images/its-maxam-logo.webp';
/** Generated illustrations of the demo concepts, never verified Maxam photography. */
export const demoProductImages: Record<string, string[]> = Object.fromEntries([
  'electric-toothbrush', 'automatic-soap-dispenser', 'water-flosser',
  'wireless-earbuds', 'bluetooth-speaker', 'charging-accessories',
].map(type => [type, [`/images/products/${type}-demo.webp`]]));

export const isGeneratedProductImage = (src?: string) => Boolean(src && /^\/images\/products\/[a-z0-9-]+-demo(?:-[a-z0-9-]+)?\.webp$/.test(src));
export function productImageAlt(product: Product, src = product.images[0]) {
  return isGeneratedProductImage(src)
    ? `AI-generated illustration of ${product.name}; demonstration concept, not a verified Maxam product photograph`
    : product.demo ? `Licensed demonstration stock photograph for ${product.name}; not a verified Maxam product photo` : product.name;
}

type DemoProductSeed = {
  type: string; subtitle: string; price: number; mrp: number; input: string;
  photo?: string;
  finish: string; features: string[];
};
type DemoCategorySeed = { name: string; slug: string; description: string; items: DemoProductSeed[] };

const demoCategories: DemoCategorySeed[] = [
  {
    name: 'Bathroom', slug: 'bathroom',
    description: 'Thoughtful personal-care essentials for a more considered start and finish to your day.',
    items: [
      { type: 'Electric Toothbrush', subtitle: 'A gentler-feeling start to your routine.', price: 2499, mrp: 3499, input: '5 V USB charging; illustrative', finish: 'Charcoal polymer; illustrative', features: ['Slim, easy-grip handle concept', 'Two illustrative brushing modes', 'Rechargeable travel-friendly base'] },
      { type: 'Automatic Soap Dispenser', subtitle: 'A cleaner touch for everyday handwashing.', price: 1799, mrp: 2499, input: 'Rechargeable USB-C; illustrative', finish: 'Matte charcoal body; illustrative', features: ['Touch-free dispensing concept', 'Refillable top reservoir', 'Compact countertop footprint'] },
      { type: 'Water Flosser', subtitle: 'A fresh-feeling finish to your daily routine.', price: 2799, mrp: 3999, input: 'Rechargeable USB-C; illustrative', finish: 'Charcoal with gold detail; illustrative', features: ['Handheld water-flossing concept', 'Removable water reservoir', 'Multiple illustrative pressure settings'] },
      { type: 'Toothbrush Sanitizer', subtitle: 'A considered home for your toothbrush.', price: 2299, mrp: 3299, input: 'USB-C power; illustrative', finish: 'White and charcoal polymer; illustrative', photo: '/images/products/toothbrush-sanitizer-photo.webp', features: ['Wall or counter-mount concept', 'Enclosed brush storage', 'Compact bathroom-friendly form'] },
      { type: 'Bathroom Accessories', subtitle: 'Small details that bring the counter together.', price: 1299, mrp: 1999, input: 'No electrical input; illustrative', finish: 'Charcoal and brushed-gold accents; illustrative', photo: '/images/bathroom-accessories.jpg', features: ['Coordinated countertop set concept', 'Easy-care smooth surfaces', 'Designed to complement daily essentials'] },
    ],
  },
  {
    name: 'Beauty', slug: 'beauty',
    description: 'Everyday styling tools with a polished, easy-to-use feel.',
    items: [
      { type: 'Hair Dryer', subtitle: 'A smoother start to getting ready.', price: 2999, mrp: 3999, input: '1200 W mains power; demo value, verify', finish: 'Charcoal polymer; illustrative', photo: '/images/maxam-category-beauty-photo.jpg', features: ['Compact dryer silhouette', 'Two illustrative heat settings', 'Concentrator attachment concept'] },
      { type: 'Hair Straightener', subtitle: 'A little more ease in your styling routine.', price: 2499, mrp: 3499, input: '35 W mains power; demo value, verify', finish: 'Charcoal with champagne detail; illustrative', photo: '/images/products/hair-straightener-photo.webp', features: ['Floating plate concept', 'Fast-ready indicator concept', 'Lockable travel-friendly design'] },
      { type: 'Hair Curler', subtitle: 'An effortless finishing touch, at home.', price: 2699, mrp: 3799, input: '40 W mains power; demo value, verify', finish: 'Charcoal ceramic-look finish; illustrative', photo: '/images/hair-curler.jpg', features: ['Barrel styling form concept', 'Cool-tip grip detail', 'Stand for between-use placement'] },
      { type: 'Hair Styling Brush', subtitle: 'Brush through your routine with less fuss.', price: 1999, mrp: 2999, input: '800 W mains power; demo value, verify', finish: 'Charcoal with soft-gold accents; illustrative', photo: '/images/products/hair-styling-brush-photo.webp', features: ['Oval brush head concept', 'Mixed bristle layout illustration', 'Simple one-hand controls'] },
      { type: 'Facial Cleansing Device', subtitle: 'A calmer moment in your skincare routine.', price: 1799, mrp: 2499, input: 'Rechargeable USB-C; illustrative', finish: 'Pearl with charcoal detail; illustrative', photo: '/images/products/facial-cleansing-device-photo.webp', features: ['Palm-sized cleansing form', 'Soft-touch head concept', 'Water-resistant design concept'] },
    ],
  },
  {
    name: 'Care', slug: 'care',
    description: 'Personal grooming and care devices designed around everyday comfort.',
    items: [
      { type: 'Beard Trimmer', subtitle: 'A little more control in your daily routine.', price: 1999, mrp: 2799, input: 'Rechargeable USB-C; illustrative', finish: 'Charcoal with gold detail; illustrative', photo: '/images/products/beard-trimmer-photo.webp', features: ['Adjustable comb attachment concept', 'Easy-clean cutting head illustration', 'Cordless everyday form'] },
      { type: 'Electric Shaver', subtitle: 'A clean, considered start to the day.', price: 2499, mrp: 3499, input: 'Rechargeable USB-C; illustrative', finish: 'Charcoal matte finish; illustrative', photo: '/images/electric-shaver.jpg', features: ['Compact foil-head concept', 'Travel-lock detail illustration', 'Rinse-clean design concept'] },
      { type: 'Body Groomer', subtitle: 'Comfort and confidence, made a little simpler.', price: 2299, mrp: 3299, input: 'Rechargeable USB-C; illustrative', finish: 'Charcoal with soft-touch grip; illustrative', photo: '/images/electric-shaver.jpg', features: ['Ergonomic handheld shape concept', 'Interchangeable guard illustration', 'Wet-and-dry use concept'] },
      { type: 'Electric Massager', subtitle: 'A moment to reset after a full day.', price: 3499, mrp: 4999, input: 'Rechargeable USB-C; illustrative', finish: 'Charcoal silicone-touch finish; illustrative', photo: '/images/electric-massager.jpg', features: ['Handheld massage form concept', 'Multiple illustrative intensity levels', 'Compact storage-friendly design'] },
      { type: 'Foot Care Device', subtitle: 'A little extra care, from the ground up.', price: 1599, mrp: 2299, input: 'Rechargeable USB-C; illustrative', finish: 'Pearl and charcoal; illustrative', photo: '/images/products/foot-care-device-photo.webp', features: ['Ergonomic foot-care handle concept', 'Replaceable head illustration', 'Easy-clean body concept'] },
    ],
  },
  {
    name: 'Kitchen', slug: 'kitchen',
    description: 'Useful countertop appliances for everyday meals, drinks and little rituals.',
    items: [
      { type: 'Air Fryer', subtitle: 'Big flavour, with an easier everyday rhythm.', price: 7999, mrp: 10999, input: '1400 W mains power; demo value, verify', finish: 'Charcoal with brushed-gold detail; illustrative', photo: '/images/air-fryer.jpg', features: ['Countertop basket design concept', 'Illustrative one-touch presets', 'Removable drawer for easy cleaning'] },
      { type: 'Electric Kettle', subtitle: 'A better little pause between things.', price: 1999, mrp: 2799, input: '1500 W mains power; demo value, verify', finish: 'Charcoal and stainless-look steel; illustrative', photo: '/images/electric-kettle.jpg', features: ['Cordless jug form concept', 'Wide opening for filling and cleaning', 'Automatic shut-off concept'] },
      { type: 'Portable Blender', subtitle: 'Fresh blends that fit your day.', price: 2499, mrp: 3499, input: 'Rechargeable USB-C; illustrative', finish: 'Pearl with charcoal details; illustrative', photo: '/images/portable-blender.jpg', features: ['Travel cup and blade-base concept', 'One-touch blending illustration', 'Detachable easy-carry lid'] },
      { type: 'Coffee Maker', subtitle: 'Make room for a slower, better morning.', price: 4499, mrp: 5999, input: '800 W mains power; demo value, verify', finish: 'Charcoal with gold accent; illustrative', photo: '/images/coffee-maker-alternative.jpg', features: ['Compact drip-brew form concept', 'Reusable filter illustration', 'Keep-warm base concept'] },
      { type: 'Electric Chopper', subtitle: 'A little prep, made pleasantly simple.', price: 1799, mrp: 2499, input: '300 W mains power; demo value, verify', finish: 'Charcoal and clear-bowl look; illustrative', photo: '/images/products/electric-chopper-photo.webp', features: ['Compact multi-blade bowl concept', 'One-touch pulse control illustration', 'Removable bowl for serving and cleaning'] },
    ],
  },
  {
    name: 'Living', slug: 'living',
    description: 'Comfort-minded home appliances that feel at home in your everyday spaces.',
    items: [
      { type: 'Air Purifier', subtitle: 'A little more room to breathe.', price: 12999, mrp: 16999, input: '45 W mains power; demo value, verify', finish: 'Ribbed charcoal body with gold accent; illustrative', photo: '/images/products/air-purifier-photo.webp', features: ['Multi-stage filtration concept', 'Quiet night-mode illustration', 'Simple touch-control top'] },
      { type: 'Aroma Diffuser', subtitle: 'A softer atmosphere, one room at a time.', price: 1799, mrp: 2499, input: 'USB-C power; illustrative', finish: 'Pearl ceramic-look body; illustrative', photo: '/images/aroma-diffuser.jpg', features: ['Fine-mist diffuser concept', 'Gentle ambient light illustration', 'Auto-off timer concept'] },
      { type: 'Humidifier', subtitle: 'A little more comfort in the air around you.', price: 2999, mrp: 3999, input: '25 W mains power; demo value, verify', finish: 'Matte charcoal with translucent reservoir; illustrative', photo: '/images/humidifier.jpg', features: ['Top-fill reservoir concept', 'Adjustable mist illustration', 'Quiet operation concept'] },
      { type: 'Table Fan', subtitle: 'A refreshing breeze, right where you need it.', price: 3499, mrp: 4999, input: '35 W mains power; demo value, verify', finish: 'Charcoal grille with gold centre detail; illustrative', photo: '/images/table-fan.jpg', features: ['Oscillating airflow concept', 'Illustrative speed settings', 'Stable, compact tabletop base'] },
      { type: 'Cordless Vacuum Cleaner', subtitle: 'Less effort. More room for living.', price: 12999, mrp: 16999, input: 'Rechargeable battery; illustrative', finish: 'Charcoal with champagne-gold detail; illustrative', photo: '/images/products/cordless-vacuum-cleaner-photo.webp', features: ['Cordless stick-vac form concept', 'Detachable handheld illustration', 'Wall-mounted charging dock concept'] },
    ],
  },
  {
    name: 'Tech', slug: 'tech',
    description: 'Useful everyday electronics for listening, charging and staying connected.',
    items: [
      { type: 'Wireless Earbuds', subtitle: 'Your everyday soundtrack, without the extra fuss.', price: 2999, mrp: 4499, input: 'USB-C charging case; illustrative', finish: 'Matte charcoal; illustrative', features: ['Compact charging-case concept', 'Touch-control illustration', 'Multiple ear-tip sizes concept'] },
      { type: 'Bluetooth Speaker', subtitle: 'Bring a little more sound to the moment.', price: 3499, mrp: 4999, input: 'USB-C rechargeable; illustrative', finish: 'Charcoal woven-look grille; illustrative', features: ['Portable speaker form concept', 'Wireless pairing illustration', 'Carry loop detail concept'] },
      { type: 'Wireless Charger', subtitle: 'A more considered place to power up.', price: 1999, mrp: 2799, input: '15 W wireless output; demo value, verify', finish: 'Charcoal with gold charging ring; illustrative', photo: '/images/wireless-charger.jpg', features: ['Low-profile charging pad concept', 'Non-slip top illustration', 'USB-C input concept'] },
      { type: 'Power Bank', subtitle: 'A little extra power, wherever the day goes.', price: 2499, mrp: 3499, input: '10,000 mAh; demo value, verify', finish: 'Charcoal aluminium-look body; illustrative', photo: '/images/power-bank.jpg', features: ['Pocketable battery form concept', 'USB-C in/out illustration', 'Charge-status indicator concept'] },
      { type: 'Charging Accessories', subtitle: 'The small essentials that keep everything going.', price: 999, mrp: 1499, input: 'USB-C cable and adapter set; illustrative', finish: 'Charcoal cable with gold detail; illustrative', features: ['Everyday cable and adapter concept', 'Tangle-conscious cable illustration', 'Compact travel storage idea'] },
    ],
  },
  {
    name: 'Travel', slug: 'travel',
    description: 'Compact, thoughtful essentials for the little things that make a trip easier.',
    items: [
      { type: 'Travel Adapter', subtitle: 'One less thing to think about on the way.', price: 1999, mrp: 2799, input: 'Universal AC plug; illustrative', finish: 'Charcoal fire-retardant-look body; illustrative', photo: '/images/travel-adapter.jpg', features: ['Multi-region plug concept', 'USB charging ports illustration', 'Compact protective slider design'] },
      { type: 'Portable Steamer', subtitle: 'A fresh finish, even when you are away.', price: 2999, mrp: 3999, input: '1000 W mains power; demo value, verify', finish: 'Charcoal with champagne detail; illustrative', photo: '/images/portable-steamer.jpg', features: ['Foldable handheld steamer concept', 'Removable water tank illustration', 'Travel storage pouch concept'] },
      { type: 'Travel Hair Dryer', subtitle: 'Good hair days can come along, too.', price: 2499, mrp: 3499, input: '1000 W mains power; demo value, verify', finish: 'Charcoal with pearl accents; illustrative', photo: '/images/products/travel-hair-dryer-photo.webp', features: ['Foldable handle concept', 'Dual-voltage placeholder; verify', 'Concentrator attachment illustration'] },
      { type: 'Portable Fan', subtitle: 'A little breeze for the in-between moments.', price: 1499, mrp: 2199, input: 'Rechargeable USB-C; illustrative', finish: 'Pearl and charcoal; illustrative', photo: '/images/products/portable-fan-photo.webp', features: ['Foldable handheld fan concept', 'Illustrative speed settings', 'Compact carry-friendly form'] },
      { type: 'Digital Luggage Scale', subtitle: 'A little more confidence before you go.', price: 999, mrp: 1499, input: 'Replaceable battery; illustrative', finish: 'Charcoal with gold detail; illustrative', photo: '/images/products/digital-luggage-scale-photo.webp', features: ['Handheld luggage scale concept', 'Backlit display illustration', 'Compact hook-and-strap design'] },
    ],
  },
];

export const categories: Category[] = demoCategories.map(category => ({
  name: category.name,
  slug: category.slug,
  description: category.description,
  image: category.slug === 'tech' ? '/images/maxam-category-tech-workspace-photo.jpg' : `/images/maxam-category-${category.slug}-photo.jpg`,
  subcategories: category.items.map(item => ({ name: item.type, slug: slugify(item.type) })),
}));

export const lifestyles = ['Everyday Living', 'At Home', 'On The Go', 'New In', 'Gifting'].map(name => ({ name, slug: slugify(name) }));

export const seedProducts: Product[] = demoCategories.flatMap((category, categoryIndex) =>
  category.items.map((item, index) => {
    const name = `Maxam ${item.type}`;
    const slug = slugify(name);
    const isNew = index === 4 || (categoryIndex === 0 && index === 0);
    const collections = [
      category.slug,
      slugify(item.type),
      category.slug === 'travel' ? 'on-the-go' : 'everyday-living',
      ...(isNew ? ['new-in'] : []),
      ...([0, 3].includes(index) ? ['gifting'] : []),
    ];
    return {
      id: `maxam-${slug}`,
      slug,
      name,
      subtitle: item.subtitle,
      description: `${item.subtitle} The Maxam ${item.type.toLowerCase()} is an original product concept for the Maxam demonstration store, created to show how a finished product page may read. Product imagery, materials, performance, specifications, inventory, prices and warranty details are illustrative only and must be replaced with verified Maxam catalogue information before publication.`,
      category: category.slug,
      subcategory: slugify(item.type),
      collections,
      price: item.price,
      mrp: item.mrp,
      stock: 18 + categoryIndex * 3 + index,
      colors: [
        { name: 'Charcoal', hex: '#303030' },
        { name: 'Pearl', hex: '#E6E3DB' },
        ...(index % 2 === 0 ? [{ name: 'Champagne', hex: '#C9A24D' }] : []),
      ],
      images: item.photo ? [item.photo] : [...(demoProductImages[slugify(item.type)] || [])],
      rating: 0,
      reviewCount: 0,
      demo: true,
      features: item.features,
      specs: {
        'Brand / model': `${name} — demonstration concept`,
        'Product type': item.type,
        'Power / input': `${item.input} (unverified demonstration value)`,
        'Finish': `${item.finish} (illustrative concept)`,
        'Dimensions': 'Demonstration placeholder — confirm against the final product',
        'Warranty': 'Demonstration placeholder — confirm before publication',
        'Image status': item.photo
          ? 'Licensed stock photograph for demonstration only; not a verified Maxam product photo'
          : 'AI-generated product illustration for demonstration only; not a verified Maxam product photograph',
      },
      isNew,
    };
  }),
);
