const { query } = require('../database/connection');
const logger = require('../utils/logger');

class WebhookEvent {
  static async create(eventData) {
    const {
      event_type,
      whatsapp_message_id,
      contact_phone,
      payload
    } = eventData;
    
    try {
      const result = await query(
        `INSERT INTO webhook_events (event_type, whatsapp_message_id, contact_phone, payload)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [event_type, whatsapp_message_id, contact_phone, JSON.stringify(payload)]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error creating webhook event:', error);
      throw error;
    }
  }

  static async findById(id) {
    try {
      const result = await query(
        'SELECT * FROM webhook_events WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding webhook event by ID:', error);
      throw error;
    }
  }

  static async markAsProcessed(id) {
    try {
      const result = await query(
        `UPDATE webhook_events 
         SET processed = true, processed_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error marking webhook event as processed:', error);
      throw error;
    }
  }

  static async getUnprocessed(limit = 100) {
    try {
      const result = await query(
        `SELECT * FROM webhook_events 
         WHERE processed = false
         ORDER BY created_at ASC
         LIMIT $1`,
        [limit]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Error getting unprocessed webhook events:', error);
      throw error;
    }
  }

  static async getAll(filters = {}, limit = 50, offset = 0) {
    try {
      let whereClause = '';
      let params = [];
      let paramCount = 0;

      // Build WHERE clause based on filters
      if (filters.event_type) {
        whereClause += ` AND event_type = $${++paramCount}`;
        params.push(filters.event_type);
      }
      
      if (filters.processed !== undefined) {
        whereClause += ` AND processed = $${++paramCount}`;
        params.push(filters.processed);
      }
      
      if (filters.contact_phone) {
        whereClause += ` AND contact_phone = $${++paramCount}`;
        params.push(filters.contact_phone);
      }
      
      if (filters.date_from) {
        whereClause += ` AND created_at >= $${++paramCount}`;
        params.push(filters.date_from);
      }
      
      if (filters.date_to) {
        whereClause += ` AND created_at <= $${++paramCount}`;
        params.push(filters.date_to);
      }

      // Remove leading AND
      if (whereClause) {
        whereClause = 'WHERE' + whereClause.substring(4);
      }

      params.push(limit, offset);
      
      const result = await query(
        `SELECT * FROM webhook_events 
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${++paramCount} OFFSET $${++paramCount}`,
        params
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Error getting all webhook events:', error);
      throw error;
    }
  }

  static async getEventStats() {
    try {
      const result = await query(
        `SELECT 
          COUNT(*) as total_events,
          COUNT(CASE WHEN processed = true THEN 1 END) as processed_events,
          COUNT(CASE WHEN processed = false THEN 1 END) as unprocessed_events,
          COUNT(CASE WHEN event_type = 'message_status' THEN 1 END) as status_events,
          COUNT(CASE WHEN event_type = 'message_received' THEN 1 END) as received_events
         FROM webhook_events`
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error getting webhook event stats:', error);
      throw error;
    }
  }

  static async deleteOldEvents(daysOld = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);
      
      const result = await query(
        'DELETE FROM webhook_events WHERE created_at < $1 AND processed = true RETURNING COUNT(*)',
        [cutoffDate]
      );
      
      return result.rowCount;
    } catch (error) {
      logger.error('Error deleting old webhook events:', error);
      throw error;
    }
  }
}

module.exports = WebhookEvent;
