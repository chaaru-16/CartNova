import mongoose from 'mongoose';
import { Cart, Product, ProductVariant, Wishlist } from '../models/index.js';

const buildWishlistResponse = async (userId) => {
  const wishlist = await Wishlist.findOne({ user: userId }).lean();
  if (!wishlist || wishlist.items.length === 0) {
    return [];
  }

  const productIds = wishlist.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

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

  const selectedVariantIds = wishlist.items
    .map((i) => i.variant)
    .filter(Boolean);
  const selectedVariants = selectedVariantIds.length
    ? await ProductVariant.find({ _id: { $in: selectedVariantIds } }).lean()
    : [];
  const selectedVariantMap = new Map(
    selectedVariants.map((v) => [v._id.toString(), v])
  );

  return wishlist.items.map((item) => {
    const prod = productMap.get(item.product.toString());
    const activeVariants =
      variantsByProduct.get(item.product.toString()) || [];
    const chosenVariant = item.variant
      ? selectedVariantMap.get(item.variant.toString())
      : null;

    if (!prod) {
      return {
        _id: item._id,
        productId: item.product,
        variantId: item.variant || null,
        name: 'Unavailable Product',
        category: '',
        image: null,
        currentPrice: 0,
        stock: 0,
        inStock: false,
        isActive: false,
        unavailableReason: 'Product has been removed',
        addedAt: item.addedAt,
      };
    }

    const baseCurrentPrice =
      prod.discountPrice != null ? prod.discountPrice : prod.basePrice;
    const isVariantMissingOrInactive =
      Boolean(item.variant) && (!chosenVariant || !chosenVariant.isActive);
    const isProductActive = Boolean(prod.isActive) && !isVariantMissingOrInactive;

    const effectiveVariant =
      chosenVariant && chosenVariant.isActive
        ? chosenVariant
        : activeVariants.find((v) => v.stock > 0) || activeVariants[0] || null;

    const stock = chosenVariant
      ? chosenVariant.isActive
        ? chosenVariant.stock
        : 0
      : activeVariants.reduce((sum, v) => sum + (v.stock || 0), 0);

    const currentPrice =
      chosenVariant?.price != null ? chosenVariant.price : baseCurrentPrice;

    let unavailableReason = null;
    if (!prod.isActive) {
      unavailableReason = 'This product is currently inactive';
    } else if (isVariantMissingOrInactive) {
      unavailableReason = 'Selected variant is no longer active';
    } else if (stock <= 0) {
      unavailableReason = 'Out of stock';
    }

    return {
      _id: item._id,
      productId: prod._id,
      variantId: effectiveVariant?._id || null,
      colour: effectiveVariant?.colour || null,
      colourHex: effectiveVariant?.colourHex || null,
      size: effectiveVariant?.size || null,
      name: prod.name,
      category: prod.category,
      image: prod.images?.[0] || null,
      currentPrice,
      basePrice: prod.basePrice,
      stock,
      inStock: stock > 0,
      isActive: isProductActive,
      unavailableReason,
      addedAt: item.addedAt,
    };
  });
};

/**
 * GET /api/wishlist
 */
export const getWishlist = async (req, res, next) => {
  try {
    const items = await buildWishlistResponse(req.user._id);
    res.status(200).json({ items });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/wishlist
 */
export const addToWishlist = async (req, res, next) => {
  try {
    const { productId, variantId } = req.body;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      res.status(400);
      throw new Error('Valid productId is required');
    }

    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      res.status(404);
      throw new Error('Product not found or inactive');
    }

    let resolvedVariantId = null;
    if (variantId) {
      if (!mongoose.Types.ObjectId.isValid(variantId)) {
        res.status(400);
        throw new Error('Invalid variantId');
      }
      const variant = await ProductVariant.findOne({
        _id: variantId,
        product: product._id,
        isActive: true,
      });
      if (!variant) {
        res.status(404);
        throw new Error('Product variant not found or inactive');
      }
      resolvedVariantId = variant._id;
    }

    let wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      wishlist = await Wishlist.create({ user: req.user._id, items: [] });
    }

    const alreadyExists = wishlist.items.some(
      (item) =>
        item.product.toString() === product._id.toString() &&
        (item.variant?.toString() || null) ===
          (resolvedVariantId?.toString() || null)
    );

    if (!alreadyExists) {
      wishlist.items.push({
        product: product._id,
        variant: resolvedVariantId,
      });
      await wishlist.save();
    }

    const items = await buildWishlistResponse(req.user._id);
    res.status(200).json({
      message: alreadyExists
        ? 'Product is already in your wishlist'
        : 'Added to wishlist',
      items,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/wishlist/:itemId
 */
export const removeFromWishlist = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      res.status(400);
      throw new Error('Invalid wishlist item id');
    }

    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      res.status(404);
      throw new Error('Wishlist not found');
    }

    const beforeCount = wishlist.items.length;
    wishlist.items = wishlist.items.filter(
      (item) =>
        item._id.toString() !== itemId && item.product.toString() !== itemId
    );

    if (wishlist.items.length === beforeCount) {
      res.status(404);
      throw new Error('Wishlist item not found');
    }

    await wishlist.save();
    const items = await buildWishlistResponse(req.user._id);
    res.status(200).json({
      message: 'Removed from wishlist',
      items,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/wishlist/:itemId/move-to-cart
 */
export const moveWishlistItemToCart = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      res.status(400);
      throw new Error('Invalid wishlist item id');
    }

    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      res.status(404);
      throw new Error('Wishlist not found');
    }

    const wishlistItem = wishlist.items.find(
      (item) => item._id.toString() === itemId
    );
    if (!wishlistItem) {
      res.status(404);
      throw new Error('Wishlist item not found');
    }

    const product = await Product.findById(wishlistItem.product);
    if (!product || !product.isActive) {
      res.status(400);
      throw new Error('Cannot move an inactive or removed product to cart');
    }

    let variant = null;
    if (wishlistItem.variant) {
      variant = await ProductVariant.findOne({
        _id: wishlistItem.variant,
        product: product._id,
        isActive: true,
      });
    } else {
      variant = await ProductVariant.findOne({
        product: product._id,
        isActive: true,
        stock: { $gt: 0 },
      }).sort({ stock: -1 });
    }

    if (!variant || variant.stock <= 0) {
      res.status(400);
      throw new Error('Product is currently out of stock');
    }

    const unitPrice =
      variant.price != null
        ? variant.price
        : product.discountPrice != null
        ? product.discountPrice
        : product.basePrice;

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    const existingCartItem = cart.items.find(
      (ci) =>
        ci.product.toString() === product._id.toString() &&
        ci.variant.toString() === variant._id.toString()
    );

    if (existingCartItem) {
      existingCartItem.quantity += 1;
      existingCartItem.unitPrice = unitPrice;
    } else {
      cart.items.push({
        product: product._id,
        variant: variant._id,
        colour: variant.colour,
        size: variant.size,
        quantity: 1,
        unitPrice,
      });
    }

    await cart.save();

    wishlist.items = wishlist.items.filter(
      (item) => item._id.toString() !== itemId
    );
    await wishlist.save();

    const items = await buildWishlistResponse(req.user._id);
    res.status(200).json({
      message: 'Moved to cart',
      items,
      movedItem: {
        id: product._id.toString(),
        variantId: variant._id.toString(),
        name: product.name,
        price: unitPrice,
        image: product.images?.[0] || null,
        colour: variant.colourHex || variant.colour,
        size: variant.size,
      },
    });
  } catch (error) {
    next(error);
  }
};
