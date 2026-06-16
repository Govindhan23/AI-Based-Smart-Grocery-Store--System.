// ============================================================
// controllers/orderController.js — Order Business Logic
// ============================================================

const Order = require("../models/Order");
const Product = require("../models/Product");

// ── Helper ────────────────────────────────────────────────────
const respond = (res, status, success, message, data = {}) => {
  res.status(status).json({ success, message, ...data });
};

// ============================================================
// POST /api/order
// Places a new order:
//   1. Validates stock availability for ALL items
//   2. Calculates subtotal, GST, total
//   3. Deducts stock from each product
//   4. Saves the order
// This uses a "check-all-then-update" approach so a partial
// failure doesn't leave stock in an inconsistent state.
// ============================================================
exports.placeOrder = async (req, res) => {
  try {
    const { customerName, items, paymentMethod, notes } = req.body;

    // ── 1. Input validation ──────────────────────────────────
    if (!customerName || !customerName.trim()) {
      return respond(res, 400, false, "Customer name is required");
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return respond(res, 400, false, "Order must have at least one item");
    }

    const globalGST = parseFloat(process.env.GST_RATE) || 5;

    // ── 2. Fetch all products mentioned in the order ─────────
    const productIds = items.map((i) => i.productId);
    const products = await Product.find({
      _id: { $in: productIds },
      isActive: true,
    });

    // Map for O(1) lookup
    const productMap = {};
    products.forEach((p) => (productMap[p._id.toString()] = p));

    // ── 3. Validate every item before touching any stock ─────
    const stockErrors = [];
    const enrichedItems = [];
    let subtotal = 0;
    let totalGST = 0;

    for (const item of items) {
      const { productId, qty } = item;

      if (!productId || !qty || qty < 1) {
        stockErrors.push(`Invalid item: productId and qty (≥1) are required`);
        continue;
      }

      const product = productMap[productId.toString()];

      if (!product) {
        stockErrors.push(`Product ID ${productId} not found or inactive`);
        continue;
      }

      if (product.stock === 0) {
        stockErrors.push(`"${product.name}" is out of stock`);
        continue;
      }

      if (product.stock < qty) {
        stockErrors.push(
          `"${product.name}": only ${product.stock} left in stock, but ${qty} requested`
        );
        continue;
      }

      // All checks passed — calculate financials
      const gstRate = product.gstRate !== null ? product.gstRate : globalGST;
      const itemSubtotal = product.price * qty;
      const itemGST = (itemSubtotal * gstRate) / 100;

      subtotal += itemSubtotal;
      totalGST += itemGST;

      enrichedItems.push({
        productId: product._id,
        name: product.name,
        icon: product.icon,
        category: product.category,
        pricePerUnit: product.price,
        qty,
        gstRate,
      });
    }

    // ── 4. Abort if any validation failed ────────────────────
    if (stockErrors.length > 0) {
      return respond(res, 400, false, "Order validation failed", { errors: stockErrors });
    }

    const totalAmount = subtotal + totalGST;

    // ── 5. Deduct stock atomically using $inc ─────────────────
    // $inc is atomic — safe for concurrent requests
    const stockUpdates = enrichedItems.map((item) =>
      Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stock: -item.qty } },
        { new: true } // Return updated document
      )
    );
    const updatedProducts = await Promise.all(stockUpdates);

    // ── 6. Save the order ────────────────────────────────────
    const order = await Order.create({
      customerName: customerName.trim(),
      items: enrichedItems,
      subtotal: parseFloat(subtotal.toFixed(2)),
      gstAmount: parseFloat(totalGST.toFixed(2)),
      totalAmount: parseFloat(totalAmount.toFixed(2)),
      paymentMethod: paymentMethod || "cash",
      notes: notes || "",
      status: "completed",
    });

    // ── 7. Build low-stock alerts for the response ───────────
    const threshold = parseInt(process.env.LOW_STOCK_THRESHOLD) || 10;
    const lowStockAlerts = updatedProducts
      .filter((p) => p && p.stock < threshold && p.stock > 0)
      .map((p) => ({ name: p.name, stock: p.stock }));

    respond(res, 201, true, "✅ Order placed successfully", {
      order,
      lowStockAlerts,
      summary: {
        subtotal: order.subtotal,
        gstAmount: order.gstAmount,
        totalAmount: order.totalAmount,
        itemCount: enrichedItems.reduce((s, i) => s + i.qty, 0),
      },
    });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/orders
