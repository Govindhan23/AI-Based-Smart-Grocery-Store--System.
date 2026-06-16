// ============================================================
// controllers/productController.js — Product Business Logic
// ============================================================

const Product = require("../models/Product");
const XLSX = require("xlsx");
const fs = require("fs");

// ── Helper: get GST rate (product-level or global) ───────────
const getGSTRate = (product) => {
  return product.gstRate !== null && product.gstRate !== undefined
    ? product.gstRate
    : parseFloat(process.env.GST_RATE) || 5;
};

// ── Helper: standard success/error response ──────────────────
const respond = (res, status, success, message, data = {}) => {
  res.status(status).json({ success, message, ...data });
};

// ============================================================
// GET /api/products
// Returns all active products with low-stock flag
// ============================================================
exports.getAllProducts = async (req, res) => {
  try {
    const { category, search, lowStock } = req.query;

    // Build filter object dynamically
    let filter = { isActive: true };

    if (category && category !== "All") {
      filter.category = category;
    }

    if (search) {
      // Case-insensitive partial match on name or barcode
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { barcode: { $regex: search, $options: "i" } },
      ];
    }

    const threshold = parseInt(process.env.LOW_STOCK_THRESHOLD) || 10;

    if (lowStock === "true") {
      filter.stock = { $gt: 0, $lt: threshold };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    respond(res, 200, true, "Products fetched successfully", {
      count: products.length,
      lowStockThreshold: threshold,
      products,
    });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/products/:id
// Returns a single product by ID
// ============================================================
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product || !product.isActive) {
      return respond(res, 404, false, "Product not found");
    }

    respond(res, 200, true, "Product found", { product });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/products/barcode/:barcode
// Lookup product by barcode (for scanner simulation)
// ============================================================
exports.getProductByBarcode = async (req, res) => {
  try {
    const product = await Product.findOne({
      barcode: req.params.barcode,
      isActive: true,
    });

    if (!product) {
      return respond(res, 404, false, "No product found with this barcode");
    }

    respond(res, 200, true, "Product found", { product });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// POST /api/add-product
// Creates a new product
// ============================================================
exports.addProduct = async (req, res) => {
  try {
    const { name, category, price, stock, icon, barcode, unit, gstRate, expiryDate } = req.body;

    // Basic validation
    if (!name || !category || price === undefined || stock === undefined) {
      return respond(res, 400, false, "name, category, price, and stock are required");
    }

    // Check for duplicate barcode (if provided)
    if (barcode) {
      const existing = await Product.findOne({ barcode, isActive: true });
      if (existing) {
        return respond(res, 409, false, `Barcode already used by: ${existing.name}`);
      }
    }

    const product = await Product.create({
      name: name.trim(),
      category: category.trim(),
      price: parseFloat(price),
      stock: parseInt(stock),
      icon: icon || "🛒",
      barcode: barcode || "",
      unit: unit || "pcs",
      gstRate: gstRate !== undefined ? parseFloat(gstRate) : null,
      expiryDate: expiryDate || null,
    });

    respond(res, 201, true, `✅ ${product.name} added successfully`, { product });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      return respond(res, 400, false, messages.join(", "));
    }
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// PUT /api/update-product/:id
// Updates an existing product's details
// ============================================================
exports.updateProduct = async (req, res) => {
  try {
    const { name, category, price, stock, icon, barcode, unit, gstRate, expiryDate } = req.body;

    const product = await Product.findById(req.params.id);

    if (!product || !product.isActive) {
      return respond(res, 404, false, "Product not found");
    }

    // Check barcode uniqueness if changed
    if (barcode && barcode !== product.barcode) {
      const existing = await Product.findOne({
        barcode,
        isActive: true,
        _id: { $ne: product._id },
      });
      if (existing) {
        return respond(res, 409, false, `Barcode already used by: ${existing.name}`);
      }
    }

    // Update only provided fields
    if (name !== undefined)       product.name = name.trim();
    if (category !== undefined)   product.category = category.trim();
    if (price !== undefined)      product.price = parseFloat(price);
    if (stock !== undefined)      product.stock = parseInt(stock);
    if (icon !== undefined)       product.icon = icon;
    if (barcode !== undefined)    product.barcode = barcode;
    if (unit !== undefined)       product.unit = unit;
    if (gstRate !== undefined)    product.gstRate = parseFloat(gstRate);
    if (expiryDate !== undefined) product.expiryDate = expiryDate;

    await product.save();

    respond(res, 200, true, `✅ ${product.name} updated successfully`, { product });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// DELETE /api/delete-product/:id
// Soft-deletes a product (sets isActive = false)
// Hard delete: use Product.findByIdAndDelete() instead
// ============================================================
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product || !product.isActive) {
      return respond(res, 404, false, "Product not found");
    }

    // Soft delete — keeps order history intact
    product.isActive = false;
    await product.save();

    respond(res, 200, true, `🗑️ ${product.name} deleted successfully`);
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/categories
// Returns all unique category names
// ============================================================
exports.getCategories = async (req, res) => {
  try {
    const categories = await Product.distinct("category", { isActive: true });
    respond(res, 200, true, "Categories fetched", { categories: ["All", ...categories.sort()] });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// POST /api/products/bulk-upload
// Accepts an Excel/CSV file and inserts products in bulk
// ============================================================
exports.bulkUpload = async (req, res) => {
  try {
    if (!req.file) {
      return respond(res, 400, false, "No file uploaded");
    }

    // Parse the Excel file
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    // Clean up temp file
    fs.unlinkSync(req.file.path);

    if (rows.length === 0) {
      return respond(res, 400, false, "Excel file is empty or has no valid rows");
    }

    const results = { inserted: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // Row 1 = header, so data starts at row 2

      // Map Excel columns to model fields (case-insensitive)
      const name = row["name"] || row["Name"] || row["Product Name"] || "";
      const category = row["category"] || row["Category"] || "";
      const price = parseFloat(row["price"] || row["Price"] || 0);
      const stock = parseInt(row["stock"] || row["Stock"] || 0);
      const icon = row["icon"] || row["Icon"] || "🛒";
      const barcode = String(row["barcode"] || row["Barcode"] || "");
      const unit = row["unit"] || row["Unit"] || "pcs";

      // Skip empty rows
      if (!name || !category || isNaN(price) || isNaN(stock)) {
        results.errors.push(`Row ${rowNum}: Missing required fields (name, category, price, stock)`);
        continue;
      }

      try {
        await Product.create({ name: name.trim(), category: category.trim(), price, stock, icon, barcode, unit });
        results.inserted++;
      } catch (err) {
        results.errors.push(`Row ${rowNum} (${name}): ${err.message}`);
      }
    }

    respond(res, 200, true, `Bulk upload done: ${results.inserted} inserted, ${results.errors.length} errors`, {
      results,
    });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};
