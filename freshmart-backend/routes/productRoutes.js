// ============================================================
// routes/productRoutes.js — All product-related API endpoints
// ============================================================

const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");

const {
  getAllProducts,
  getProductById,
  getProductByBarcode,
  addProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  bulkUpload,
} = require("../controllers/productController");

// ── Multer config for Excel/CSV uploads ──────────────────────
// Files stored temporarily in /uploads, then processed and deleted
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../uploads"));
  },
  filename: (req, file, cb) => {
    // Unique filename to avoid collisions
    cb(null, `bulk_${Date.now()}_${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
      "application/vnd.ms-excel", // .xls
      "text/csv", // .csv
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only .xlsx, .xls, and .csv files are allowed"));
    }
  },
});

// ── Routes ───────────────────────────────────────────────────

// GET  /api/products            → All products (with optional ?category= &search= &lowStock=true)
router.get("/", getAllProducts);

// GET  /api/products/categories → All unique categories
router.get("/categories", getCategories);

// GET  /api/products/barcode/:barcode → Lookup by barcode
router.get("/barcode/:barcode", getProductByBarcode);

// GET  /api/products/:id        → Single product
router.get("/:id", getProductById);

// POST /api/add-product         → Create new product
// (mounted separately in server.js for backward compatibility with frontend)

// PUT  /api/update-product/:id  → Update product
// (mounted separately in server.js)

// DELETE /api/delete-product/:id → Soft-delete product
// (mounted separately in server.js)

// POST /api/products/bulk-upload → Upload Excel/CSV to bulk-insert products
router.post("/bulk-upload", upload.single("file"), bulkUpload);

module.exports = router;
