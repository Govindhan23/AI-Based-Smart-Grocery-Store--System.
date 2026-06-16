// ============================================================
// models/User.js — Optional Owner/Admin Login
// ============================================================

const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    // Store/owner name
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    // Login username
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },

    // Password (plain text for simplicity — use bcrypt in production!)
    // For production: npm install bcryptjs and hash before saving
    password: {
      type: String,
      required: [true, "Password is required"],
    },

    // Role for future expansion
    role: {
      type: String,
      enum: ["owner", "staff"],
      default: "owner",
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

module.exports = mongoose.model("User", UserSchema);
