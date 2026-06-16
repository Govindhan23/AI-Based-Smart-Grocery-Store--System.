// ============================================================
// server.js — FRESHmart Backend Entry Point
// ============================================================
// Start with:  node server.js
// Dev mode:    npx nodemon server.js   (auto-restarts on change)
// ============================================================

// Load environment variables from .env file FIRST
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

// Internal modules
const connectDB = require("./config/db");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const { notFound, errorHandler, requestLogger } = require("./middleware/errorHandler");

// Controllers (for routes that don't fit a sub-router cleanly)
const {
  addProduct,
  updateProduct,
  deleteProduct,
} = require("./controllers/productController");

// ── Connect to MongoDB ────────────────────────────────────────
connectDB();

// ── Create Express app ────────────────────────────────────────
const app = express();

// ============================================================
// MIDDLEWARE
// ============================================================

// 1. CORS — Allow the frontend (HTML file or React app) to call this API
//    In production, restrict to your actual domain
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// 2. Parse incoming JSON request bodies
app.use(express.json());

// 3. Parse URL-encoded form data (for non-JSON forms)
app.use(express.urlencoded({ extended: true }));

// 4. Serve the /uploads folder as static (for accessing uploaded files)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// 5. Log each request (optional — comment out in production)
app.use(requestLogger);

// ============================================================
// ROUTES
// ============================================================

// ── Health check ─────────────────────────────────────────────
// Visit http://localhost:5000/api/health to confirm server is running
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "🌿 FRESHmart API is running",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

// ── Product routes (GET /api/products, /api/products/:id, etc.) ──
app.use("/api/products", productRoutes);

// ── Legacy routes matching the original frontend API calls ───
// These allow the existing freshmart_enhanced.html to work unchanged
app.post("/api/add-product", addProduct);                  // POST   /api/add-product
app.put("/api/update-product/:id", updateProduct);         // PUT    /api/update-product/:id
app.delete("/api/delete-product/:id", deleteProduct);      // DELETE /api/delete-product/:id

// ── Order routes ─────────────────────────────────────────────
app.post("/api/order", orderRoutes);                       // POST /api/order (place order)
app.use("/api/orders", orderRoutes);                       // GET  /api/orders + /api/orders/analytics

// ── 404 handler — must come AFTER all routes ─────────────────
app.use(notFound);

// ── Global error handler — must be LAST ──────────────────────
app.use(errorHandler);

// ============================================================
// START SERVER
// ============================================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║   🌿 FRESHmart Backend Server Running    ║
  ║   Port   : ${PORT}                          ║
  ║   Mode   : ${(process.env.NODE_ENV || "development").padEnd(12)}              ║
  ║   Health : http://localhost:${PORT}/api/health ║
  ╚══════════════════════════════════════════╝
  `);
});

module.exports = app;
