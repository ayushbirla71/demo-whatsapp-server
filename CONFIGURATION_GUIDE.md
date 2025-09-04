# WhatsApp Business Backend Configuration Guide

This guide explains how to configure your WhatsApp Business backend with all the necessary environment variables.

## 📋 Quick Setup Checklist

1. ✅ Copy `.env.example` to `.env`
2. ✅ Set up PostgreSQL database
3. ✅ Get WhatsApp Business API credentials
4. ✅ Configure environment variables
5. ✅ Run database migration
6. ✅ Start the server

## 🔧 Environment Variables

### Required Variables (Must be configured)

#### Database Configuration
```env
DB_USER=whatsapp_user                    # PostgreSQL username
DB_PASSWORD=your_secure_password         # PostgreSQL password
DB_NAME=whatsapp_business               # Database name
```

#### WhatsApp Business API
```env
WHATSAPP_ACCESS_TOKEN=EAAxxxxx...        # Permanent access token from Facebook
WHATSAPP_PHONE_NUMBER_ID=123456789       # Phone number ID from WhatsApp Business
WHATSAPP_BUSINESS_ACCOUNT_ID=123456789   # Business account ID
WHATSAPP_WEBHOOK_VERIFY_TOKEN=my_token   # Custom token for webhook verification
```

#### Security
```env
JWT_SECRET=your_32_character_secret_key  # Must be at least 32 characters
```

### Optional Variables (Have defaults)

#### Server Configuration
```env
PORT=3000                               # Server port (default: 3000)
NODE_ENV=development                    # Environment (development/production)
ALLOWED_ORIGINS=http://localhost:3000   # CORS allowed origins
```

#### Database Advanced
```env
DB_HOST=localhost                       # Database host (default: localhost)
DB_PORT=5432                           # Database port (default: 5432)
DB_SSL=false                           # Enable SSL (default: false)
DB_MAX_CONNECTIONS=20                  # Max pool connections (default: 20)
```

#### Rate Limiting
```env
RATE_LIMIT_WINDOW_MS=900000            # General rate limit window (default: 15 min)
RATE_LIMIT_MAX_REQUESTS=100            # Max requests per window (default: 100)
MESSAGE_RATE_LIMIT_WINDOW_MS=60000     # Message rate limit window (default: 1 min)
MESSAGE_RATE_LIMIT_MAX_REQUESTS=10     # Max messages per window (default: 10)
```

#### Logging
```env
LOG_LEVEL=info                         # Log level (debug/info/warn/error)
LOG_MAX_SIZE=5242880                   # Max log file size (default: 5MB)
LOG_MAX_FILES=5                        # Max log files to keep (default: 5)
```

## 🔑 Getting WhatsApp Business API Credentials

