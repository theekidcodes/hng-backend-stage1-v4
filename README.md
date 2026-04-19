# Backend Wizards Stage 1 - Node.js

Complete REST API with data persistence, external API integration, and full error handling.

## Quick Start

```bash
npm install
npm start
npm test  # in another terminal
```

Server runs on `http://localhost:8000`

## Endpoints

### POST /api/profiles
Create profile from name. Calls Genderize, Agify, Nationalize APIs.
```bash
curl -X POST http://localhost:8000/api/profiles \
  -H "Content-Type: application/json" \
  -d '{"name": "ella"}'
```
Response: 201 with profile data

### GET /api/profiles
List all profiles with optional filtering.
```bash
curl http://localhost:8000/api/profiles?gender=female&country_id=US
```
Response: 200 with count and data array

### GET /api/profiles/:id
Get single profile by ID.
```bash
curl http://localhost:8000/api/profiles/{id}
```
Response: 200 with full profile data

### DELETE /api/profiles/:id
Delete profile by ID.
```bash
curl -X DELETE http://localhost:8000/api/profiles/{id}
```
Response: 204 No Content

## Deployment

### Railway (Recommended)
1. Push to GitHub
2. Go to railway.app
3. New Project → Connect GitHub repo
4. Deploy
5. Get live URL from Railway dashboard

### Heroku
```bash
heroku login
heroku create your-app-name
git push heroku main
```

### Render
1. Go to render.com
2. New Web Service → Connect GitHub
3. Build: `npm install`
4. Start: `npm start`
5. Deploy

## Features

✅ 3 External APIs (Genderize, Agify, Nationalize)
✅ SQLite Database (persistent storage)
✅ Idempotency (duplicate names return existing)
✅ Error Handling (400, 404, 502 responses)
✅ Case-insensitive Filtering
✅ Age Classification (child/teenager/adult/senior)
✅ CORS Headers
✅ UUID v4 IDs
✅ ISO 8601 Timestamps

## Requirements Met

- Data Persistence: SQLite database
- API Design: 4 RESTful endpoints
- External APIs: 3 concurrent calls
- Idempotency: Same name returns existing profile
- Error Handling: Proper status codes (400, 404, 502)
- Filtering: gender, country_id, age_group (case-insensitive)
- Response Format: JSON with status and data fields

## Tech Stack

- Node.js + Express
- SQLite3
- Axios (HTTP client)
- UUID (ID generation)
