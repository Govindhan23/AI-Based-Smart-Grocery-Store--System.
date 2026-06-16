// ============================================================
// freshmart-api.js — Frontend API Integration Layer
// Replaces all localStorage logic with real backend API calls
// ============================================================
// Include this BEFORE your main freshmart_enhanced.html scripts
// <script src="freshmart-api.js"></script>
// ============================================================

// ── CONFIG ───────────────────────────────────────────────────
// Change this to your deployed backend URL in production
const API_BASE = "http://localhost:5000/api";

// GST rate from env (fallback shown here for display purposes)
const GST_DISPLAY_RATE = 5; // %

// ── Utility: Format currency ──────────────────────────────────
const fmt = (n) => "₹" + parseFloat(n || 0).toFixed(2);

// ── Utility: Show toast notification ─────────────────────────
// (reuse the existing showToast from freshmart_enhanced.html)
function apiToast(msg) {
  if (typeof showToast === "function") showToast(msg);
  else console.log(msg);
}

// ============================================================
// PRODUCTS API
// ============================================================

/**
 * fetchProducts(filters)
 * GET /api/products?category=X&search=Y&lowStock=true
 * Returns array of product objects from MongoDB
 */
async function fetchProducts(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.category && filters.category !== "All") params.set("category", filters.category);
    if (filters.search) params.set("search", filters.search);
    if (filters.lowStock) params.set("lowStock", "true");

    const res = await fetch(`${API_BASE}/products?${params.toString()}`);
    const data = await res.json();

    if (!data.success) throw new Error(data.message);

    // Normalize _id → id for frontend compatibility
    return data.products.map(normalizeProduct);
  } catch (err) {
    console.error("fetchProducts error:", err);
    apiToast("❌ Failed to load products. Is the server running?");
    return [];
  }
}

/**
 * fetchProductByBarcode(barcode)
 * GET /api/products/barcode/:barcode
 */
async function fetchProductByBarcode(barcode) {
  try {
    const res = await fetch(`${API_BASE}/products/barcode/${encodeURIComponent(barcode)}`);
    const data = await res.json();
    if (!data.success) return null;
    return normalizeProduct(data.product);
  } catch (err) {
    console.error("fetchProductByBarcode error:", err);
    return null;
  }
}

/**
 * fetchCategories()
 * GET /api/products/categories
 */
async function fetchCategories() {
  try {
    const res = await fetch(`${API_BASE}/products/categories`);
    const data = await res.json();
    return data.success ? data.categories : ["All"];
  } catch (err) {
    return ["All"];
  }
}

/**
 * addProductAPI(productData)
 * POST /api/add-product
 */
async function addProductAPI(productData) {
  try {
    const res = await fetch(`${API_BASE}/add-product`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productData),
    });
    const data = await res.json();

    if (!data.success) {
      apiToast("❌ " + data.message);
      return null;
    }

    apiToast("✅ " + data.message);
    return normalizeProduct(data.product);
  } catch (err) {
    console.error("addProductAPI error:", err);
    apiToast("❌ Server error. Could not add product.");
    return null;
  }
}

/**
 * updateProductAPI(id, productData)
 * PUT /api/update-product/:id
 */
async function updateProductAPI(id, productData) {
  try {
    const res = await fetch(`${API_BASE}/update-product/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productData),
    });
    const data = await res.json();

    if (!data.success) {
      apiToast("❌ " + data.message);
      return null;
    }

    apiToast("✅ " + data.message);
    return normalizeProduct(data.product);
  } catch (err) {
    console.error("updateProductAPI error:", err);
    apiToast("❌ Server error. Could not update product.");
    return null;
  }
}

/**
 * deleteProductAPI(id)
 * DELETE /api/delete-product/:id
 */
async function deleteProductAPI(id) {
  try {
    const res = await fetch(`${API_BASE}/delete-product/${id}`, {
      method: "DELETE",
    });
    const data = await res.json();

    if (!data.success) {
      apiToast("❌ " + data.message);
      return false;
    }

    apiToast("🗑️ " + data.message);
    return true;
  } catch (err) {
    console.error("deleteProductAPI error:", err);
    apiToast("❌ Server error. Could not delete product.");
    return false;
  }
}

/**
 * bulkUploadAPI(file)
 * POST /api/products/bulk-upload (multipart/form-data)
 */
async function bulkUploadAPI(file) {
  try {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE}/products/bulk-upload`, {
      method: "POST",
      body: formData, // No Content-Type header — browser sets multipart boundary
    });
    const data = await res.json();

    if (!data.success) {
      apiToast("❌ " + data.message);
      return null;
    }

    return data.results;
  } catch (err) {
    console.error("bulkUploadAPI error:", err);
    apiToast("❌ Upload failed. Check server connection.");
    return null;
  }
}

// ============================================================
// ORDERS API
// ============================================================

