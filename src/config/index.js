require('dotenv').config();

const config = {
  // Server Configuration
  server: {
    port: parseInt(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    corsEnabled: process.env.CORS_ENABLED === 'true'
  },

  // Database Configuration
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    name: process.env.DB_NAME || 'whatsapp_business',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS) || 20,
    idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT) || 30000,
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT) || 2000
  },

  // WhatsApp Business API Configuration
  whatsapp: {
    apiUrl: process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v18.0',
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,
    webhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
    webhookUrl: process.env.WHATSAPP_WEBHOOK_URL
  },

  // Security Configuration
  security: {
    jwtSecret: process.env.JWT_SECRET,
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    apiKeySecret: process.env.API_KEY_SECRET
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/combined.log',
    maxSize: parseInt(process.env.LOG_MAX_SIZE) || 5242880,
    maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5
  },

  // Rate Limiting Configuration
  rateLimiting: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    messageWindowMs: parseInt(process.env.MESSAGE_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
    messageMaxRequests: parseInt(process.env.MESSAGE_RATE_LIMIT_MAX_REQUESTS) || 10
  },

  // File Upload Configuration
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760,
    uploadPath: process.env.UPLOAD_PATH || 'uploads/',
    allowedFileTypes: process.env.ALLOWED_FILE_TYPES?.split(',') || [
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/pdf',
      'text/plain'
    ]
  },

  // Cache Configuration (Redis)
  cache: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB) || 0,
    ttl: parseInt(process.env.CACHE_TTL) || 3600
  },

  // Email Configuration
  email: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM || 'noreply@yourdomain.com'
  },

  // Monitoring & Health Checks
  monitoring: {
    healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
    webhookRetryAttempts: parseInt(process.env.WEBHOOK_RETRY_ATTEMPTS) || 3,
    webhookRetryDelay: parseInt(process.env.WEBHOOK_RETRY_DELAY) || 5000
  },

  // Development & Debug Settings
  development: {
    debugMode: process.env.DEBUG_MODE === 'true',
    mockWhatsappApi: process.env.MOCK_WHATSAPP_API === 'true',
    enableApiDocs: process.env.ENABLE_API_DOCS === 'true'
  }
};

// Validation function to check required environment variables
function validateConfig() {
  const requiredVars = [
    'DB_USER',
    'DB_PASSWORD',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'WHATSAPP_BUSINESS_ACCOUNT_ID',
    'WHATSAPP_WEBHOOK_VERIFY_TOKEN',
    'JWT_SECRET'
  ];

  const missingVars = requiredVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
  }

  // Validate JWT secret length
  if (config.security.jwtSecret && config.security.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }

  return true;
}

// Helper function to check if running in production
function isProduction() {
  return config.server.nodeEnv === 'production';
}

// Helper function to check if running in development
function isDevelopment() {
  return config.server.nodeEnv === 'development';
}

// Helper function to get database URL for external tools
function getDatabaseUrl() {
  const { host, port, name, user, password } = config.database;
  return `postgresql://${user}:${password}@${host}:${port}/${name}`;
}

module.exports = {
  ...config,
  validateConfig,
  isProduction,
  isDevelopment,
  getDatabaseUrl
};
