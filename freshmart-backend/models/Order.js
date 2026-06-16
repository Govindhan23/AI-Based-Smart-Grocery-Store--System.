// ============================================================
// models/Order.js — Mongoose Schema for Customer Orders
// ============================================================

const mongoose = require("mongoose");

// ── Sub-schema: each item inside an order ────────────────────
const OrderItemSchema = new mongoose.Schema(
  {
    // Reference to the Product document
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    // Snapshot of product details at time of purchase
    // (stored separately so changes to product don't affect past orders)
    name: { type: String, required: true },
    icon: { type: String, default: "🛒" },
    category: { type: String, default: "" },

    // Price per unit AT TIME of purchase (not current price)
    pricePerUnit: {
      type: Number,
      required: true,
      min: 0,
    },

    // Quantity ordered
    qty: {
      type: Number,
      required: true,
      min: 1,
    },

    // GST rate applied to this item
    gstRate: {
      type: Number,
      default: 5,
    },
  },
  { _id: false } // Don't create _id for sub-documents
);

// ── Main Order schema ─────────────────────────────────────────
const OrderSchema = new mongoose.Schema(
  {
    // Customer's name (entered at checkout)
    customerName: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
    },

    // Array of items purchased
    items: {
      type: [OrderItemSchema],
      validate: {
        validator: (arr) => arr.length > 0,
        message: "Order must have at least one item",
      },
    },

    // Financial summary (calculated before saving)
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    gstAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Payment method chosen at checkout
    paymentMethod: {
      type: String,
      enum: ["cash", "upi", "card", "other"],
      default: "cash",
    },

    // Order status
    status: {
      type: String,
      enum: ["completed", "refunded", "cancelled"],
      default: "completed",
    },

    // Optional notes from customer or owner
    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true, // createdAt = order date/time
  }
);

// ── Virtual: total item count in order ───────────────────────
OrderSchema.virtual("totalItems").get(function () {
  return this.items.reduce((sum, item) => sum + item.qty, 0);
});

OrderSchema.set("toJSON", { virtuals: true });
OrderSchema.set("toObject", { virtuals: true });

// ── Indexes for fast analytics queries ───────────────────────
OrderSchema.index({ createdAt: -1 }); // latest orders first
OrderSchema.index({ customerName: 1 });

module.exports = mongoose.model("Order", OrderSchema);