// Returns all orders (newest first) with optional filters
// ============================================================
exports.getAllOrders = async (req, res) => {
  try {
    const { customerName, startDate, endDate, paymentMethod } = req.query;

    let filter = {};

    if (customerName) {
      filter.customerName = { $regex: customerName, $options: "i" };
    }

    if (paymentMethod) {
      filter.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        // Include the entire end date (up to 23:59:59)
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });

    respond(res, 200, true, "Orders fetched successfully", {
      count: orders.length,
      orders,
    });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/orders/:id
// Returns a single order
// ============================================================
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return respond(res, 404, false, "Order not found");
    }

    respond(res, 200, true, "Order found", { order });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};

// ============================================================
// GET /api/analytics
// Business intelligence: sales totals, top products, revenue
// ============================================================
exports.getAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Date range filter
    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.createdAt.$lte = end;
      }
    }

    const orders = await Order.find({ status: "completed", ...dateFilter });

    // ── Summary totals ────────────────────────────────────────
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const totalGST = orders.reduce((s, o) => s + o.gstAmount, 0);
    const totalSubtotal = orders.reduce((s, o) => s + o.subtotal, 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // ── Top products by qty sold ──────────────────────────────
    const productMap = {};
    orders.forEach((order) => {
      order.items.forEach((item) => {
        const key = item.productId.toString();
        if (!productMap[key]) {
          productMap[key] = {
            productId: key,
            name: item.name,
            icon: item.icon,
            category: item.category,
            totalQty: 0,
            totalRevenue: 0,
          };
        }
        productMap[key].totalQty += item.qty;
        productMap[key].totalRevenue += item.pricePerUnit * item.qty;
      });
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.totalQty - a.totalQty)
      .slice(0, 10);

    // ── Revenue by category ───────────────────────────────────
    const categoryMap = {};
    orders.forEach((order) => {
      order.items.forEach((item) => {
        if (!categoryMap[item.category]) categoryMap[item.category] = 0;
        categoryMap[item.category] += item.pricePerUnit * item.qty;
      });
    });

    const revenueByCategory = Object.entries(categoryMap)
      .map(([category, revenue]) => ({ category, revenue }))
      .sort((a, b) => b.revenue - a.revenue);

    // ── Daily revenue for chart (last 30 days) ────────────────
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentOrders = orders.filter((o) => o.createdAt >= thirtyDaysAgo);
    const dailyMap = {};
    recentOrders.forEach((order) => {
      const dateKey = order.createdAt.toISOString().split("T")[0]; // "YYYY-MM-DD"
      if (!dailyMap[dateKey]) dailyMap[dateKey] = { date: dateKey, revenue: 0, orderCount: 0 };
      dailyMap[dateKey].revenue += order.totalAmount;
      dailyMap[dateKey].orderCount++;
    });

    const dailyRevenue = Object.values(dailyMap).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    // ── Payment method breakdown ──────────────────────────────
    const paymentBreakdown = {};
    orders.forEach((o) => {
      if (!paymentBreakdown[o.paymentMethod]) paymentBreakdown[o.paymentMethod] = 0;
      paymentBreakdown[o.paymentMethod]++;
    });

    // ── Low stock products ────────────────────────────────────
    const threshold = parseInt(process.env.LOW_STOCK_THRESHOLD) || 10;
    const lowStockProducts = await Product.find({
      isActive: true,
      stock: { $lte: threshold },
    }).sort({ stock: 1 });

    respond(res, 200, true, "Analytics fetched", {
      summary: {
        totalOrders,
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        totalSubtotal: parseFloat(totalSubtotal.toFixed(2)),
        totalGST: parseFloat(totalGST.toFixed(2)),
        avgOrderValue: parseFloat(avgOrderValue.toFixed(2)),
      },
      topProducts,
      revenueByCategory,
      dailyRevenue,
      paymentBreakdown,
      lowStockProducts,
    });
  } catch (error) {
    respond(res, 500, false, "Server error: " + error.message);
  }
};