### Step 1: Facebook Developer Account
1. Go to [Facebook Developers](https://developers.facebook.com/)
2. Create a new app or use existing one
3. Add "WhatsApp Business API" product

### Step 2: Get Access Token
1. In your app dashboard, go to WhatsApp > Getting Started
2. Generate a permanent access token
3. Copy the token to `WHATSAPP_ACCESS_TOKEN`

### Step 3: Get Phone Number ID
1. In WhatsApp > Getting Started
2. Find your test phone number
3. Copy the Phone Number ID to `WHATSAPP_PHONE_NUMBER_ID`

### Step 4: Get Business Account ID
1. In WhatsApp > Getting Started
2. Find your WhatsApp Business Account ID
3. Copy to `WHATSAPP_BUSINESS_ACCOUNT_ID`

### Step 5: Set Webhook
1. In WhatsApp > Configuration
2. Set webhook URL: `https://your-domain.com/api/webhooks/whatsapp`
3. Set verify token (same as `WHATSAPP_WEBHOOK_VERIFY_TOKEN`)
4. Subscribe to `messages` field

## 🗃️ Database Setup

### Local PostgreSQL Setup

#### Install PostgreSQL
```bash
# Ubuntu/Debian
sudo apt install postgresql postgresql-contrib

# macOS
brew install postgresql

# Windows
# Download from https://www.postgresql.org/download/windows/
```

#### Create Database and User
```bash
# Connect to PostgreSQL
sudo -u postgres psql

# Create database and user
CREATE DATABASE whatsapp_business;
CREATE USER whatsapp_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE whatsapp_business TO whatsapp_user;
\q
```

#### Update .env file
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=whatsapp_business
DB_USER=whatsapp_user
DB_PASSWORD=your_secure_password
DB_SSL=false
```

### Production Database (AWS RDS Example)
```env
DB_HOST=your-rds-endpoint.amazonaws.com
DB_PORT=5432
DB_NAME=whatsapp_business
DB_USER=your_username
DB_PASSWORD=your_password
DB_SSL=true
```

## 🔒 Security Configuration

### JWT Secret
Generate a secure JWT secret (minimum 32 characters):
```bash
# Generate random string
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Webhook Verify Token
Create a unique token for webhook verification:
```bash
# Generate random token
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
```

## 🚀 Environment-Specific Configurations

### Development (.env)
```env
NODE_ENV=development
PORT=3000
LOG_LEVEL=debug
DEBUG_MODE=true
MOCK_WHATSAPP_API=false
DB_SSL=false
```

### Production (.env.production)
```env
NODE_ENV=production
PORT=3000
LOG_LEVEL=info
DEBUG_MODE=false
MOCK_WHATSAPP_API=false
DB_SSL=true
ALLOWED_ORIGINS=https://your-frontend-domain.com
```

### Testing (.env.test)
```env
NODE_ENV=test
DB_NAME=whatsapp_business_test
LOG_LEVEL=error
MOCK_WHATSAPP_API=true
```

## 🔍 Configuration Validation

Run the setup script to validate your configuration:
```bash
npm run setup
```

This will check:
- ✅ Required environment variables are set
- ✅ No placeholder values remain
- ✅ JWT secret is long enough
- ✅ Database connection can be established

## 🐛 Troubleshooting

### Common Issues

#### Database Connection Failed
```
Error: password authentication failed for user "whatsapp_user"
```
**Solution**: Check DB_USER and DB_PASSWORD in .env file

#### WhatsApp API Authentication Failed
```
Error: Invalid access token
```
**Solution**: Verify WHATSAPP_ACCESS_TOKEN is correct and not expired

#### Webhook Verification Failed
```
Error: Webhook verification failed
```
**Solution**: Ensure WHATSAPP_WEBHOOK_VERIFY_TOKEN matches Facebook configuration

#### JWT Secret Too Short
```
Error: JWT_SECRET must be at least 32 characters long
```
**Solution**: Generate a longer JWT secret using the command above

### Debug Mode
Enable debug mode for detailed logging:
```env
DEBUG_MODE=true
LOG_LEVEL=debug
```

### Mock Mode
For testing without actual WhatsApp API calls:
```env
MOCK_WHATSAPP_API=true
```

## 📊 Monitoring Configuration

### Health Checks
```env
HEALTH_CHECK_INTERVAL=30000           # Health check interval (30 seconds)
```

### Webhook Retry
```env
WEBHOOK_RETRY_ATTEMPTS=3              # Number of retry attempts
WEBHOOK_RETRY_DELAY=5000              # Delay between retries (5 seconds)
```

## 📧 Optional: Email Notifications

Configure SMTP for error notifications:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password
SMTP_FROM=noreply@yourdomain.com
```

## 🔄 Configuration Updates

### Updating Configuration
1. Edit `.env` file
2. Restart the server: `npm restart` or `pm2 restart whatsapp-api`
3. Check logs for any configuration errors

### Environment Variable Priority
1. System environment variables (highest priority)
2. `.env` file
3. Default values in code (lowest priority)

## 📝 Configuration Template

Here's a complete `.env` template with all options:

```env
# ==============================================
# WhatsApp Business Backend Configuration
# ==============================================

# Server Configuration
PORT=3000
NODE_ENV=development
ALLOWED_ORIGINS=http://localhost:3000

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=whatsapp_business
DB_USER=whatsapp_user
DB_PASSWORD=your_secure_password
DB_SSL=false

# WhatsApp Business API Configuration
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your_webhook_token

# Security
JWT_SECRET=your_32_character_secret_key

# Optional: Advanced Configuration
LOG_LEVEL=info
RATE_LIMIT_MAX_REQUESTS=100
MESSAGE_RATE_LIMIT_MAX_REQUESTS=10
DEBUG_MODE=false
```

Save this as your `.env` file and update the values according to your setup!
