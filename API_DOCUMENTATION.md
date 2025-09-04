# WhatsApp Business Backend API Documentation

## Base URL

```
http://localhost:3000/api
```

## Authentication

Currently, the API doesn't require authentication, but you can add JWT authentication by implementing middleware.

## Response Format

All API responses follow this format:

```json
{
  "success": true,
  "data": {},
  "message": "Optional message",
  "pagination": {
    "limit": 50,
    "offset": 0,
    "count": 25
  }
}
```

## Error Response Format

```json
{
  "error": "Error description",
  "message": "Detailed error message",
  "details": []
}
```

## Endpoints

### Messages API

#### Send Text Message

```http
POST /api/messages/send-text
Content-Type: application/json

{
  "to": "+1234567890",
  "text": "Hello, this is a test message!",
  "contact_name": "John Doe"
}
```

#### Send Template Message

```http
POST /api/messages/send-template
Content-Type: application/json

{
  "to": "+1234567890",
  "template_name": "hello_world",
  "language": "en",
  "components": [
    {
      "type": "body",
      "parameters": [
        {
          "type": "text",
          "text": "John"
        }
      ]
    }
  ],
  "contact_name": "John Doe"
}
```

#### Get Messages

```http
GET /api/messages?status=delivered&direction=outbound&limit=20&offset=0
```

Query Parameters:

- `status`: sent, delivered, read, failed, received
- `direction`: inbound, outbound
- `type`: text, template, image, document, audio, video
- `contact_phone`: Filter by contact phone number
- `date_from`: ISO 8601 date string
- `date_to`: ISO 8601 date string
- `limit`: Number of results (1-100)
- `offset`: Pagination offset

#### Get Message Statistics

```http
GET /api/messages/stats?date_from=2023-01-01T00:00:00Z&date_to=2023-12-31T23:59:59Z
```

### Templates API

#### Get All Templates

```http
GET /api/templates?status=approved&category=MARKETING&limit=20
```

Query Parameters:

- `status`: pending, approved, rejected, disabled
- `category`: AUTHENTICATION, MARKETING, UTILITY
- `language`: Language code (e.g., en, es, fr)
- `search`: Search by template name
- `limit`: Number of results (1-100)
- `offset`: Pagination offset

#### Get Approved Templates

```http
GET /api/templates/approved?language=en
```

#### Sync Templates from WhatsApp API

```http
GET /api/templates/sync
```

#### Create Template

```http
POST /api/templates
Content-Type: application/json

{
  "name": "welcome_message",
  "language": "en",
  "category": "UTILITY",
  "components": [
    {
      "type": "BODY",
      "text": "Welcome {{1}}! Thanks for joining us."
    }
  ]
}
```

#### Update Template Status

```http
PUT /api/templates/{template_id}/status
Content-Type: application/json

{
  "status": "approved"
}
```

### Webhooks API

#### Webhook Verification (GET)

```http
GET /api/webhooks/verify?hub.mode=subscribe&hub.verify_token=your_token&hub.challenge=challenge_string
```

#### WhatsApp Webhook (POST)

```http
POST /api/webhooks/whatsapp
Content-Type: application/json

{
  "object": "whatsapp_business_account",
  "entry": [...]
}
```

#### Get Webhook Events

```http
GET /api/webhooks/events?event_type=message_status&processed=false&limit=50
```

### Analytics API

#### Dashboard Overview

```http
GET /api/analytics/dashboard?date_from=2023-01-01T00:00:00Z&date_to=2023-12-31T23:59:59Z
```

#### Message Volume Analytics

```http
GET /api/analytics/messages/volume?granularity=day&date_from=2023-01-01T00:00:00Z
```

Query Parameters:

- `granularity`: hour, day, week, month

#### Template Usage Analytics

```http
GET /api/analytics/templates/usage?limit=20
```

#### Contact Activity Analytics

```http
GET /api/analytics/contacts/activity?limit=20
```

#### Delivery Rate Analytics

```http
GET /api/analytics/delivery/rates?granularity=day
```

## Rate Limiting

- General API: 100 requests per 15 minutes per IP
- Message sending: 10 requests per minute per IP

## Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `429` - Too Many Requests
- `500` - Internal Server Error

## Webhook Events

### Message Status Update

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "business_account_id",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15551234567",
              "phone_number_id": "phone_number_id"
            },
            "statuses": [
              {
                "id": "message_id",
                "status": "delivered",
                "timestamp": "1234567890",
                "recipient_id": "15551234567"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

### Incoming Message

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "business_account_id",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15551234567",
              "phone_number_id": "phone_number_id"
            },
            "contacts": [
              {
                "profile": {
                  "name": "John Doe"
                },
                "wa_id": "15551234567"
              }
            ],
            "messages": [
              {
                "from": "15551234567",
                "id": "message_id",
                "timestamp": "1234567890",
                "text": {
                  "body": "Hello!"
                },
                "type": "text"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

## Error Handling

The API includes comprehensive error handling:

1. **Validation Errors**: Input validation with detailed error messages
2. **WhatsApp API Errors**: Proper error mapping from WhatsApp Business API
3. **Database Errors**: Connection and query error handling
4. **Rate Limiting**: Automatic rate limiting with clear error messages
5. **Webhook Verification**: Secure webhook verification

## Best Practices

1. Always validate phone numbers before sending messages
2. Use approved templates for template messages
3. Handle webhook events asynchronously
4. Implement proper error handling in your client
5. Monitor delivery rates and failed messages
6. Use pagination for large data sets
7. Implement proper logging for debugging
