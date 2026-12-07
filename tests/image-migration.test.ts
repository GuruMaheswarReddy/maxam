import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { backfillDemoImages, createStore, initialState } from '../server/store.js';
import { defaultLogoUrl, demoProductImages, isGeneratedProductImage, seedProducts } from '../shared/catalog.js';

test('all demo product images and responsive variants exist in public images', () => {
  for (const product of seedProducts) {
    assert.ok(product.images.length > 0, `${product.name} has no image`);
    for (const image of product.images) {
      assert.ok(image.startsWith('/images/'), `${product.name} image is not local: ${image}`);
      const localPath = join(process.cwd(), 'public', image.slice(1).replaceAll('/', sep));
      assert.ok(existsSync(localPath), `${product.name} image is missing: ${image}`);

      if (image.startsWith('/images/products/') && image.endsWith('.webp')) {
        const smallImage = image.replace(/\.webp$/, '-480.webp');
        const smallPath = join(process.cwd(), 'public', smallImage.slice(1).replaceAll('/', sep));
        assert.ok(existsSync(smallPath), `${product.name} responsive image is missing: ${smallImage}`);
      }
    }
  }
});

test('image migration fills only known empty demo products and preserves merchant content', () => {
  const state = initialState();
  const product = state.products[0];
  product.images = [''];
  product.price = 789;
  product.description = 'Merchant edited description';
  product.stock = 2;
  product.specs.Custom = 'Keep this';
  state.settings.logoUrl = '/uploads/custom-logo.png';
  state.settings.announcement = 'Merchant announcement';
  const original = structuredClone(state);
  assert.equal(backfillDemoImages(state), true);
  const expected = structuredClone(original);
  expected.products[0].images = [...seedProducts[0].images];
  expected.products[0].specs['Image status'] = seedProducts[0].specs['Image status'];
  assert.deepEqual(state, expected);
  assert.equal(backfillDemoImages(state), false);
});

test('image migration preserves existing photos, non-demo records, and unrelated products', () => {
  const state = initialState();
  state.products[0].images = ['/uploads/approved-photo.jpg'];
  state.products[1].demo = false;
  state.products[1].images = [];
  state.products[2].id = 'merchant-product';
  state.products[2].images = [];
  state.products[3].subcategory = 'merchant-product-type';
  state.products[3].images = [];
  const original = structuredClone(state);
  assert.equal(backfillDemoImages(state), false);
  assert.deepEqual(state, original);
});

test('persisted legacy store repairs missing demo image paths and logo without resetting store data', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'maxam-image-migration-'));
  const file = join(directory, 'store.json');
  const legacy = initialState();
  const generated = legacy.products.filter(product => demoProductImages[product.subcategory]);
  assert.equal(generated.length, 6);
  for (const product of generated) {
    product.images = [];
    product.specs['Image status'] = 'No suitable licensed product photograph currently available';
  }
  const staleDefaults = legacy.products.filter(product =>
    /^\/images\/products\/.*-photo\.webp$/.test(product.images[0]) || product.subcategory === 'body-groomer');
  assert.equal(staleDefaults.length, 13);
  for (const product of staleDefaults) {
    product.images = [`/images/products/${product.subcategory}-demo.webp`];
    product.specs['Image status'] = 'AI-generated product illustration for demonstration only; not a verified Maxam product photograph';
  }
  legacy.settings.logoUrl = '';
  legacy.settings.primaryColor = '#123456';
  legacy.subscribers.push({ email: 'preserve@example.test', createdAt: '2026-01-01' });
  await writeFile(file, JSON.stringify(legacy));
  try {
    const store = await createStore({ file });
    const state = await store.read();
    assert.equal(state.settings.logoUrl, defaultLogoUrl);
    assert.equal(state.settings.primaryColor, '#123456');
    assert.deepEqual(state.subscribers, legacy.subscribers);
    assert.equal(state.products.filter(product => isGeneratedProductImage(product.images[0])).length, 6);
    for (const product of state.products) {
      const old = legacy.products.find(item => item.id === product.id)!;
      const seed = seedProducts.find(item => item.id === product.id)!;
      assert.deepEqual(product.images, seed.images);
      assert.equal(product.specs['Image status'], seed.specs['Image status']);
      assert.deepEqual({ ...product, images: old.images, specs: old.specs }, old);
    }
    await store.close();
    assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), state);
    const reopened = await createStore({ file });
    assert.deepEqual(await reopened.read(), state);
    await reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
