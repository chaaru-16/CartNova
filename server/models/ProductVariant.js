import mongoose from 'mongoose';

const productVariantSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    colour: {
      type: String,
      required: [true, 'Colour is required'],
      trim: true,
    },
    colourHex: {
      type: String,
      trim: true,
      match: [
        /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/,
        'Colour hex must be a valid #RGB or #RRGGBB code',
      ],
    },
    size: {
      type: String,
      required: [true, 'Size is required'],
      trim: true,
    },
    stock: {
      type: Number,
      required: [true, 'Stock count is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    price: {
      type: Number,
      min: [0, 'Variant price cannot be negative'],
    },
    images: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

productVariantSchema.index({ product: 1, colour: 1, size: 1 }, { unique: true });
productVariantSchema.index({ product: 1, isActive: 1 });
productVariantSchema.index({ stock: 1 });

const ProductVariant = mongoose.model('ProductVariant', productVariantSchema);

export default ProductVariant;
