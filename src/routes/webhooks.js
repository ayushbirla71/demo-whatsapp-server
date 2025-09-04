const express = require("express");
const { query, param, validationResult } = require("express-validator");
const Message = require("../models/Message");
const Contact = require("../models/Contact");
const WebhookEvent = require("../models/WebhookEvent");
const whatsappClient = require("../services/whatsappClient");
const logger = require("../utils/logger");

const router = express.Router();

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  console.log("Validation errors:", errors.array());
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: "Validation failed",
      details: errors.array(),
    });
  }
  next();
};

// GET /api/webhooks/verify - Webhook verification endpoint
router.get("/whatsapp", async (req, res) => {
  try {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    console.log(mode, token, challenge);
    logger.info("Webhook verification request:", { mode, token });

    const verificationChallenge = await whatsappClient.verifyWebhook(
      mode,
      token,
      challenge
    );

    res.status(200).send(verificationChallenge);
  } catch (error) {
    logger.error("Webhook verification failed:", error);
    res.status(403).send("Forbidden");
  }
});

// POST /api/webhooks/whatsapp - WhatsApp webhook endpoint
router.post("/whatsapp", async (req, res) => {
  try {
    const body = req.body;

    logger.info("Received webhook:", JSON.stringify(body, null, 2));

    // Respond quickly to WhatsApp
    res.status(200).send("OK");

    // Process webhook asynchronously
    processWebhookAsync(body);
  } catch (error) {
    logger.error("Error processing webhook:", error);
    res.status(500).send("Internal Server Error");
  }
});

// Async function to process webhook events
async function processWebhookAsync(body) {
  try {
    if (body.object !== "whatsapp_business_account") {
      logger.warn("Received non-WhatsApp webhook:", body.object);
      return;
    }

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field === "messages") {
          await processMessageChange(change.value);
        }
      }
    }
  } catch (error) {
    logger.error("Error in async webhook processing:", error);
  }
}

// Process message changes (status updates and new messages)
async function processMessageChange(value) {
  try {
    // Process message status updates
    if (value.statuses) {
      for (const status of value.statuses) {
        await processMessageStatus(status);
      }
    }

    // Process incoming messages
    if (value.messages) {
      for (const message of value.messages) {
        await processIncomingMessage(
          message,
          value.contacts?.[0],
          value.metadata
        );
      }
    }
  } catch (error) {
    logger.error("Error processing message change:", error);
  }
}

// Process message status updates (delivered, read, failed)
async function processMessageStatus(status) {
  try {
    const {
      id: messageId,
      status: messageStatus,
      timestamp,
      recipient_id,
    } = status;

    // Log webhook event
    await WebhookEvent.create({
      event_type: "message_status",
      whatsapp_message_id: messageId,
      contact_phone: recipient_id,
      payload: status,
    });

    // Update message status in database
    const statusTimestamp = timestamp
      ? new Date(parseInt(timestamp) * 1000)
      : null;
    const updatedMessage = await Message.updateStatus(
      messageId,
      messageStatus,
      statusTimestamp
    );

    if (updatedMessage) {
      logger.info(`Message ${messageId} status updated to ${messageStatus}`);
    } else {
      logger.warn(`Message ${messageId} not found for status update`);
    }
  } catch (error) {
    logger.error("Error processing message status:", error);
  }
}

// Process incoming messages
async function processIncomingMessage(message, contact, metadata) {
  try {
    const { id: messageId, from, timestamp, type } = message;

    // Log webhook event
    await WebhookEvent.create({
      event_type: "message_received",
      whatsapp_message_id: messageId,
      contact_phone: from,
      payload: { message, contact, metadata },
    });

    // Find or create contact
    const contactRecord = await Contact.findOrCreate({
      phone_number: from,
      name: contact?.profile?.name,
      profile_name: contact?.profile?.name,
    });

    // Extract message content based on type
    let content = {};
    switch (type) {
      case "text":
        content = { text: message.text?.body };
        break;
      case "image":
        content = {
          image: message.image,
          caption: message.image?.caption,
        };
        break;
      case "document":
        content = {
          document: message.document,
          filename: message.document?.filename,
        };
        break;
      case "audio":
        content = { audio: message.audio };
        break;
      case "video":
        content = {
          video: message.video,
          caption: message.video?.caption,
        };
        break;
      default:
        content = { raw: message };
    }

    // Save incoming message to database
    const messageRecord = await Message.create({
      whatsapp_message_id: messageId,
      contact_id: contactRecord.id,
      type: type,
      status: "received",
      direction: "inbound",
      content: content,
      sent_at: new Date(parseInt(timestamp) * 1000),
    });

    logger.info(`Incoming message saved: ${messageId} from ${from}`);

    // Mark message as read (optional)
    try {
      await whatsappClient.markMessageAsRead(messageId);
    } catch (error) {
      logger.warn("Failed to mark message as read:", error);
    }
  } catch (error) {
    logger.error("Error processing incoming message:", error);
  }
}

// GET /api/webhooks/events - Get webhook events with filtering
router.get(
  "/events",
  [
    query("event_type").optional().isString(),
    query("processed").optional().isBoolean(),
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
        event_type,
        processed,
        contact_phone,
        date_from,
        date_to,
        limit = 50,
        offset = 0,
      } = req.query;

      const filters = {};
      if (event_type) filters.event_type = event_type;
      if (processed !== undefined) filters.processed = processed;
      if (contact_phone) filters.contact_phone = contact_phone;
      if (date_from) filters.date_from = date_from;
      if (date_to) filters.date_to = date_to;

      const events = await WebhookEvent.getAll(filters, limit, offset);

      res.json({
        success: true,
        data: events,
        pagination: {
          limit,
          offset,
          count: events.length,
        },
      });
    } catch (error) {
      logger.error("Error fetching webhook events:", error);
      res.status(500).json({
        error: "Failed to fetch webhook events",
        message: error.message,
      });
    }
  }
);

// GET /api/webhooks/events/stats - Get webhook event statistics
router.get("/events/stats", async (req, res) => {
  try {
    const stats = await WebhookEvent.getEventStats();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    logger.error("Error fetching webhook event stats:", error);
    res.status(500).json({
      error: "Failed to fetch webhook event statistics",
      message: error.message,
    });
  }
});

// POST /api/webhooks/events/:id/process - Manually process a webhook event
router.post(
  "/events/:id/process",
  [param("id").isUUID()],
  handleValidationErrors,
  async (req, res) => {
    try {
      const event = await WebhookEvent.findById(req.params.id);

      if (!event) {
        return res.status(404).json({
          error: "Webhook event not found",
        });
      }

      if (event.processed) {
        return res.status(400).json({
          error: "Event already processed",
        });
      }

      // Process the event based on type
      if (event.event_type === "message_status") {
        await processMessageStatus(event.payload);
      } else if (event.event_type === "message_received") {
        const { message, contact, metadata } = event.payload;
        await processIncomingMessage(message, contact, metadata);
      }

      // Mark as processed
      await WebhookEvent.markAsProcessed(req.params.id);

      res.json({
        success: true,
        message: "Event processed successfully",
      });
    } catch (error) {
      logger.error("Error processing webhook event:", error);
      res.status(500).json({
        error: "Failed to process webhook event",
        message: error.message,
      });
    }
  }
);

module.exports = router;
