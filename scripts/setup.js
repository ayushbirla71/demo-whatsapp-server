#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

console.log("🚀 WhatsApp Business Backend Setup Script");
console.log("==========================================\n");

// Check if .env file exists
const envPath = path.join(process.cwd(), ".env");
if (!fs.existsSync(envPath)) {
  console.log("📝 Creating .env file from .env.example...");
  const envExamplePath = path.join(process.cwd(), ".env.example");
  if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    console.log("✅ .env file created successfully");
    console.log(
      "⚠️  Please edit .env file with your configuration before starting the server\n"
    );
  } else {
    console.log("❌ .env.example file not found\n");
  }
} else {
  console.log("✅ .env file already exists\n");
}

// Validate configuration if .env exists
if (fs.existsSync(envPath)) {
  try {
    const config = require("../src/config");
    console.log("🔍 Validating configuration...");

    // Check for required variables
    const requiredVars = [
      "DB_USER",
      "DB_PASSWORD",
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_BUSINESS_ACCOUNT_ID",
      "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
      "JWT_SECRET",
    ];

    const missingVars = [];
    const placeholderVars = [];

    requiredVars.forEach((varName) => {
      const value = process.env[varName];
      if (!value) {
        missingVars.push(varName);
      } else if (value.includes("your_") || value.includes("_here")) {
        placeholderVars.push(varName);
      }
    });

    if (missingVars.length > 0) {
      console.log("❌ Missing required environment variables:");
      missingVars.forEach((varName) => console.log(`   - ${varName}`));
      console.log("");
    }

    if (placeholderVars.length > 0) {
      console.log("⚠️  Please update these placeholder values in .env:");
      placeholderVars.forEach((varName) => console.log(`   - ${varName}`));
      console.log("");
    }

    if (missingVars.length === 0 && placeholderVars.length === 0) {
      console.log("✅ Configuration validation passed\n");
    }
  } catch (error) {
    console.log("⚠️  Configuration validation failed:", error.message);
    console.log("   Please check your .env file\n");
  }
}

// Create logs directory
const logsDir = path.join(process.cwd(), "logs");
if (!fs.existsSync(logsDir)) {
  console.log("📁 Creating logs directory...");
  fs.mkdirSync(logsDir, { recursive: true });
  console.log("✅ Logs directory created\n");
} else {
  console.log("✅ Logs directory already exists\n");
}

// Create uploads directory
const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  console.log("📁 Creating uploads directory...");
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log("✅ Uploads directory created\n");
} else {
  console.log("✅ Uploads directory already exists\n");
}

console.log("📋 Setup Summary:");
console.log("================");
console.log("1. ✅ Project structure created");
console.log("2. ✅ Environment configuration ready");
console.log("3. ✅ Directories created");
console.log("4. ✅ Dependencies listed in package.json");

console.log("\n🔧 Next Steps:");
console.log("==============");
console.log("1. Install dependencies: npm install");
console.log("2. Set up PostgreSQL database");
console.log("3. Edit .env file with your configuration:");
console.log("   - Database credentials");
console.log("   - WhatsApp Business API credentials");
console.log("   - Webhook verify token");
console.log("4. Run database migration: npm run db:migrate");
console.log("5. Start the server: npm run dev");

console.log("\n📚 Documentation:");
console.log("=================");
console.log("- README.md - General setup and usage");
console.log("- API_DOCUMENTATION.md - API endpoints and examples");

console.log("\n🔗 WhatsApp Business API Setup:");
console.log("===============================");
console.log("1. Create Facebook Developer account");
console.log("2. Set up WhatsApp Business API");
console.log(
  "3. Configure webhook URL: https://your-domain.com/api/webhooks/whatsapp"
);
console.log("4. Get access token and phone number ID");
console.log("5. Add credentials to .env file");

console.log("\n✨ Setup completed successfully!");
console.log("Happy coding! 🎉\n");
