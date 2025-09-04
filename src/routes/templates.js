const express = require('express');
const { body, query, param, validationResult } = require('express-validator');
const Template = require('../models/Template');
const whatsappClient = require('../services/whatsappClient');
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

// GET /api/templates - Get all templates with filtering
router.get('/', [
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'disabled']),
  query('category').optional().isString(),
  query('language').optional().isString(),
  query('search').optional().isString(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('offset').optional().isInt({ min: 0 }).toInt()
], handleValidationErrors, async (req, res) => {
  try {
    const { status, category, language, search, limit = 50, offset = 0 } = req.query;
    
    const filters = {};
    if (status) filters.status = status;
    if (category) filters.category = category;
    if (language) filters.language = language;
    if (search) filters.search = search;

    const templates = await Template.getAll(filters, limit, offset);
    
    res.json({
      success: true,
      data: templates,
      pagination: {
        limit,
        offset,
        count: templates.length
      }
    });
  } catch (error) {
    logger.error('Error fetching templates:', error);
    res.status(500).json({
      error: 'Failed to fetch templates',
      message: error.message
    });
  }
});

// GET /api/templates/approved - Get only approved templates
router.get('/approved', [
  query('language').optional().isString()
], handleValidationErrors, async (req, res) => {
  try {
    const { language } = req.query;
    const templates = await Template.getApprovedTemplates(language);
    
    res.json({
      success: true,
      data: templates
    });
  } catch (error) {
    logger.error('Error fetching approved templates:', error);
    res.status(500).json({
      error: 'Failed to fetch approved templates',
      message: error.message
    });
  }
});

// GET /api/templates/stats - Get template statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await Template.getTemplateStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error fetching template stats:', error);
    res.status(500).json({
      error: 'Failed to fetch template statistics',
      message: error.message
    });
  }
});

// GET /api/templates/sync - Sync templates from WhatsApp Business API
router.get('/sync', async (req, res) => {
  try {
    const whatsappTemplates = await whatsappClient.getMessageTemplates();
    
    if (!whatsappTemplates.data) {
      return res.status(400).json({
        error: 'No templates found in WhatsApp Business API'
      });
    }

    const syncResults = {
      created: 0,
      updated: 0,
      errors: []
    };

    for (const template of whatsappTemplates.data) {
      try {
        const existingTemplate = await Template.findByWhatsAppId(template.id);
        
        const templateData = {
          name: template.name,
          language: template.language,
          category: template.category,
          status: template.status.toLowerCase(),
          components: template.components,
          whatsapp_template_id: template.id
        };

        if (existingTemplate) {
          await Template.update(existingTemplate.id, templateData);
          syncResults.updated++;
        } else {
          await Template.create(templateData);
          syncResults.created++;
        }
      } catch (error) {
        logger.error(`Error syncing template ${template.name}:`, error);
        syncResults.errors.push({
          template: template.name,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      message: 'Templates synced successfully',
      data: syncResults
    });
  } catch (error) {
    logger.error('Error syncing templates:', error);
    res.status(500).json({
      error: 'Failed to sync templates',
      message: error.message
    });
  }
});

// GET /api/templates/:id - Get template by ID
router.get('/:id', [
  param('id').isUUID()
], handleValidationErrors, async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    
    if (!template) {
      return res.status(404).json({
        error: 'Template not found'
      });
    }

    res.json({
      success: true,
      data: template
    });
  } catch (error) {
    logger.error('Error fetching template:', error);
    res.status(500).json({
      error: 'Failed to fetch template',
      message: error.message
    });
  }
});

// POST /api/templates - Create new template
router.post('/', [
  body('name').isString().isLength({ min: 1, max: 255 }),
  body('language').optional().isString().isLength({ min: 2, max: 10 }),
  body('category').isString().isIn(['AUTHENTICATION', 'MARKETING', 'UTILITY']),
  body('components').isArray().notEmpty()
], handleValidationErrors, async (req, res) => {
  try {
    const { name, language = 'en', category, components } = req.body;
    
    // Validate components
    Template.validateTemplateComponents(components);
    
    // Check if template already exists
    const existingTemplate = await Template.findByName(name, language);
    if (existingTemplate) {
      return res.status(409).json({
        error: 'Template with this name and language already exists'
      });
    }

    // Create template in WhatsApp Business API first
    const whatsappTemplate = await whatsappClient.createTemplate({
      name,
      language,
      category,
      components
    });

    // Create template in database
    const template = await Template.create({
      name,
      language,
      category,
      components,
      whatsapp_template_id: whatsappTemplate.id,
      status: 'pending'
    });

    res.status(201).json({
      success: true,
      message: 'Template created successfully',
      data: template
    });
  } catch (error) {
    logger.error('Error creating template:', error);
    res.status(500).json({
      error: 'Failed to create template',
      message: error.message
    });
  }
});

// PUT /api/templates/:id/status - Update template status
router.put('/:id/status', [
  param('id').isUUID(),
  body('status').isIn(['pending', 'approved', 'rejected', 'disabled'])
], handleValidationErrors, async (req, res) => {
  try {
    const { status } = req.body;
    
    const template = await Template.updateStatus(req.params.id, status);
    
    if (!template) {
      return res.status(404).json({
        error: 'Template not found'
      });
    }

    res.json({
      success: true,
      message: 'Template status updated successfully',
      data: template
    });
  } catch (error) {
    logger.error('Error updating template status:', error);
    res.status(500).json({
      error: 'Failed to update template status',
      message: error.message
    });
  }
});

// DELETE /api/templates/:id - Delete template
router.delete('/:id', [
  param('id').isUUID()
], handleValidationErrors, async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    
    if (!template) {
      return res.status(404).json({
        error: 'Template not found'
      });
    }

    // Delete from WhatsApp Business API if it exists
    if (template.whatsapp_template_id) {
      try {
        await whatsappClient.deleteTemplate(template.name);
      } catch (error) {
        logger.warn('Failed to delete template from WhatsApp API:', error);
      }
    }

    // Delete from database
    await Template.delete(req.params.id);

    res.json({
      success: true,
      message: 'Template deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting template:', error);
    res.status(500).json({
      error: 'Failed to delete template',
      message: error.message
    });
  }
});

module.exports = router;
