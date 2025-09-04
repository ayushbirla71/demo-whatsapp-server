const express = require("express");
const { body, query, param, validationResult } = require("express-validator");
const rateLimit = require("express-rate-limit");
const Message = require("../models/Message");
const Contact = require("../models/Contact");
const Template = require("../models/Template");
const whatsappClient = require("../services/whatsappClient");
const logger = require("../utils/logger");

const router = express.Router();

// Rate limiting for message sending
const messageSendLimit = rateLimit({
  windowMs: parseInt(process.env.MESSAGE_RATE_LIMIT_WINDOW_MS) || 60 * 1000, // 1 minute default
  max: parseInt(process.env.MESSAGE_RATE_LIMIT_MAX_REQUESTS) || 10, // limit each IP to 10 message sends per minute
  message: "Too many messages sent, please try again later.",
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: "Validation failed",
      details: errors.array(),
    });
  }
  next();
};

// Phone number validation
const validatePhoneNumber = (phoneNumber) => {
  // Remove any non-digit characters except +
  const cleaned = phoneNumber.replace(/[^\d+]/g, "");

  // Check if it starts with + and has 10-15 digits
  const phoneRegex = /^\+\d{10,15}$/;
  return phoneRegex.test(cleaned);
};

// GET /api/messages - Get messages with filtering
router.get(
  "/",
  [
    query("status")
      .optional()
      .isIn(["sent", "delivered", "read", "failed", "received"]),
    query("direction").optional().isIn(["inbound", "outbound"]),
    query("type")
      .optional()
      .isIn(["text", "template", "image", "document", "audio", "video"]),
    query("contact_phone").optional().isString(),
    query("date_from").optional().isISO8601(),
    query("date_to").optional().isISO8601(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
    query("offset").optional().isInt({ min: 0 }).toInt(),
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const {
        status,
        direction,
        type,
        contact_phone,
        date_from,
        date_to,
        limit = 50,
        offset = 0,
      } = req.query;

      const filters = {};
      if (status) filters.status = status;
      if (direction) filters.direction = direction;
      if (type) filters.type = type;
      if (contact_phone) filters.contact_phone = contact_phone;
      if (date_from) filters.date_from = date_from;
      if (date_to) filters.date_to = date_to;

      const messages = await Message.getAll(filters, limit, offset);

      res.json({
        success: true,
        data: messages,
        pagination: {
          limit,
          offset,
          count: messages.length,
        },
      });
    } catch (error) {
      logger.error("Error fetching messages:", error);
      res.status(500).json({
        error: "Failed to fetch messages",
        message: error.message,
      });
    }
  }
);

// GET /api/messages/stats - Get message statistics
router.get(
  "/stats",
  [
    query("date_from").optional().isISO8601(),
    query("date_to").optional().isISO8601(),
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { date_from, date_to } = req.query;

      // Default to last 30 days if no dates provided
      const dateFrom =
        date_from ||
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const dateTo = date_to || new Date().toISOString();

      const stats = await Message.getMessageStats(dateFrom, dateTo);

      res.json({
        success: true,
        data: {
          ...stats,
          period: {
            from: dateFrom,
            to: dateTo,
          },
        },
      });
    } catch (error) {
      logger.error("Error fetching message stats:", error);
      res.status(500).json({
        error: "Failed to fetch message statistics",
        message: error.message,
      });
    }
  }
);

// GET /api/messages/:id - Get message by ID
router.get(
  "/:id",
  [param("id").isUUID()],
  handleValidationErrors,
  async (req, res) => {
    try {
      const message = await Message.findById(req.params.id);

      if (!message) {
        return res.status(404).json({
          error: "Message not found",
        });
      }

      res.json({
        success: true,
        data: message,
      });
    } catch (error) {
      logger.error("Error fetching message:", error);
      res.status(500).json({
        error: "Failed to fetch message",
        message: error.message,
      });
    }
  }
);

