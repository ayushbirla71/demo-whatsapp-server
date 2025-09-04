const express = require('express');
const { query, validationResult } = require('express-validator');
const { query: dbQuery } = require('../database/connection');
const Message = require('../models/Message');
const Template = require('../models/Template');
const WebhookEvent = require('../models/WebhookEvent');
const logger = require('../utils/logger');

const router = express.Router();

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};

// GET /api/analytics/dashboard - Get dashboard overview
router.get('/dashboard', [
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601()
], handleValidationErrors, async (req, res) => {
  try {
    const { date_from, date_to } = req.query;
    
    // Default to last 30 days if no dates provided
    const dateFrom = date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const dateTo = date_to || new Date().toISOString();

    // Get message statistics
    const messageStats = await Message.getMessageStats(dateFrom, dateTo);
    
    // Get template statistics
    const templateStats = await Template.getTemplateStats();
    
    // Get webhook event statistics
    const webhookStats = await WebhookEvent.getEventStats();
    
    // Get top contacts by message count
    const topContactsResult = await dbQuery(
      `SELECT c.phone_number, c.name, COUNT(m.id) as message_count
       FROM contacts c
       JOIN messages m ON c.id = m.contact_id
       WHERE m.sent_at BETWEEN $1 AND $2
       GROUP BY c.id, c.phone_number, c.name
       ORDER BY message_count DESC
       LIMIT 10`,
      [dateFrom, dateTo]
    );

    // Get message volume by day
    const dailyVolumeResult = await dbQuery(
      `SELECT 
         DATE(sent_at) as date,
         COUNT(*) as total_messages,
         COUNT(CASE WHEN direction = 'outbound' THEN 1 END) as sent_messages,
         COUNT(CASE WHEN direction = 'inbound' THEN 1 END) as received_messages
       FROM messages
       WHERE sent_at BETWEEN $1 AND $2
       GROUP BY DATE(sent_at)
       ORDER BY date DESC
       LIMIT 30`,
      [dateFrom, dateTo]
    );

    // Get delivery rate
    const deliveryRateResult = await dbQuery(
      `SELECT 
         COUNT(*) as total_sent,
         COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered,
         COUNT(CASE WHEN status = 'read' THEN 1 END) as read,
         COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
       FROM messages
       WHERE direction = 'outbound' AND sent_at BETWEEN $1 AND $2`,
      [dateFrom, dateTo]
    );

    const deliveryRate = deliveryRateResult.rows[0];
    const deliveryPercentage = deliveryRate.total_sent > 0 
      ? ((deliveryRate.delivered / deliveryRate.total_sent) * 100).toFixed(2)
      : 0;
    const readPercentage = deliveryRate.total_sent > 0 
      ? ((deliveryRate.read / deliveryRate.total_sent) * 100).toFixed(2)
      : 0;

    res.json({
      success: true,
      data: {
        period: {
          from: dateFrom,
          to: dateTo
        },
        messages: {
          ...messageStats,
          delivery_rate: `${deliveryPercentage}%`,
          read_rate: `${readPercentage}%`
        },
        templates: templateStats,
        webhooks: webhookStats,
        top_contacts: topContactsResult.rows,
        daily_volume: dailyVolumeResult.rows
      }
    });
  } catch (error) {
    logger.error('Error fetching dashboard analytics:', error);
    res.status(500).json({
      error: 'Failed to fetch dashboard analytics',
      message: error.message
    });
  }
});

// GET /api/analytics/messages/volume - Get message volume analytics
router.get('/messages/volume', [
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  query('granularity').optional().isIn(['hour', 'day', 'week', 'month'])
], handleValidationErrors, async (req, res) => {
  try {
    const { date_from, date_to, granularity = 'day' } = req.query;
    
    // Default to last 30 days if no dates provided
    const dateFrom = date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const dateTo = date_to || new Date().toISOString();

    let dateFormat;
    switch (granularity) {
      case 'hour':
        dateFormat = "DATE_TRUNC('hour', sent_at)";
        break;
      case 'week':
        dateFormat = "DATE_TRUNC('week', sent_at)";
        break;
      case 'month':
        dateFormat = "DATE_TRUNC('month', sent_at)";
        break;
      default:
        dateFormat = "DATE_TRUNC('day', sent_at)";
    }

    const result = await dbQuery(
      `SELECT 
         ${dateFormat} as period,
         COUNT(*) as total_messages,
         COUNT(CASE WHEN direction = 'outbound' THEN 1 END) as sent_messages,
         COUNT(CASE WHEN direction = 'inbound' THEN 1 END) as received_messages,
         COUNT(CASE WHEN type = 'template' THEN 1 END) as template_messages,
         COUNT(CASE WHEN type = 'text' THEN 1 END) as text_messages
       FROM messages
       WHERE sent_at BETWEEN $1 AND $2
       GROUP BY ${dateFormat}
       ORDER BY period DESC`,
      [dateFrom, dateTo]
    );

    res.json({
      success: true,
      data: {
        period: {
          from: dateFrom,
          to: dateTo
        },
        granularity,
        volume_data: result.rows
      }
    });
  } catch (error) {
    logger.error('Error fetching message volume analytics:', error);
    res.status(500).json({
      error: 'Failed to fetch message volume analytics',
      message: error.message
    });
  }
});

