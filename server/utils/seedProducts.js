import { Product, ProductVariant } from '../models/index.js';

const INITIAL_CATALOG = [
  {
    name: 'Classic Cotton Crewneck',
    slug: 'classic-cotton-crewneck',
    description: 'Breathable 100% combed cotton crewneck built for everyday comfort.',
    category: 'Apparel',
    brand: 'CartNova Basics',
    basePrice: 1299,
    images: ['/assets/crewneck.svg'],
    isFeatured: true,
    variants: [
      { sku: 'CN-CRW-NVY-S', colour: 'Navy', colourHex: '#0f172a', size: 'S', stock: 12 },
      { sku: 'CN-CRW-NVY-M', colour: 'Navy', colourHex: '#0f172a', size: 'M', stock: 18 },
      { sku: 'CN-CRW-IND-L', colour: 'Indigo', colourHex: '#4f46e5', size: 'L', stock: 9 },
      { sku: 'CN-CRW-SLT-XL', colour: 'Slate', colourHex: '#e2e8f0', size: 'XL', stock: 6 },
    ],
  },
  {
    name: 'Urban Runner Sneakers',
    slug: 'urban-runner-sneakers',
    description: 'Lightweight cushioned sole with breathable mesh upper.',
    category: 'Footwear',
    brand: 'CartNova Active',
    basePrice: 3499,
    images: ['/assets/sneakers.svg'],
    isFeatured: true,
    variants: [
      { sku: 'CN-SNK-CHR-7', colour: 'Charcoal', colourHex: '#1e293b', size: '7', stock: 8 },
      { sku: 'CN-SNK-CHR-8', colour: 'Charcoal', colourHex: '#1e293b', size: '8', stock: 14 },
      { sku: 'CN-SNK-EMR-9', colour: 'Emerald', colourHex: '#059669', size: '9', stock: 5 },
      { sku: 'CN-SNK-WHT-10', colour: 'White', colourHex: '#f8fafc', size: '10', stock: 4 },
    ],
  },
  {
    name: 'Wireless Studio Headphones',
    slug: 'wireless-studio-headphones',
    description: 'Rich studio sound with active noise isolation and 30-hour battery.',
    category: 'Electronics',
    brand: 'CartNova Audio',
    basePrice: 4999,
    images: ['/assets/headphones.svg'],
    isFeatured: true,
    variants: [
      { sku: 'CN-HDP-BLK-OS', colour: 'Obsidian', colourHex: '#18181b', size: 'One Size', stock: 15 },
      { sku: 'CN-HDP-IND-OS', colour: 'Indigo', colourHex: '#6366f1', size: 'One Size', stock: 7 },
    ],
  },
  {
    name: 'Minimalist Leather Backpack',
    slug: 'minimalist-leather-backpack',
    description: 'Structured daily carry with padded 15-inch laptop sleeve.',
    category: 'Accessories',
    brand: 'CartNova Carry',
    basePrice: 2799,
    images: ['/assets/backpack.svg'],
    isFeatured: true,
    variants: [
      { sku: 'CN-BPK-ESP-20L', colour: 'Espresso', colourHex: '#451a03', size: '20L', stock: 10 },
      { sku: 'CN-BPK-CHR-20L', colour: 'Charcoal', colourHex: '#1e293b', size: '20L', stock: 6 },
    ],
  },
];

export const seedInitialProductsIfEmpty = async () => {
  const existingCount = await Product.countDocuments();
  if (existingCount > 0) return;

  for (const item of INITIAL_CATALOG) {
    const { variants, ...productData } = item;
    const product = await Product.create(productData);
    await ProductVariant.insertMany(
      variants.map((v) => ({ ...v, product: product._id }))
    );
  }
};