// POST /api/messages/send-text - Send text message
router.post(
  "/send-text",
  messageSendLimit,
  [
    body("to").isString().custom(validatePhoneNumber),
    body("text").isString().isLength({ min: 1, max: 4096 }),
    body("contact_name").optional().isString(),
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { to, text, contact_name } = req.body;

      // Find or create contact
      const contact = await Contact.findOrCreate({
        phone_number: to,
        name: contact_name,
      });

      // Send message via WhatsApp API
      const whatsappResponse = await whatsappClient.sendTextMessage(to, text);

      // Save message to database
      const message = await Message.create({
        whatsapp_message_id: whatsappResponse.messages[0].id,
        contact_id: contact.id,
        type: "text",
        status: "sent",
        direction: "outbound",
        content: { text },
      });

      res.status(201).json({
        success: true,
        message: "Text message sent successfully",
        data: {
          message_id: message.id,
          whatsapp_message_id: whatsappResponse.messages[0].id,
          contact: contact,
          status: "sent",
        },
      });
    } catch (error) {
      logger.error("Error sending text message:", error);
      res.status(500).json({
        error: "Failed to send text message",
        message: error.message,
      });
    }
  }
);

// POST /api/messages/send-template - Send template message
router.post(
  "/send-template",
  messageSendLimit,
  [
    body("to").isString().custom(validatePhoneNumber),
    body("template_name").isString(),
    body("language").optional().isString().isLength({ min: 2, max: 10 }),
    body("components").optional().isArray(),
    body("contact_name").optional().isString(),
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const {
        to,
        template_name,
        language = "en",
        components = [],
        contact_name,
      } = req.body;

      // Find template in database
      const template = await Template.findByName(template_name, language);
      if (!template) {
        return res.status(404).json({
          error: "Template not found",
        });
      }

      if (template.status !== "approved") {
        return res.status(400).json({
          error: "Template is not approved for use",
        });
      }

      // Find or create contact
      const contact = await Contact.findOrCreate({
        phone_number: to,
        name: contact_name,
      });

      // Send template message via WhatsApp API
      const whatsappResponse = await whatsappClient.sendTemplateMessage(
        to,
        template_name,
        language,
        components
      );

      // Save message to database
      const message = await Message.create({
        whatsapp_message_id: whatsappResponse.messages[0].id,
        contact_id: contact.id,
        template_id: template.id,
        type: "template",
        status: "sent",
        direction: "outbound",
        content: { template_name, language },
        template_data: components,
      });

      res.status(201).json({
        success: true,
        message: "Template message sent successfully",
        data: {
          message_id: message.id,
          whatsapp_message_id: whatsappResponse.messages[0].id,
          contact: contact,
          template: template,
          status: "sent",
        },
      });
    } catch (error) {
      logger.error("Error sending template message:", error);
      res.status(500).json({
        error: "Failed to send template message",
        message: error.message,
      });
    }
  }
);

// GET /api/messages/contact/:phone - Get messages for specific contact
router.get(
  "/contact/:phone",
  [
    param("phone").isString().custom(validatePhoneNumber),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
    query("offset").optional().isInt({ min: 0 }).toInt(),
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { phone } = req.params;
      const { limit = 50, offset = 0 } = req.query;

      // Find contact
      const contact = await Contact.findByPhoneNumber(phone);
      if (!contact) {
        return res.status(404).json({
          error: "Contact not found",
        });
      }

      const messages = await Message.getByContact(contact.id, limit, offset);

      res.json({
        success: true,
        data: {
          contact: contact,
          messages: messages,
        },
        pagination: {
          limit,
          offset,
          count: messages.length,
        },
      });
    } catch (error) {
      logger.error("Error fetching contact messages:", error);
      res.status(500).json({
        error: "Failed to fetch contact messages",
        message: error.message,
      });
    }
  }
);

module.exports = router;