// GET /api/analytics/templates/usage - Get template usage analytics
router.get('/templates/usage', [
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const { date_from, date_to, limit = 20 } = req.query;
    
    // Default to last 30 days if no dates provided
    const dateFrom = date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const dateTo = date_to || new Date().toISOString();

    const result = await dbQuery(
      `SELECT 
         t.name,
         t.language,
         t.category,
         t.status,
         COUNT(m.id) as usage_count,
         COUNT(CASE WHEN m.status = 'delivered' THEN 1 END) as delivered_count,
         COUNT(CASE WHEN m.status = 'read' THEN 1 END) as read_count,
         COUNT(CASE WHEN m.status = 'failed' THEN 1 END) as failed_count
       FROM message_templates t
       LEFT JOIN messages m ON t.id = m.template_id AND m.sent_at BETWEEN $1 AND $2
       GROUP BY t.id, t.name, t.language, t.category, t.status
       ORDER BY usage_count DESC
       LIMIT $3`,
      [dateFrom, dateTo, limit]
    );

    res.json({
      success: true,
      data: {
        period: {
          from: dateFrom,
          to: dateTo
        },
        template_usage: result.rows
      }
    });
  } catch (error) {
    logger.error('Error fetching template usage analytics:', error);
    res.status(500).json({
      error: 'Failed to fetch template usage analytics',
      message: error.message
    });
  }
});

// GET /api/analytics/contacts/activity - Get contact activity analytics
router.get('/contacts/activity', [
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const { date_from, date_to, limit = 20 } = req.query;
    
    // Default to last 30 days if no dates provided
    const dateFrom = date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const dateTo = date_to || new Date().toISOString();

    const result = await dbQuery(
      `SELECT 
         c.phone_number,
         c.name,
         COUNT(m.id) as total_messages,
         COUNT(CASE WHEN m.direction = 'outbound' THEN 1 END) as sent_to_contact,
         COUNT(CASE WHEN m.direction = 'inbound' THEN 1 END) as received_from_contact,
         MAX(m.sent_at) as last_message_at,
         COUNT(CASE WHEN m.status = 'read' THEN 1 END) as read_messages
       FROM contacts c
       JOIN messages m ON c.id = m.contact_id
       WHERE m.sent_at BETWEEN $1 AND $2
       GROUP BY c.id, c.phone_number, c.name
       ORDER BY total_messages DESC
       LIMIT $3`,
      [dateFrom, dateTo, limit]
    );

    res.json({
      success: true,
      data: {
        period: {
          from: dateFrom,
          to: dateTo
        },
        contact_activity: result.rows
      }
    });
  } catch (error) {
    logger.error('Error fetching contact activity analytics:', error);
    res.status(500).json({
      error: 'Failed to fetch contact activity analytics',
      message: error.message
    });
  }
});

// GET /api/analytics/delivery/rates - Get delivery rate analytics
router.get('/delivery/rates', [
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  query('granularity').optional().isIn(['day', 'week', 'month'])
], handleValidationErrors, async (req, res) => {
  try {
    const { date_from, date_to, granularity = 'day' } = req.query;
    
    // Default to last 30 days if no dates provided
    const dateFrom = date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const dateTo = date_to || new Date().toISOString();

    let dateFormat;
    switch (granularity) {
      case 'week':
        dateFormat = "DATE_TRUNC('week', sent_at)";
        break;
      case 'month':
        dateFormat = "DATE_TRUNC('month', sent_at)";
        break;
      default:
        dateFormat = "DATE_TRUNC('day', sent_at)";
    }

    const result = await dbQuery(
      `SELECT 
         ${dateFormat} as period,
         COUNT(*) as total_sent,
         COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered,
         COUNT(CASE WHEN status = 'read' THEN 1 END) as read,
         COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
         ROUND(
           (COUNT(CASE WHEN status = 'delivered' THEN 1 END)::decimal / COUNT(*)) * 100, 2
         ) as delivery_rate,
         ROUND(
           (COUNT(CASE WHEN status = 'read' THEN 1 END)::decimal / COUNT(*)) * 100, 2
         ) as read_rate
       FROM messages
       WHERE direction = 'outbound' AND sent_at BETWEEN $1 AND $2
       GROUP BY ${dateFormat}
       ORDER BY period DESC`,
      [dateFrom, dateTo]
    );

    res.json({
      success: true,
      data: {
        period: {
          from: dateFrom,
          to: dateTo
        },
        granularity,
        delivery_rates: result.rows
      }
    });
  } catch (error) {
    logger.error('Error fetching delivery rate analytics:', error);
    res.status(500).json({
      error: 'Failed to fetch delivery rate analytics',
      message: error.message
    });
  }
});

module.exports = router;
