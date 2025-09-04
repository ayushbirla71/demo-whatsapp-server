const axios = require("axios");
const logger = require("../utils/logger");

class WhatsAppClient {
  constructor() {
    this.baseURL =
      process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v18.0";
    this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    this.businessAccountId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;

    if (!this.accessToken || !this.phoneNumberId) {
      throw new Error("WhatsApp API credentials not configured");
    }

    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    // Add request/response interceptors for logging
    this.client.interceptors.request.use(
      (config) => {
        logger.debug("WhatsApp API Request:", {
          method: config.method,
          url: config.url,
          data: config.data,
        });
        return config;
      },
      (error) => {
        logger.error("WhatsApp API Request Error:", error);
        return Promise.reject(error);
      }
    );

    this.client.interceptors.response.use(
      (response) => {
        logger.debug("WhatsApp API Response:", {
          status: response.status,
          data: response.data,
        });
        return response;
      },
      (error) => {
        logger.error("WhatsApp API Response Error:", {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  async sendTextMessage(to, text) {
    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to: to,
          type: "text",
          text: {
            body: text,
          },
        }
      );

      return response.data;
    } catch (error) {
      logger.error("Error sending text message:", error);
      throw this.handleError(error);
    }
  }

  async sendTemplateMessage(
    to,
    templateName,
    languageCode = "en",
    components = []
  ) {
    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to: to,
          type: "template",
          template: {
            name: templateName,
            language: {
              code: languageCode,
            },
            components: components,
          },
        }
      );
      logger.info("Template message sent successfully:", response.data);
      return response.data;
    } catch (error) {
      logger.error("Error sending template message:", error);
      throw this.handleError(error);
    }
  }

  async sendMediaMessage(to, mediaType, mediaId, caption = null) {
    try {
      const mediaObject = {
        id: mediaId,
      };

      if (caption) {
        mediaObject.caption = caption;
      }

      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          to: to,
          type: mediaType,
          [mediaType]: mediaObject,
        }
      );

      return response.data;
    } catch (error) {
      logger.error("Error sending media message:", error);
      throw this.handleError(error);
    }
  }

  async getMessageTemplates() {
    try {
      const response = await this.client.get(
        `/${this.businessAccountId}/message_templates`
      );
      return response.data;
    } catch (error) {
      logger.error("Error fetching message templates:", error);
      throw this.handleError(error);
    }
  }

  async getTemplate(templateId) {
    try {
      const response = await this.client.get(`/${templateId}`);
      return response.data;
    } catch (error) {
      logger.error("Error fetching template:", error);
      throw this.handleError(error);
    }
  }

  async createTemplate(templateData) {
    try {
      const response = await this.client.post(
        `/${this.businessAccountId}/message_templates`,
        templateData
      );
      return response.data;
    } catch (error) {
      logger.error("Error creating template:", error);
      throw this.handleError(error);
    }
  }

  async deleteTemplate(templateName) {
    try {
      const response = await this.client.delete(
        `/${this.businessAccountId}/message_templates`,
        {
          data: {
            name: templateName,
          },
        }
      );
      return response.data;
    } catch (error) {
      logger.error("Error deleting template:", error);
      throw this.handleError(error);
    }
  }

  async uploadMedia(mediaFile, mediaType) {
    try {
      const formData = new FormData();
      formData.append("file", mediaFile);
      formData.append("type", mediaType);
      formData.append("messaging_product", "whatsapp");

      const response = await this.client.post(
        `/${this.phoneNumberId}/media`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      return response.data;
    } catch (error) {
      logger.error("Error uploading media:", error);
      throw this.handleError(error);
    }
  }

  async getMedia(mediaId) {
    try {
      const response = await this.client.get(`/${mediaId}`);
      return response.data;
    } catch (error) {
      logger.error("Error getting media:", error);
      throw this.handleError(error);
    }
  }

  async markMessageAsRead(messageId) {
    try {
      const response = await this.client.post(
        `/${this.phoneNumberId}/messages`,
        {
          messaging_product: "whatsapp",
          status: "read",
          message_id: messageId,
        }
      );

      return response.data;
    } catch (error) {
      logger.error("Error marking message as read:", error);
      throw this.handleError(error);
    }
  }

  handleError(error) {
    if (error.response) {
      const { status, data } = error.response;
      const errorMessage =
        data.error?.message || data.message || "Unknown WhatsApp API error";

      return new Error(`WhatsApp API Error (${status}): ${errorMessage}`);
    } else if (error.request) {
      return new Error("WhatsApp API: No response received");
    } else {
      return new Error(`WhatsApp API: ${error.message}`);
    }
  }

  async verifyWebhook(mode, token, challenge) {
    const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

    if (mode === "subscribe" && token === verifyToken) {
      logger.info("Webhook verified successfully");
      return challenge;
    } else {
      logger.error("Webhook verification failed");
      throw new Error("Webhook verification failed");
    }
  }
}

module.exports = new WhatsAppClient();
