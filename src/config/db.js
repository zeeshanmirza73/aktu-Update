const { Pool } = require('pg');
const env = require('./env');
const logger = require('../utils/logger');

// Create PostgreSQL connection pool
const pool = new Pool({
    host: env.db.host,
    port: env.db.port,
    database: env.db.name,
    user: env.db.user,
    password: env.db.password,
    max: 20, // Maximum number of connections
    idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
    connectionTimeoutMillis: 2000, // Return error after 2 seconds if connection not established
});

// Test database connection
pool.on('connect', () => {
    logger.info('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
    logger.error('Unexpected error on idle PostgreSQL client', err);
    process.exit(-1);
});

// Helper function to execute queries
const query = async (text, params) => {
    const start = Date.now();
    try {
        const result = await pool.query(text, params);
        const duration = Date.now() - start;
        logger.debug(`Executed query: ${text} | Duration: ${duration}ms | Rows: ${result.rowCount}`);
        return result;
    } catch (error) {
        logger.error(`Query error: ${text}`, error);
        throw error;
    }
};

// Get a client from the pool for transactions
const getClient = async () => {
    const client = await pool.connect();
    return client;
};

module.exports = {
    pool,
    query,
    getClient,
};
