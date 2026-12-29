import { Product, ProductVariant } from '../models/index.js';
import { seedInitialProductsIfEmpty } from '../utils/seedProducts.js';

/**
 * GET /api/products
 * Lists active products along with their active colour/size variants and stock summary.
 */
export const listProducts = async (req, res, next) => {
  try {
    await seedInitialProductsIfEmpty();

    const { category, q } = req.query;
    const filter = { isActive: true };

    if (category && category.trim()) {
      filter.category = category.trim();
    }
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { category: regex }, { brand: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: 1 }).lean();
    const productIds = products.map((p) => p._id);

    const variants = await ProductVariant.find({
      product: { $in: productIds },
      isActive: true,
    }).lean();

    const variantsByProduct = new Map();
    for (const v of variants) {
      const key = v.product.toString();
      if (!variantsByProduct.has(key)) variantsByProduct.set(key, []);
      variantsByProduct.get(key).push(v);
    }

    const formatted = products.map((p) => {
      const prodVariants = variantsByProduct.get(p._id.toString()) || [];
      const totalStock = prodVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
      const currentPrice =
        p.discountPrice != null ? p.discountPrice : p.basePrice;

      return {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        category: p.category,
        brand: p.brand,
        basePrice: p.basePrice,
        discountPrice: p.discountPrice ?? null,
        currentPrice,
        images: p.images,
        totalStock,
        variants: prodVariants.map((v) => ({
          _id: v._id,
          sku: v.sku,
          colour: v.colour,
          colourHex: v.colourHex,
          size: v.size,
          stock: v.stock,
          price: v.price ?? currentPrice,
        })),
      };
    });

    res.status(200).json({ products: formatted });
  } catch (error) {
    next(error);
  }
};