/**
 * placeOrderAPI(orderData)
 * POST /api/order
 * orderData: { customerName, items: [{productId, qty}], paymentMethod }
 *
 * The backend will:
 * - Validate stock availability
 * - Deduct stock automatically
 * - Calculate subtotal, GST, total
 * - Save the order
 * - Return low stock alerts
 */
async function placeOrderAPI(orderData) {
  try {
    const res = await fetch(`${API_BASE}/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderData),
    });
    const data = await res.json();

    if (!data.success) {
      // Show all validation errors
      const errorMsg = data.errors ? data.errors.join("\n") : data.message;
      apiToast("❌ " + data.message);
      return { success: false, errors: data.errors || [data.message] };
    }

    // Show low-stock warnings if any
    if (data.lowStockAlerts && data.lowStockAlerts.length > 0) {
      setTimeout(() => {
        data.lowStockAlerts.forEach((alert) => {
          apiToast(`⚠️ Low stock: ${alert.name} (${alert.stock} left)`);
        });
      }, 1500);
    }

    return { success: true, order: data.order, summary: data.summary };
  } catch (err) {
    console.error("placeOrderAPI error:", err);
    apiToast("❌ Order failed. Check server connection.");
    return { success: false, errors: ["Server connection error"] };
  }
}

/**
 * fetchOrders(filters)
 * GET /api/orders
 */
async function fetchOrders(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.customerName) params.set("customerName", filters.customerName);
    if (filters.paymentMethod) params.set("paymentMethod", filters.paymentMethod);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);

    const res = await fetch(`${API_BASE}/orders?${params.toString()}`);
    const data = await res.json();

    if (!data.success) throw new Error(data.message);

    // Normalize orders → match existing transaction format
    return data.orders.map(normalizeOrder);
  } catch (err) {
    console.error("fetchOrders error:", err);
    apiToast("❌ Failed to load orders.");
    return [];
  }
}

/**
 * fetchAnalytics()
 * GET /api/orders/analytics
 */
async function fetchAnalytics() {
  try {
    const res = await fetch(`${API_BASE}/orders/analytics`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message);
    return data;
  } catch (err) {
    console.error("fetchAnalytics error:", err);
    return null;
  }
}

// ============================================================
// NORMALIZERS
// Converts MongoDB _id → id and maps field names to match
// what the existing freshmart_enhanced.html JavaScript expects
// ============================================================

function normalizeProduct(p) {
  return {
    id: p._id || p.id,          // MongoDB _id → id
    _id: p._id || p.id,
    name: p.name,
    cat: p.category,             // category → cat (frontend uses cat)
    category: p.category,
    price: p.price,
    stock: p.stock,
    icon: p.icon || "🛒",
    barcode: p.barcode || "",
    unit: p.unit || "pcs",
    gstRate: p.gstRate,
    expiryDate: p.expiryDate,
    isLowStock: p.isLowStock,
    isOutOfStock: p.stock === 0,
  };
}

function normalizeOrder(o) {
  // Map API order format → existing transaction format used in frontend
  return {
    id: o._id || o.id,
    _id: o._id || o.id,
    // Frontend uses t.time for display
    time: new Date(o.createdAt).toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    }),
    customer: o.customerName,
    items: o.items.map((item) => ({
      id: item.productId,
      productId: item.productId,
      name: item.name,
      icon: item.icon || "🛒",
      category: item.category,
      price: item.pricePerUnit,   // pricePerUnit → price
      qty: item.qty,
      gstRate: item.gstRate,
    })),
    sub: o.subtotal,
    gst: o.gstAmount,
    total: o.totalAmount,
    method: o.paymentMethod,
    status: o.status,
  };
}

// ============================================================
// INITIALIZATION HELPERS
// Drop-in replacements for localStorage-based init calls
// ============================================================

/**
 * loadProductsFromAPI()
 * Call this instead of reading from a local `products` array.
 * Populates the global `products` variable and re-renders the UI.
 */
async function loadProductsFromAPI() {
  const loaded = await fetchProducts();
  if (typeof products !== "undefined") {
    products.length = 0;
    loaded.forEach((p) => products.push(p));
  }
  return loaded;
}

/**
 * loadOrdersFromAPI()
 * Populates global `transactions` array from the backend.
 */
async function loadOrdersFromAPI() {
  const loaded = await fetchOrders();
  if (typeof transactions !== "undefined") {
    transactions.length = 0;
    loaded.forEach((t) => transactions.push(t));
  }
  return loaded;
}

// ============================================================
// BARCODE SCAN SIMULATION
// Generates a random barcode-like string for testing
// ============================================================
function simulateBarcodeScan() {
  const prefixes = ["PRD", "GRC", "DAI", "BEV", "SNK", "FRZ"];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  return `${prefix}-${Math.floor(Math.random() * 900000 + 100000)}`;
}

console.log("✅ FRESHmart API integration layer loaded. Base URL:", API_BASE);
