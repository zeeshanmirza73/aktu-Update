const app = require('./app');
const env = require('./config/env');
const logger = require('./utils/logger');
const db = require('./config/db');

const PORT = env.port;

// Test database connection before starting server
const startServer = async () => {
    try {
        // Test database connection
        await db.query('SELECT NOW()');
        logger.info('Database connection successful');

        // Bind to 0.0.0.0 for external device access (mobile testing)
        app.listen(PORT, '0.0.0.0', () => {
            logger.info(`Server running in ${env.nodeEnv} mode on port ${PORT}`);
            logger.info(`API available at http://0.0.0.0:${PORT}/api (or your local IP)`);
        });
    } catch (error) {
        logger.error('Failed to connect to database:', error);
        logger.warn('Server starting without database connection...');

        // Start server anyway (for development/testing without DB)
        app.listen(PORT, '0.0.0.0', () => {
            logger.info(`Server running in ${env.nodeEnv} mode on port ${PORT}`);
            logger.info(`API available at http://0.0.0.0:${PORT}/api (or your local IP)`);
            logger.warn('Database is not connected. Some features may not work.');
        });
    }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    logger.error('Unhandled Rejection:', err);
    process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception:', err);
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received. Shutting down gracefully...');
    db.pool.end(() => {
        logger.info('Database pool closed');
        process.exit(0);
    });
});

startServer();
