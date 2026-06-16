// ============================================================
// models/Product.js — Mongoose Schema for Products
// ============================================================

const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema(
  {
    // Product display name (e.g. "Basmati Rice")
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },

    // Category for filtering (e.g. "Grains", "Dairy", "Snacks")
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
    },

    // Selling price in INR (before GST)
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },

    // Units available in store
    stock: {
      type: Number,
      required: [true, "Stock quantity is required"],
      min: [0, "Stock cannot be negative"],
      default: 0,
    },

    // Emoji icon for product card (e.g. "🍚")
    icon: {
      type: String,
      default: "🛒",
    },

    // Barcode number for scanner integration
    barcode: {
      type: String,
      trim: true,
      default: "",
    },

    // Unit type label shown in UI (e.g. "kg", "L", "pcs")
    unit: {
      type: String,
      default: "pcs",
    },

    // GST percentage for this product (overrides global setting if set)
    gstRate: {
      type: Number,
      default: null, // null = use global GST_RATE from .env
    },

    // Expiry date (optional, for perishables)
    expiryDate: {
      type: Date,
      default: null,
    },

    // Track if this product is active (soft delete)
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    // Automatically adds createdAt and updatedAt fields
    timestamps: true,
  }
);

// ── Virtual: is this item low on stock? ──────────────────────
// This computed field is NOT stored in DB, just calculated on read
ProductSchema.virtual("isLowStock").get(function () {
  const threshold = parseInt(process.env.LOW_STOCK_THRESHOLD) || 10;
  return this.stock > 0 && this.stock < threshold;
});

// ── Virtual: is this item out of stock? ──────────────────────
ProductSchema.virtual("isOutOfStock").get(function () {
  return this.stock === 0;
});

// Make virtuals appear in JSON responses
ProductSchema.set("toJSON", { virtuals: true });
ProductSchema.set("toObject", { virtuals: true });

// ── Index: fast barcode lookup ────────────────────────────────
ProductSchema.index({ barcode: 1 });
ProductSchema.index({ category: 1 });

module.exports = mongoose.model("Product", ProductSchema);
