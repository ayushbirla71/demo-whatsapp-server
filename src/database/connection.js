const { Pool } = require("pg");
const logger = require("../utils/logger");

// Database configuration
const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || "whatsappdb",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "Birla@1122",
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
  max: parseInt(process.env.DB_MAX_CONNECTIONS) || 20, // maximum number of clients in the pool
  idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT) || 30000, // how long a client is allowed to remain idle
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT) || 2000, // how long to wait when connecting a new client
};

// Create connection pool
const pool = new Pool(dbConfig);

// Handle pool errors
pool.on("error", (err) => {
  logger.error("Unexpected error on idle client", err);
  process.exit(-1);
});

// Test database connection
async function connectDB() {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    logger.info("Database connected successfully at:", result.rows[0].now);
    client.release();
    return true;
  } catch (error) {
    logger.error("Database connection failed:", error);
    throw error;
  }
}

// Execute query with error handling
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug("Executed query", { text, duration, rows: result.rowCount });
    return result;
  } catch (error) {
    logger.error("Query error:", { text, error: error.message });
    throw error;
  }
}

// Get a client from the pool for transactions
async function getClient() {
  return await pool.connect();
}

// Close all connections
async function closePool() {
  await pool.end();
  logger.info("Database pool closed");
}

module.exports = {
  pool,
  query,
  getClient,
  connectDB,
  closePool,
};
