# Portfolio Backend API

A RESTful API backend built with Express.js and PostgreSQL for portfolio management.

## Features

- 🔐 **Authentication** - JWT-based authentication with register/login
- 👥 **User Management** - CRUD operations for users with role-based access
- 📢 **Notices** - Public notices with admin management
- 📊 **Results** - Exam results management with user access

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Authentication**: JWT (jsonwebtoken)
- **Password Hashing**: bcryptjs
- **Logging**: Winston

## Project Structure

```
backend/
├── src/
│   ├── config/           # Configuration files
│   │   ├── db.js         # PostgreSQL connection
│   │   └── env.js        # Environment variables
│   │
│   ├── modules/          # Feature modules
│   │   ├── auth/         # Authentication
│   │   ├── users/        # User management
│   │   ├── notices/      # Notices
│   │   └── results/      # Results
│   │
│   ├── middlewares/      # Express middlewares
│   │   ├── auth.middleware.js
│   │   └── error.middleware.js
│   │
│   ├── utils/            # Utility functions
│   │   ├── response.js
│   │   └── logger.js
│   │
│   ├── routes.js         # Combined routes
│   ├── app.js            # Express app config
│   └── server.js         # Entry point
│
├── .env                  # Environment variables
├── .gitignore
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js >= 16
- PostgreSQL >= 12

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables in `.env`:
   ```env
   PORT=5000
   NODE_ENV=development
   
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=portfolio_db
   DB_USER=postgres
   DB_PASSWORD=your_password
   
   JWT_SECRET=your_secret_key
   JWT_EXPIRES_IN=15m
   
   REFRESH_TOKEN_SECRET=your_refresh_token_secret
   REFRESH_TOKEN_EXPIRES_IN=30d
   ```

4. Create database tables (SQL below)

5. Start the server:
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

## Database Schema

```sql
-- Users table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP
);

-- Refresh tokens table (for mobile auth)
CREATE TABLE refresh_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(500) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  revoked_at TIMESTAMP
);

CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- Notices table
CREATE TABLE notices (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP
);

-- Results table
CREATE TABLE results (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  exam_name VARCHAR(255) NOT NULL,
  score DECIMAL(10, 2) NOT NULL,
  total_marks DECIMAL(10, 2) NOT NULL,
  percentage DECIMAL(5, 2),
  status VARCHAR(50) DEFAULT 'pending',
  remarks TEXT,
  published_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP
);
```

## API Endpoints

### Authentication
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | Login user | No |
| POST | `/api/auth/refresh` | Refresh access token | No |
| POST | `/api/auth/logout` | Logout (revoke refresh token) | No |
| POST | `/api/auth/logout-all` | Logout from all devices | Yes |
| GET | `/api/auth/me` | Get current user | Yes |

### Users
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/users` | Get all users | Admin |
| GET | `/api/users/:id` | Get user by ID | Yes |
| PUT | `/api/users/:id` | Update user | Yes |
| DELETE | `/api/users/:id` | Delete user | Admin |
| PUT | `/api/users/change-password` | Change password | Yes |

### Notices
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/notices` | Get all notices | No |
| GET | `/api/notices/:id` | Get notice by ID | No |
| POST | `/api/notices` | Create notice | Admin |
| PUT | `/api/notices/:id` | Update notice | Admin |
| DELETE | `/api/notices/:id` | Delete notice | Admin |

### Results
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/results` | Get all results | Admin |
| GET | `/api/results/my` | Get my results | Yes |
| GET | `/api/results/:id` | Get result by ID | Yes |
| POST | `/api/results` | Create result | Admin |
| PUT | `/api/results/:id` | Update result | Admin |
| DELETE | `/api/results/:id` | Delete result | Admin |
| PUT | `/api/results/:id/publish` | Publish result | Admin |

## License

ISC
