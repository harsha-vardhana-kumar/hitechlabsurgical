import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { company } from '@hitech/config';
import { publicIdentity } from '@hitech/config/public-identity';
import { categories } from '../apps/website/src/data/categories';
import { industries } from '../apps/website/src/data/industries';
import { products } from '../apps/website/src/data/products';
import { getProductImage } from '../apps/website/src/lib/product-image';
import { formatQuote, emptyQuote } from '../apps/website/src/lib/quote';
import { getAdjacentProducts, getBrowsingOrder, getFeaturedProducts, getProduct, getProducts, getPublicProducts, getRelatedProducts } from '../apps/website/src/services/catalog';

const sourceFiles = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
});

test('records prepared for the browser never carry internal review fields', () => {
  const serialised = JSON.stringify(getPublicProducts());
  assert.equal(getPublicProducts().length, 55);
  assert.doesNotMatch(serialised, /needsReview|reviewNotes/);
  const notes = products.flatMap(product => product.reviewNotes ? [product.reviewNotes] : []);
  assert.ok(notes.length > 0);
  for (const note of notes) assert.ok(!serialised.includes(note));
});
test('client components do not import the source catalogue', () => {
  for (const file of sourceFiles('apps/website/src')) {
    const source = readFileSync(file, 'utf8');
    if (/^['"]use client['"]/.test(source)) assert.doesNotMatch(source, /services\/catalog|data\/products/, file);
  }
});
test('the approved trade name is the only company name on the website', () => {
  assert.equal(company.name, publicIdentity.tradeName);
  assert.match(formatQuote({ ...emptyQuote, product: 'Pipettes' }), new RegExp(`^${company.name} — ENQUIRY DRAFT`));
  for (const file of sourceFiles('apps/website/src')) assert.doesNotMatch(readFileSync(file, 'utf8'), /lab (&|&amp;|and) surgical solutions/i, file);
});
test('all ten categories and their product counts are unchanged', () => {
  const counts = Object.fromEntries(categories.map(category => [category.id, getProducts().filter(product => product.category === category.id).length]));
  assert.deepEqual(counts, { 'laboratory-equipment': 3, 'sample-collection': 5, 'lab-consumables': 1, 'laboratory-accessories': 2, 'surgical-medical': 1, 'urinalysis': 1, 'clinical-chemistry': 15, 'diagnostic-reagents': 14, 'hematology': 5, 'rapid-test-kits': 8 });
  assert.equal(getBrowsingOrder().length, 55);
  assert.equal(new Set(getBrowsingOrder().map(product => product.id)).size, 55);
});
test('every featured product is offered on the home page', () => {
  assert.deepEqual(getFeaturedProducts().map(product => product.slug), ['test-tubes', 'pipettes', 'urine-containers', 'glucose', 'erba-h360-diluent']);
});
test('every product has related items and a neighbour to browse to', () => {
  for (const product of getProducts()) {
    const related = getRelatedProducts(product);
    assert.equal(related.length, 3, product.slug);
    assert.ok(!related.some(item => item.id === product.id));
    const { previous, next } = getAdjacentProducts(product);
    assert.ok(previous || next, product.slug);
    if (next) assert.equal(getAdjacentProducts(next).previous?.id, product.id);
  }
});
test('products without a representative image use the neutral brand panel', () => {
  for (const slug of ['hemometer', 'pipettes', 'fixed-pipettes', 'test-tube-holders', 'forceps', 'urine-strips']) assert.equal(getProductImage(getProduct(slug)!).kind, 'placeholder', slug);
  for (const product of getProducts().filter(item => item.category === 'rapid-test-kits')) assert.equal(getProductImage(product).kind, 'placeholder', product.slug);
  assert.equal(getProductImage(getProduct('test-tubes')!).kind, 'illustration');
});
test('each industry leads to a category that exists', () => {
  assert.equal(industries.length, 6);
  for (const industry of industries) assert.ok(categories.some(category => category.id === industry.category));
});
test('each app serves brand files identical to the shared originals', () => {
  const shared = new Map(readdirSync('packages/brand/assets').map(name => [name, readFileSync(join('packages/brand/assets', name))]));
  let compared = 0;
  for (const app of ['website', 'admin', 'billing']) {
    const directory = `apps/${app}/public/brand`;
    for (const name of readdirSync(directory)) {
      const original = shared.get(name);
      if (!original) continue;
      // Compare text assets without checkout line endings.
      const normal = (bytes: Buffer) => name.endsWith('.svg') ? bytes.toString('utf8').replace(/\r\n/g, '\n').trim() : bytes.toString('base64');
      const actual = normal(readFileSync(join(directory, name)));
      // Billing uses the client-approved trade name and descriptor artwork.
      if (app === "billing" && /^hitech-logo(?:-compact|-white)?\.svg$/.test(name)) {
        assert.match(actual, /aria-label="Hitech Life Science &amp; Surgicals"/);
        assert.doesNotMatch(actual, /Hitech Lab &amp; Surgical Solutions/);
      } else assert.equal(actual, normal(original), `${app}/${name}`);
      compared += 1;
    }
  }
  assert.ok(compared >= 9);
});
