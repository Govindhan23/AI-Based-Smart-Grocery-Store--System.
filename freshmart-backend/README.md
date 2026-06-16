# 🌿 FRESHmart — Full-Stack Backend

> Smart Grocery Management System · Node.js + Express.js + MongoDB

---

## 📁 Project Structure

```
freshmart-backend/
├── server.js                  ← Main entry point (start here)
├── package.json
├── .env.example               ← Copy to .env and fill in values
├── .gitignore
│
├── config/
│   └── db.js                  ← MongoDB connection setup
│
├── models/
│   ├── Product.js             ← Products schema (name, price, stock, barcode…)
│   ├── Order.js               ← Orders schema (items, totals, GST, customer…)
│   └── User.js                ← Owner login (optional)
│
├── controllers/
│   ├── productController.js   ← Product business logic (CRUD + bulk upload)
│   └── orderController.js     ← Order logic (stock deduction, analytics)
│
├── routes/
│   ├── productRoutes.js       ← /api/products/* endpoints
│   └── orderRoutes.js         ← /api/orders/* and /api/order endpoints
│
├── middleware/
│   └── errorHandler.js        ← Global error handling + request logging
│
├── uploads/                   ← Temp storage for Excel uploads (auto-cleaned)
│
└── freshmart-api.js           ← Frontend integration layer (copy next to your HTML)
```

---

## ⚡ Step-by-Step Setup

### Step 1 — Prerequisites

Make sure you have these installed:

| Tool | Version | Install |
|------|---------|---------|
| Node.js | ≥ 18.x | https://nodejs.org |
| MongoDB | Community | https://www.mongodb.com/try/download/community |
| npm | (comes with Node) | — |

Verify installation:
```bash
node --version    # should print v18.x or higher
mongod --version  # should print MongoDB version
npm --version
```

---

### Step 2 — Clone / Download the Project

If you downloaded as a ZIP, extract it. Then open a terminal in the `freshmart-backend/` folder:

```bash
cd freshmart-backend
```

---

### Step 3 — Install Dependencies

```bash
npm install
```

This installs: express, mongoose, cors, dotenv, multer, xlsx, nodemon.

---

### Step 4 — Configure Environment Variables

```bash
# Copy the example file
cp .env.example .env
```

Open `.env` in any text editor and set your values:

```env
MONGO_URI=mongodb://localhost:27017/freshmart
PORT=5000
GST_RATE=5
LOW_STOCK_THRESHOLD=10
CLIENT_ORIGIN=http://localhost:3000
```

**Using MongoDB Atlas (cloud)?**  
Replace MONGO_URI with your Atlas connection string:
```env
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/freshmart?retryWrites=true&w=majority
```

---

### Step 5 — Start MongoDB (local only)

**Windows:**
```bash
net start MongoDB
# OR
mongod --dbpath C:\data\db
```

**Mac (Homebrew):**
```bash
brew services start mongodb-community
```

**Linux:**
```bash
sudo systemctl start mongod
```

---

### Step 6 — Start the Backend Server

**Development mode** (auto-restarts on file changes):
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

You should see:
```
╔══════════════════════════════════════════╗
║   🌿 FRESHmart Backend Server Running   ║
║   Port   : 5000                          ║
║   Mode   : development                   ║
║   Health : http://localhost:5000/api/health ║
╚══════════════════════════════════════════╝
✅ MongoDB Connected: localhost
```

**Verify it works:** Open http://localhost:5000/api/health in your browser. You should see:
```json
{ "success": true, "message": "🌿 FRESHmart API is running" }
```

---

### Step 7 — Connect Your Frontend

**Option A: Use the integration file (recommended)**

1. Copy `freshmart-api.js` to the same folder as your `freshmart_enhanced.html`
2. Add this script tag inside `<head>`, BEFORE other scripts:
   ```html
   <script src="freshmart-api.js"></script>
   ```
3. Now replace localStorage calls with API calls (see "Frontend Changes" below)

**Option B: Open the HTML directly**

Since the HTML file uses `fetch()` to call `http://localhost:5000/api/...`, just open it in your browser — no web server needed for the frontend itself.

---

## 🔌 API Endpoints Reference

