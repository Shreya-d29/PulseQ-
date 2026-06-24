/**
 * ============================================================
 * PulseQ Backend Server - Healthcare Queue Management System
 * Express.js server with Socket.IO, MongoDB, and comprehensive APIs
 * ============================================================
 */

import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import services and middleware
import { connectDatabase, setupConnectionHandlers, healthCheck, getDatabaseStats } from './services/dbConnection.js';
import { initializeSocket, closeSocket, getConnectionStats } from './socket/socketHandlers.js';
import { initializeDatabase } from './services/seedService.js';
import { errorHandler, notFound, AppError } from './middleware/errorHandler.js';
import { cleanupOCR } from './controllers/ocrController.js';

// Import routes
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import ocrRoutes from './routes/ocr.js';
import analyticsRoutes from './routes/analytics.js';
import settingsRoutes from './routes/settings.js';
import companionRoutes from './routes/companion.js';
import guardianRoutes from './routes/guardian.js';

// ES6 module path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

// Create Express app
const app = express();
const server = createServer(app);

// Configuration
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

/**
 * Security Middleware
 */
// Helmet for security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:5000',
      'https://pulseq.vercel.app' // Add your production frontend URL
    ];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new AppError('CORS policy violation', 403, 'CORS_ERROR'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Apply rate limiting to all requests
app.use('/api/', limiter);

/**
 * General Middleware
 */
// Compression
app.use(compression());

// Logging
if (NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing middleware
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      throw new AppError('Invalid JSON payload', 400, 'INVALID_JSON');
    }
  }
}));

app.use(express.urlencoded({ 
  extended: true,
  limit: '10mb'
}));

// Static files (for uploaded files)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

/**
 * Health Check Endpoints
 */
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await healthCheck();
    const socketStats = getConnectionStats();
    
    res.status(200).json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: NODE_ENV,
      services: {
        database: dbHealth,
        socket: {
          status: socketStats ? 'connected' : 'disconnected',
          connections: socketStats
        }
      },
      uptime: process.uptime(),
      memory: process.memoryUsage()
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/health/db', async (req, res) => {
  try {
    const stats = await getDatabaseStats();
    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * API Routes
 */
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/companion', companionRoutes);
app.use('/api/guardian', guardianRoutes);

// Serve public token tracking without authentication
app.get('/api/public/patient/:tokenNumber', (req, res) => {
  const { tokenNumber } = req.params;
  res.json({
    success: true,
    message: 'Public patient lookup endpoint',
    tokenNumber: parseInt(tokenNumber)
  });
});

// API info endpoint
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'PulseQ Healthcare Queue Management API',
    version: '1.0.0',
    documentation: '/api/docs',
    endpoints: {
      auth: '/api/auth',
      patients: '/api/patients', 
      ocr: '/api/ocr',
      analytics: '/api/analytics',
      settings: '/api/settings',
      companion: '/api/companion',
      guardian: '/api/guardian'
    }
  });
});

/**
 * Error Handling
 */
// 404 handler for undefined routes
app.use('*', notFound);

// Global error handler
app.use(errorHandler);

/**
 * Server Startup
 */
const startServer = async () => {
  try {
    console.log('🚀 Starting PulseQ Backend Server...');
    console.log(`📍 Environment: ${NODE_ENV}`);
    console.log(`📍 Port: ${PORT}`);

    // Connect to database
    await connectDatabase();
    setupConnectionHandlers();

    // Initialize Socket.IO
    const io = initializeSocket(server);

    // Initialize database with default data
    await initializeDatabase();

    // Start HTTP server
    server.listen(PORT, () => {
      console.log(`🎉 Server running on port ${PORT}`);
      console.log(`🌐 Health check: http://localhost:${PORT}/health`);
      console.log(`📡 API endpoints: http://localhost:${PORT}/api`);
      
      if (NODE_ENV === 'development') {
        console.log('\n📋 Default Login Credentials:');
        console.log('   Admin: admin / admin123');
        console.log('   Receptionist: receptionist / receptionist123');
        console.log('   Doctor: doctor / doctor123\n');
      }
    });

    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use`);
        process.exit(1);
      } else {
        console.error('❌ Server error:', error);
        process.exit(1);
      }
    });

  } catch (error) {
    console.error('💥 Failed to start server:', error);
    process.exit(1);
  }
};

/**
 * Graceful Shutdown
 */
const gracefulShutdown = async (signal) => {
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);

  // Close HTTP server
  server.close(async (err) => {
    if (err) {
      console.error('❌ Error closing HTTP server:', err);
      process.exit(1);
    }

    console.log('✅ HTTP server closed');

    try {
      // Cleanup resources
      await Promise.all([
        closeSocket(), // Close Socket.IO connections
        cleanupOCR()   // Cleanup OCR worker
      ]);

      console.log('✅ Cleanup completed');
      console.log('👋 Server shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during cleanup:', error);
      process.exit(1);
    }
  });

  // Force close after 10 seconds
  setTimeout(() => {
    console.error('❌ Forced shutdown after 10 seconds');
    process.exit(1);
  }, 10000);
};

// Handle process termination
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
process.on('SIGQUIT', gracefulShutdown);

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  gracefulShutdown('uncaughtException');
});

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});

// Start the server
startServer();