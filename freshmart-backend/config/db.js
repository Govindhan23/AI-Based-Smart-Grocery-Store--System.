// ============================================================
// config/db.js — MongoDB connection using Mongoose
// ============================================================

const mongoose = require("mongoose");

/**
 * connectDB()
 * Connects to MongoDB using the URI from environment variables.
 * Exits the process if connection fails (fail-fast approach).
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // These options suppress deprecation warnings in newer Mongoose versions
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`);
    process.exit(1); // Stop the server if DB can't connect
  }
};

module.exports = connectDB;
