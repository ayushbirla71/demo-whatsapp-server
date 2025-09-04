const fs = require('fs');
const path = require('path');
const { query, connectDB, closePool } = require('./connection');
const logger = require('../utils/logger');

async function updateEnum() {
  try {
    logger.info('Updating message_status enum...');
    
    // Connect to database
    await connectDB();
    
    // Read the alter script
    const alterPath = path.join(__dirname, 'add-received-status.sql');
    const alterScript = fs.readFileSync(alterPath, 'utf8');
    
    // Execute the alter script
    await query(alterScript);
    
    logger.info('Successfully added "received" status to message_status enum');
    
  } catch (error) {
    logger.error('Failed to update enum:', error);
    throw error;
  } finally {
    await closePool();
  }
}

// Run update if called directly
if (require.main === module) {
  updateEnum()
    .then(() => {
      logger.info('Enum update completed');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Enum update failed:', error);
      process.exit(1);
    });
}

module.exports = { updateEnum };
