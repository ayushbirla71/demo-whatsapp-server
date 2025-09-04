const fs = require("fs");
const path = require("path");
const { query, connectDB, closePool } = require("./connection");
const logger = require("../utils/logger");

async function runMigrations() {
  try {
    logger.info("Starting database migration...");

    // Connect to database
    await connectDB();

    // Read schema file
    const schemaPath = path.join(__dirname, "schema.sql");
    const schema = fs.readFileSync(schemaPath, "utf8");

    // Split schema into individual statements, handling PostgreSQL functions
    const statements = [];
    let currentStatement = "";
    let inFunction = false;

    const lines = schema.split("\n");

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Skip empty lines and comments
      if (!trimmedLine || trimmedLine.startsWith("--")) {
        continue;
      }

      currentStatement += line + "\n";

      // Check if we're entering a function definition
      if (trimmedLine.includes("$$")) {
        inFunction = !inFunction;
      }

      // If we hit a semicolon and we're not in a function, end the statement
      if (trimmedLine.endsWith(";") && !inFunction) {
        statements.push(currentStatement.trim());
        currentStatement = "";
      }
    }

    // Add any remaining statement
    if (currentStatement.trim()) {
      statements.push(currentStatement.trim());
    }

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        logger.info(`Executing statement ${i + 1}/${statements.length}...`);
        await query(statement);
        logger.debug(
          "Executed statement:",
          statement.substring(0, 100) + "..."
        );
      } catch (error) {
        // Skip if table/extension already exists
        if (
          error.code === "42P07" ||
          error.code === "42710" ||
          error.code === "42723"
        ) {
          logger.warn(
            `Skipping existing object (${error.code}):`,
            error.message
          );
          continue;
        }
        logger.error("Failed statement:", statement);
        throw error;
      }
    }

    logger.info("Database migration completed successfully");
  } catch (error) {
    logger.error("Migration failed:", error);
    throw error;
  } finally {
    await closePool();
  }
}

// Run migration if called directly
if (require.main === module) {
  runMigrations()
    .then(() => {
      logger.info("Migration script completed");
      process.exit(0);
    })
    .catch((error) => {
      logger.error("Migration script failed:", error);
      process.exit(1);
    });
}

module.exports = { runMigrations };
