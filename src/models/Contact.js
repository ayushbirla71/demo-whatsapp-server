const { query } = require('../database/connection');
const logger = require('../utils/logger');

class Contact {
  static async create(contactData) {
    const { phone_number, name, profile_name, is_business = false } = contactData;
    
    try {
      const result = await query(
        `INSERT INTO contacts (phone_number, name, profile_name, is_business)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [phone_number, name, profile_name, is_business]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error creating contact:', error);
      throw error;
    }
  }

  static async findByPhoneNumber(phoneNumber) {
    try {
      const result = await query(
        'SELECT * FROM contacts WHERE phone_number = $1',
        [phoneNumber]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding contact by phone number:', error);
      throw error;
    }
  }

  static async findOrCreate(contactData) {
    try {
      let contact = await this.findByPhoneNumber(contactData.phone_number);
      
      if (!contact) {
        contact = await this.create(contactData);
      } else if (contactData.name || contactData.profile_name) {
        // Update contact info if provided
        contact = await this.update(contact.id, {
          name: contactData.name || contact.name,
          profile_name: contactData.profile_name || contact.profile_name
        });
      }
      
      return contact;
    } catch (error) {
      logger.error('Error in findOrCreate contact:', error);
      throw error;
    }
  }

  static async update(id, updateData) {
    const { name, profile_name, is_business } = updateData;
    
    try {
      const result = await query(
        `UPDATE contacts 
         SET name = COALESCE($2, name),
             profile_name = COALESCE($3, profile_name),
             is_business = COALESCE($4, is_business),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id, name, profile_name, is_business]
      );
      
      return result.rows[0];
    } catch (error) {
      logger.error('Error updating contact:', error);
      throw error;
    }
  }

  static async findById(id) {
    try {
      const result = await query(
        'SELECT * FROM contacts WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error finding contact by ID:', error);
      throw error;
    }
  }

  static async getAll(limit = 50, offset = 0) {
    try {
      const result = await query(
        `SELECT * FROM contacts 
         ORDER BY created_at DESC 
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      
      return result.rows;
    } catch (error) {
      logger.error('Error getting all contacts:', error);
      throw error;
    }
  }

  static async delete(id) {
    try {
      const result = await query(
        'DELETE FROM contacts WHERE id = $1 RETURNING *',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Error deleting contact:', error);
      throw error;
    }
  }
}

module.exports = Contact;
