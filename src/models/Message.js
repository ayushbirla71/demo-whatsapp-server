const { query } = require("../database/connection");
const logger = require("../utils/logger");

class Message {
  static async create(messageData) {
    const {
      whatsapp_message_id,
      contact_id,
      template_id,
      type,
      status = "sent",
      direction,
      content,
      template_data,
      error_message,
    } = messageData;

    try {
      const result = await query(
        `INSERT INTO messages (
          whatsapp_message_id, contact_id, template_id, type, status, 
          direction, content, template_data, error_message
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          whatsapp_message_id,
          contact_id,
          template_id,
          type,
          status,
          direction,
          JSON.stringify(content),
          JSON.stringify(template_data),
          error_message,
        ]
      );

      return result.rows[0];
    } catch (error) {
      logger.error("Error creating message:", error);
      throw error;
    }
  }

  static async findByWhatsAppId(whatsappMessageId) {
    try {
      const result = await query(
        `SELECT m.*, c.phone_number, c.name as contact_name, t.name as template_name
         FROM messages m
         LEFT JOIN contacts c ON m.contact_id = c.id
         LEFT JOIN message_templates t ON m.template_id = t.id
         WHERE m.whatsapp_message_id = $1`,
        [whatsappMessageId]
      );

      return result.rows[0] || null;
    } catch (error) {
      logger.error("Error finding message by WhatsApp ID:", error);
      throw error;
    }
  }

  static async updateStatus(whatsappMessageId, status, timestamp = null) {
    try {
      let updateQuery =
        "UPDATE messages SET status = $1, updated_at = CURRENT_TIMESTAMP";
      let params = [status];
      let paramIndex = 2;

      // Update specific timestamp based on status
      if (status === "delivered" && timestamp) {
        updateQuery += `, delivered_at = $${paramIndex}`;
        params.push(timestamp);
        paramIndex++;
      } else if (status === "read" && timestamp) {
        updateQuery += `, read_at = $${paramIndex}`;
        params.push(timestamp);
        paramIndex++;
      }

      // Add WHERE clause with correct parameter index
      updateQuery += ` WHERE whatsapp_message_id = $${paramIndex} RETURNING *`;
      params.push(whatsappMessageId);

      const result = await query(updateQuery, params);
      return result.rows[0] || null;
    } catch (error) {
      logger.error("Error updating message status:", error);
      throw error;
    }
  }

  static async findById(id) {
    try {
      const result = await query(
        `SELECT m.*, c.phone_number, c.name as contact_name, t.name as template_name
         FROM messages m
         LEFT JOIN contacts c ON m.contact_id = c.id
         LEFT JOIN message_templates t ON m.template_id = t.id
         WHERE m.id = $1`,
        [id]
      );

      return result.rows[0] || null;
    } catch (error) {
      logger.error("Error finding message by ID:", error);
      throw error;
    }
  }

  static async getByContact(contactId, limit = 50, offset = 0) {
    try {
      const result = await query(
        `SELECT m.*, t.name as template_name
         FROM messages m
         LEFT JOIN message_templates t ON m.template_id = t.id
         WHERE m.contact_id = $1
         ORDER BY m.sent_at DESC
         LIMIT $2 OFFSET $3`,
        [contactId, limit, offset]
      );

      return result.rows;
    } catch (error) {
      logger.error("Error getting messages by contact:", error);
      throw error;
    }
  }

  static async getAll(filters = {}, limit = 50, offset = 0) {
    try {
      let whereClause = "";
      let params = [];
      let paramCount = 0;

      // Build WHERE clause based on filters
      if (filters.status) {
        whereClause += ` AND m.status = $${++paramCount}`;
        params.push(filters.status);
      }

      if (filters.direction) {
        whereClause += ` AND m.direction = $${++paramCount}`;
        params.push(filters.direction);
      }

      if (filters.type) {
        whereClause += ` AND m.type = $${++paramCount}`;
        params.push(filters.type);
      }

      if (filters.contact_phone) {
        whereClause += ` AND c.phone_number = $${++paramCount}`;
        params.push(filters.contact_phone);
      }

      if (filters.date_from) {
        whereClause += ` AND m.sent_at >= $${++paramCount}`;
        params.push(filters.date_from);
      }

      if (filters.date_to) {
        whereClause += ` AND m.sent_at <= $${++paramCount}`;
        params.push(filters.date_to);
      }

      // Remove leading AND
      if (whereClause) {
        whereClause = "WHERE" + whereClause.substring(4);
      }

      params.push(limit, offset);

      const result = await query(
        `SELECT m.*, c.phone_number, c.name as contact_name, t.name as template_name
         FROM messages m
         LEFT JOIN contacts c ON m.contact_id = c.id
         LEFT JOIN message_templates t ON m.template_id = t.id
         ${whereClause}
         ORDER BY m.sent_at DESC
         LIMIT $${++paramCount} OFFSET $${++paramCount}`,
        params
      );

      return result.rows;
    } catch (error) {
      logger.error("Error getting all messages:", error);
      throw error;
    }
  }

  static async getMessageStats(dateFrom, dateTo) {
    try {
      const result = await query(
        `SELECT 
          COUNT(*) as total_messages,
          COUNT(CASE WHEN direction = 'outbound' THEN 1 END) as sent_messages,
          COUNT(CASE WHEN direction = 'inbound' THEN 1 END) as received_messages,
          COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered_messages,
          COUNT(CASE WHEN status = 'read' THEN 1 END) as read_messages,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_messages
         FROM messages
         WHERE sent_at BETWEEN $1 AND $2`,
        [dateFrom, dateTo]
      );

      return result.rows[0];
    } catch (error) {
      logger.error("Error getting message stats:", error);
      throw error;
    }
  }
}

module.exports = Message;
