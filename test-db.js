// Quick test to check database connection and enum values
require('dotenv').config();
const { query, connectDB, closePool } = require('./src/database/connection');

async function testDatabase() {
  try {
    console.log('Testing database connection...');
    await connectDB();
    
    // Check if 'received' status exists in enum
    console.log('Checking message_status enum values...');
    const enumResult = await query(`
      SELECT unnest(enum_range(NULL::message_status)) as status_value;
    `);
    
    console.log('Available status values:');
    enumResult.rows.forEach(row => {
      console.log('  -', row.status_value);
    });
    
    // Test the updateStatus method
    console.log('\nTesting updateStatus query construction...');
    
    // Simulate the query that was failing
    const status = 'read';
    const timestamp = new Date();
    const whatsappMessageId = 'test_message_id';
    
    let updateQuery = 'UPDATE messages SET status = $1, updated_at = CURRENT_TIMESTAMP';
    let params = [status];
    let paramIndex = 2;
    
    if (status === 'delivered' && timestamp) {
      updateQuery += `, delivered_at = $${paramIndex}`;
      params.push(timestamp);
      paramIndex++;
    } else if (status === 'read' && timestamp) {
      updateQuery += `, read_at = $${paramIndex}`;
      params.push(timestamp);
      paramIndex++;
    }
    
    updateQuery += ` WHERE whatsapp_message_id = $${paramIndex} RETURNING *`;
    params.push(whatsappMessageId);
    
    console.log('Generated query:', updateQuery);
    console.log('Parameters:', params);
    console.log('Parameter types:', params.map(p => typeof p));
    
  } catch (error) {
    console.error('Test failed:', error.message);
  } finally {
    await closePool();
  }
}

testDatabase();
