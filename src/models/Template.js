const { query } = require('../database/connection');
const logger = require('../utils/logger');

class Template {
  static async create(templateData) {
    const {
      name,
      language = 'en',
      category,
      status = 'pending',
      components,
      whatsapp_template_id
    } = templateData;
    
    try {
      const result = await query(
        `INSERT INTO message_templates (name, language, category, status, components, whatsapp_template_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [name, language, category, status, JSON.stringify(components), whatsapp_template_id]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error creating template:', error);
      throw error;
    }
  }

  static async findByName(name, language = 'en') {
    try {
      const result = await query(
        'SELECT * FROM message_templates WHERE name = $1 AND language = $2',
        [name, language]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding template by name:', error);
      throw error;
    }
  }

  static async findById(id) {
    try {
      const result = await query(
        'SELECT * FROM message_templates WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding template by ID:', error);
      throw error;
    }
  }

  static async findByWhatsAppId(whatsappTemplateId) {
    try {
      const result = await query(
        'SELECT * FROM message_templates WHERE whatsapp_template_id = $1',
        [whatsappTemplateId]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding template by WhatsApp ID:', error);
      throw error;
    }
  }

  static async getAll(filters = {}, limit = 50, offset = 0) {
    try {
      let whereClause = '';
      let params = [];
      let paramCount = 0;

      // Build WHERE clause based on filters
      if (filters.status) {
        whereClause += ` AND status = $${++paramCount}`;
        params.push(filters.status);
      }
      
      if (filters.category) {
        whereClause += ` AND category = $${++paramCount}`;
        params.push(filters.category);
      }
      
      if (filters.language) {
        whereClause += ` AND language = $${++paramCount}`;
        params.push(filters.language);
      }
      
      if (filters.search) {
        whereClause += ` AND name ILIKE $${++paramCount}`;
        params.push(`%${filters.search}%`);
      }

      // Remove leading AND
      if (whereClause) {
        whereClause = 'WHERE' + whereClause.substring(4);
      }

      params.push(limit, offset);
      
      const result = await query(
        `SELECT * FROM message_templates 
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${++paramCount} OFFSET $${++paramCount}`,
        params
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Error getting all templates:', error);
      throw error;
    }
  }

  static async update(id, updateData) {
    const { name, language, category, status, components, whatsapp_template_id } = updateData;
    
    try {
      const result = await query(
        `UPDATE message_templates 
         SET name = COALESCE($2, name),
             language = COALESCE($3, language),
             category = COALESCE($4, category),
             status = COALESCE($5, status),
             components = COALESCE($6, components),
             whatsapp_template_id = COALESCE($7, whatsapp_template_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id, name, language, category, status, 
         components ? JSON.stringify(components) : null, whatsapp_template_id]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error updating template:', error);
      throw error;
    }
  }

  static async updateStatus(id, status) {
    try {
      const result = await query(
        `UPDATE message_templates 
         SET status = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id, status]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error updating template status:', error);
      throw error;
    }
  }

  static async delete(id) {
    try {
      const result = await query(
        'DELETE FROM message_templates WHERE id = $1 RETURNING *',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error deleting template:', error);
      throw error;
    }
  }

  static async getApprovedTemplates(language = null) {
    try {
      let queryText = 'SELECT * FROM message_templates WHERE status = $1';
      let params = ['approved'];
      
      if (language) {
        queryText += ' AND language = $2';
        params.push(language);
      }
      
      queryText += ' ORDER BY name ASC';
      
      const result = await query(queryText, params);
      return result.rows;
    } catch (error) {
      logger.error('Error getting approved templates:', error);
      throw error;
    }
  }

  static async getTemplateStats() {
    try {
      const result = await query(
        `SELECT 
          COUNT(*) as total_templates,
          COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_templates,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_templates,
          COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_templates,
          COUNT(CASE WHEN status = 'disabled' THEN 1 END) as disabled_templates
         FROM message_templates`
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error getting template stats:', error);
      throw error;
    }
  }

  static validateTemplateComponents(components) {
    if (!Array.isArray(components)) {
      throw new Error('Components must be an array');
    }

    for (const component of components) {
      if (!component.type) {
        throw new Error('Each component must have a type');
      }

      // Validate component types
      const validTypes = ['HEADER', 'BODY', 'FOOTER', 'BUTTONS'];
      if (!validTypes.includes(component.type)) {
        throw new Error(`Invalid component type: ${component.type}`);
      }

      // Validate required fields based on component type
      if (component.type === 'BODY' && !component.text) {
        throw new Error('BODY component must have text');
      }

      if (component.type === 'BUTTONS' && !Array.isArray(component.buttons)) {
        throw new Error('BUTTONS component must have buttons array');
      }
    }

    return true;
  }
}

module.exports = Template;