### Products

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/products` | Fetch all products |
| `GET` | `/api/products?category=Dairy` | Filter by category |
| `GET` | `/api/products?search=milk` | Search by name/barcode |
| `GET` | `/api/products?lowStock=true` | Low-stock items only |
| `GET` | `/api/products/categories` | All category names |
| `GET` | `/api/products/barcode/:code` | Lookup by barcode |
| `GET` | `/api/products/:id` | Single product |
| `POST` | `/api/add-product` | Add new product |
| `PUT` | `/api/update-product/:id` | Edit product |
| `DELETE` | `/api/delete-product/:id` | Remove product (soft delete) |
| `POST` | `/api/products/bulk-upload` | Upload Excel/CSV |

### Orders

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/order` | Place order (auto-deducts stock) |
| `GET` | `/api/orders` | All orders |
| `GET` | `/api/orders?customerName=John` | Filter orders |
| `GET` | `/api/orders/analytics` | Sales analytics |
| `GET` | `/api/orders/:id` | Single order |

---

## 🧪 Testing the API

Use these `curl` commands to test without a browser:

**Add a product:**
```bash
curl -X POST http://localhost:5000/api/add-product \
  -H "Content-Type: application/json" \
  -d '{"name":"Basmati Rice","category":"Grains","price":120,"stock":50,"icon":"🍚","unit":"kg"}'
```

**Get all products:**
```bash
curl http://localhost:5000/api/products
```

**Place an order:**
```bash
curl -X POST http://localhost:5000/api/order \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Ravi Kumar",
    "paymentMethod": "upi",
    "items": [
      { "productId": "PASTE_PRODUCT_ID_HERE", "qty": 2 }
    ]
  }'
```

**Get analytics:**
```bash
curl http://localhost:5000/api/orders/analytics
```

---

## 🎨 Frontend Changes: localStorage → API

The `freshmart-api.js` file provides drop-in async functions. Here's a quick mapping:

| Old (localStorage) | New (API call) |
|--------------------|----------------|
| `products.push({...})` | `await addProductAPI(data)` |
| `products.find(p => p.id === id)` | `await fetchProducts()` |
| `products.splice(...)` | `await deleteProductAPI(id)` |
| `transactions.unshift(txn)` | `await placeOrderAPI(orderData)` |
| Read from `transactions` array | `await fetchOrders()` |

**Example: Replace finalizePayment()**

Old (localStorage):
```javascript
function finalizePayment() {
  items.forEach(c => { const p = products.find(x => x.id === c.id); if(p) p.stock -= c.qty; });
  transactions.unshift({ id, time, items, sub, gst, total, method });
  // ...
}
```

New (API):
```javascript
async function finalizePayment() {
  const result = await placeOrderAPI({
    customerName: custName || "Walk-in Customer",
    paymentMethod: custPayMethod.toLowerCase(),
    items: cart.map(c => ({ productId: c._id, qty: c.qty }))
  });

  if (!result.success) {
    showToast("❌ Order failed: " + result.errors[0]);
    return;
  }

  // Refresh products list (stock already deducted by backend)
  await loadProductsFromAPI();
  renderCustProducts();
  cart = [];
  updateCart();
  // show success screen...
}
```

---

## 📊 Excel / CSV Bulk Upload

Upload format (columns in any order, case-insensitive):

| Column | Required | Example |
|--------|----------|---------|
| name | ✅ | Basmati Rice |
| category | ✅ | Grains |
| price | ✅ | 120 |
| stock | ✅ | 50 |
| icon | ❌ | 🍚 |
| barcode | ❌ | PRD-001 |
| unit | ❌ | kg |

Download the template from the Owner Dashboard → "📥 Bulk Upload" → "Download Template".

---

## 🔧 Common Issues

**"Cannot connect to MongoDB"**  
→ Make sure `mongod` is running. Try: `mongosh` in terminal.

**"CORS error" in browser**  
→ Set `CLIENT_ORIGIN=*` in `.env` (for development).

**"Product not found" when placing order**  
→ The `productId` in your cart must match MongoDB `_id` (24-char hex string).

**Port 5000 already in use**  
→ Change `PORT=5001` in `.env`.

---

## 🚀 Going to Production

1. Use MongoDB Atlas (free tier available)
2. Deploy backend on Render, Railway, or Heroku (free tiers available)
3. Set `NODE_ENV=production` in your hosting environment
4. Update `API_BASE` in `freshmart-api.js` to your deployed backend URL
5. For security: add bcrypt for password hashing, add JWT auth for owner dashboard

---

## 📦 Tech Stack

| Layer | Tech |
|-------|------|
| Runtime | Node.js 18+ |
| Framework | Express.js 4.x |
| Database | MongoDB + Mongoose 8.x |
| File parsing | SheetJS (xlsx) |
| File uploads | Multer |
| CORS | cors |
| Config | dotenv |
