import mongoose from 'mongoose';
import { Cart, Product, ProductVariant } from '../models/index.js';

/**
 * Resolves a ProductVariant by variantId or (productId + colour + size).
 */
export const resolveVariantForItem = async ({
  productId,
  variantId,
  colour,
  size,
}) => {
  if (variantId && mongoose.Types.ObjectId.isValid(variantId)) {
    const byId = await ProductVariant.findOne({
      _id: variantId,
      product: productId,
    }).lean();
    if (byId) return byId;
  }

  const variants = await ProductVariant.find({ product: productId }).lean();
  if (!variants.length) return null;

  const matched = variants.find(
    (v) =>
      (!colour || v.colourHex === colour || v.colour === colour) &&
      (!size || v.size === size)
  );
  return matched || variants[0];
};

/**
 * Hydrates a list of cart items against live MongoDB product & variant stock.
 */
export const validateItemsAgainstStock = async (rawItems = []) => {
  const validated = [];
  let hasStockIssue = false;

  for (const item of rawItems) {
    const productId = item.productId || item.product || item.id;
    const quantity = Math.max(1, Number(item.quantity || 1));

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      hasStockIssue = true;
      validated.push({
        ...item,
        availableStock: 0,
        isAvailable: false,
        stockError: 'Invalid product reference',
      });
      continue;
    }

    const product = await Product.findById(productId).lean();
    const variant = await resolveVariantForItem({
      productId,
      variantId: item.variantId || item.variant,
      colour: item.colour,
      size: item.size,
    });

    if (!product || !product.isActive || !variant || !variant.isActive) {
      hasStockIssue = true;
      validated.push({
        itemId: item._id?.toString(),
        id: productId.toString(),
        variantId: variant?._id?.toString() || null,
        name: product?.name || item.name || 'Unavailable Product',
        image: product?.images?.[0] || item.image || '',
        colour: variant?.colourHex || item.colour || '',
        colourName: variant?.colour || '',
        size: variant?.size || item.size || '',
        quantity,
        mrp: product?.basePrice || item.mrp || 0,
        price: item.unitPrice || item.price || 0,
        availableStock: 0,
        isAvailable: false,
        stockError: 'This product variant is currently unavailable',
      });
      continue;
    }

    const offerPrice =
      variant.price != null
        ? variant.price
        : product.discountPrice != null
        ? product.discountPrice
        : product.basePrice;

    const stock = variant.stock ?? 0;
    let stockError = null;
    if (stock <= 0) {
      stockError = `${product.name} (${variant.colour} / ${variant.size}) is out of stock`;
      hasStockIssue = true;
    } else if (quantity > stock) {
      stockError = `Only ${stock} unit(s) available for ${product.name} (${variant.colour} / ${variant.size})`;
      hasStockIssue = true;
    }

    validated.push({
      itemId: item._id?.toString(),
      id: product._id.toString(),
      variantId: variant._id.toString(),
      sku: variant.sku,
      name: product.name,
      image: product.images?.[0] || '',
      colour: variant.colourHex || variant.colour,
      colourName: variant.colour,
      size: variant.size,
      quantity,
      mrp: product.basePrice,
      price: offerPrice,
      availableStock: stock,
      isAvailable: !stockError,
      stockError,
    });
  }

  return { items: validated, hasStockIssue };
};

/**
 * GET /api/cart
 */
export const getCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).lean();
    if (!cart || !cart.items.length) {
      return res.status(200).json({ items: [], hasStockIssue: false });
    }
    const result = await validateItemsAgainstStock(cart.items);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/cart
 */
export const addCartItem = async (req, res, next) => {
  try {
    const { productId, variantId, colour, size, quantity = 1 } = req.body;
    const qty = Math.max(1, Number(quantity));

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      res.status(400);
      throw new Error('Valid productId is required');
    }

    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      res.status(404);
      throw new Error('Product not found or inactive');
    }

    const variant = await resolveVariantForItem({
      productId,
      variantId,
      colour,
      size,
    });

    if (!variant || !variant.isActive) {
      res.status(404);
      throw new Error('Product variant not found or inactive');
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    const existing = cart.items.find(
      (ci) =>
        ci.product.toString() === product._id.toString() &&
        ci.variant.toString() === variant._id.toString()
    );

    const newQuantity = existing ? existing.quantity + qty : qty;
    if (variant.stock <= 0) {
      res.status(400);
      throw new Error(`${product.name} (${variant.colour} / ${variant.size}) is out of stock`);
    }
    if (newQuantity > variant.stock) {
      res.status(400);
      throw new Error(`Only ${variant.stock} unit(s) available in stock`);
    }

    const unitPrice =
      variant.price != null
        ? variant.price
        : product.discountPrice != null
        ? product.discountPrice
        : product.basePrice;

    if (existing) {
      existing.quantity = newQuantity;
      existing.unitPrice = unitPrice;
    } else {
      cart.items.push({
        product: product._id,
        variant: variant._id,
        colour: variant.colourHex || variant.colour,
        size: variant.size,
        quantity: newQuantity,
        unitPrice,
      });
    }

    await cart.save();
    const result = await validateItemsAgainstStock(cart.items.map((i) => i.toObject()));
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/cart/:itemId
 */
export const updateCartItemQuantity = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;
    const qty = Number(quantity);

    if (!Number.isInteger(qty) || qty < 0) {
      res.status(400);
      throw new Error('Quantity must be a non-negative integer');
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      res.status(404);
      throw new Error('Cart not found');
    }

    const item = cart.items.find(
      (ci) => ci._id.toString() === itemId || ci.variant.toString() === itemId
    );
    if (!item) {
      res.status(404);
      throw new Error('Cart item not found');
    }

    if (qty === 0) {
      cart.items = cart.items.filter((ci) => ci._id.toString() !== item._id.toString());
    } else {
      const variant = await ProductVariant.findById(item.variant);
      if (!variant || !variant.isActive || variant.stock <= 0) {
        res.status(400);
        throw new Error('Selected product variant is out of stock');
      }
      if (qty > variant.stock) {
        res.status(400);
        throw new Error(`Only ${variant.stock} unit(s) available in stock`);
      }
      item.quantity = qty;
    }

    await cart.save();
    const result = await validateItemsAgainstStock(cart.items.map((i) => i.toObject()));
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/cart/:itemId
 */
export const removeCartItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(200).json({ items: [], hasStockIssue: false });
    }

    cart.items = cart.items.filter(
      (ci) => ci._id.toString() !== itemId && ci.variant.toString() !== itemId
    );
    await cart.save();

    const result = await validateItemsAgainstStock(cart.items.map((i) => i.toObject()));
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/cart/validate
 * Validates an array of cart items against live MongoDB stock.
 */
export const validateCartStock = async (req, res, next) => {
  try {
    const { items = [] } = req.body;
    const result = await validateItemsAgainstStock(items);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
