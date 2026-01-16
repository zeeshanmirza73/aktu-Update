const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../../.env') });

module.exports = {
  // Server
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    name: process.env.DB_NAME || 'portfolio_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },

  // JWT - Access Token (short-lived for mobile)
  jwt: {
    secret: process.env.JWT_SECRET || 'default_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m', // 15 minutes
  },

  // Refresh Token (long-lived)
  refreshToken: {
    secret: process.env.REFRESH_TOKEN_SECRET || 'refresh_secret_change_me',
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d', // 30 days
    expiresInMs: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
  },
};
