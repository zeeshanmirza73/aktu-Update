# API Contract for Portfolio Mobile App

## Base URL
Development: `http://localhost:5000/api`
Production: `https://your-production-url.com/api`

## Response Format
All API responses follow a unified structure.

### 1. Success (Single Resource)
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

### 2. Success (List / Paginated)
```json
{
  "success": true,
  "message": "Success",
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "totalPages": 5
  }
}
```

### 3. Error
```json
{
  "success": false,
  "message": "Error description",
  "errorCode": "AUTH_TOKEN_EXPIRED"
}
```

---

## Authentication Flow

### 1. Login
**POST** `/auth/login`
**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```
**Response:** Returns `accessToken` (15m) and `refreshToken` (30d).

### 2. Token Usage
Add header to all protected requests:
`Authorization: Bearer <accessToken>`

### 3. Handling Expiry
If API returns 401 with `errorCode: AUTH_TOKEN_EXPIRED`:
1. Call **POST** `/auth/refresh`
2. Send `{ "refreshToken": "<stored_refresh_token>" }`
3. Get new `accessToken`
4. Retry original request

---

## Endpoints

### 🔐 Auth Module

| Method | Endpoint | Description | Auth? |
|--------|----------|-------------|-------|
| POST | `/auth/register` | Register new user | No |
| POST | `/auth/login` | Login user | No |
| POST | `/auth/refresh` | Get new access token | No |
| POST | `/auth/logout` | Logout (invalidate refresh token) | No |
| POST | `/auth/logout-all` | Logout from all devices | Yes |
| GET | `/auth/me` | Get current user profile | Yes |

### 👤 User Module
**Base URL:** `/users`

| Method | Endpoint | Description | Query Params |
|--------|----------|-------------|--------------|
| GET | `/` | List users (Admin) | `page`, `limit` |
| GET | `/:id` | Get user details | - |
| PUT | `/:id` | Update profile | - |
| PUT | `/change-password` | Change password | - |

### 📢 Notice Module
**Base URL:** `/notices`

| Method | Endpoint | Description | Query Params |
|--------|----------|-------------|--------------|
| GET | `/` | List notices | `page`, `limit` |
| GET | `/:id` | Get notice details | - |

**Note:** Regular users only see `active` notices.

### 📊 Result Module
**Base URL:** `/results`

| Method | Endpoint | Description | Query Params |
|--------|----------|-------------|--------------|
| GET | `/my` | Get my results | `page`, `limit`, `exam`, `code`, `semester` |
| GET | `/:id` | Get result details | - |

---

## Error Codes Reference

| Code | Meaning | Action |
|------|---------|--------|
| `AUTH_TOKEN_EXPIRED` | Access token expired | Call `/refresh` |
| `AUTH_REFRESH_TOKEN_EXPIRED` | Refresh token expired | Redirect to Login |
| `AUTH_TOKEN_INVALID` | Invalid token signature | Redirect to Login |
| `VALIDATION_REQUIRED_FIELD` | Missing input | Check form fields |
| `RESULT_INVALID_SCORE` | Score > Total Marks | Check input logic |
