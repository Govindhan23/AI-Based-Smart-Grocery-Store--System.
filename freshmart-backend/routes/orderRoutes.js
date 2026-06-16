// ============================================================
// routes/orderRoutes.js — All order-related API endpoints
// ============================================================

const express = require("express");
const router = express.Router();

const {
  placeOrder,
  getAllOrders,
  getOrderById,
  getAnalytics,
} = require("../controllers/orderController");

// ── Routes ───────────────────────────────────────────────────

// POST /api/order              → Place a new order (reduces stock automatically)
router.post("/", placeOrder);

// GET  /api/orders             → All orders (with optional ?customerName= &startDate= &endDate= &paymentMethod=)
router.get("/", getAllOrders);

// GET  /api/analytics          → Sales analytics dashboard data
router.get("/analytics", getAnalytics);

// GET  /api/orders/:id         → Single order by ID
router.get("/:id", getOrderById);

module.exports = router;
