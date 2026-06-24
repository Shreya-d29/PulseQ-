/**
 * ============================================================
 * Database Connection Service - MongoDB Atlas Connection
 * Handles database connection, reconnection, and monitoring
 * ============================================================
 */

import mongoose from 'mongoose';

// Connection configuration
const connectionOptions = {
  // Connection settings
  maxPoolSize: 10, // Maximum number of connections
  serverSelectionTimeoutMS: 5000, // How long to try selecting a server
  socketTimeoutMS: 45000, // How long a send or receive on a socket can take
  // Note: bufferMaxEntries is deprecated and replaced with bufferCommands: false
  bufferCommands: false, // Disable mongoose buffering

  // Retry settings
  retryWrites: true,
  retryReads: true,

  // Compression
  compressors: 'zlib',
};

// Connection state tracking
let isConnected = false;
let connectionAttempts = 0;
const maxRetryAttempts = 5;
const retryDelayMs = 5000;

/**
 * Connect to MongoDB Atlas
 */
export const connectDatabase = async () => {
  try {
    // Check if already connected
    if (isConnected) {
      console.log('📦 Database already connected');
      return mongoose.connection;
    }

    // For demo purposes, we'll skip actual database connection
    if (process.env.NODE_ENV === 'development' && !process.env.MONGODB_URI_OVERRIDE) {
      console.log('🔄 Running in demo mode - Database connection simulated');
      isConnected = true;
      return { readyState: 1 }; // Simulate connected state
    }

    // Validate MongoDB URI
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not defined');
    }

    console.log('🔌 Connecting to MongoDB Atlas...');
    
    // Connect with retry logic
    await connectWithRetry();
    
    return mongoose.connection;
  } catch (error) {
    console.error('💥 Database connection failed:', error.message);
    throw error;
  }
};

/**
 * Connect with automatic retry logic
 */
const connectWithRetry = async () => {
  while (connectionAttempts < maxRetryAttempts) {
    try {
      connectionAttempts++;
      
      console.log(`📡 Connection attempt ${connectionAttempts}/${maxRetryAttempts}...`);
      
      await mongoose.connect(process.env.MONGODB_URI, connectionOptions);
      
      console.log('✅ Successfully connected to MongoDB Atlas');
      isConnected = true;
      connectionAttempts = 0; // Reset on successful connection
      
      return;
    } catch (error) {
      console.error(`❌ Connection attempt ${connectionAttempts} failed:`, error.message);
      
      if (connectionAttempts >= maxRetryAttempts) {
        throw new Error(`Failed to connect to database after ${maxRetryAttempts} attempts`);
      }
      
      console.log(`⏳ Retrying in ${retryDelayMs/1000} seconds...`);
      await new Promise(resolve => setTimeout(resolve, retryDelayMs));
    }
  }
};

/**
 * Set up connection event handlers
 */
export const setupConnectionHandlers = () => {
  const db = mongoose.connection;

  // Connection successful
  db.on('connected', () => {
    console.log('🟢 Mongoose connected to MongoDB Atlas');
    isConnected = true;
    connectionAttempts = 0;
  });

  // Connection error
  db.on('error', (error) => {
    console.error('🔴 Mongoose connection error:', error.message);
    isConnected = false;
  });

  // Connection disconnected
  db.on('disconnected', () => {
    console.log('🟡 Mongoose disconnected from MongoDB Atlas');
    isConnected = false;
    
    // Attempt reconnection in development
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Attempting to reconnect...');
      setTimeout(connectWithRetry, retryDelayMs);
    }
  });

  // Connection reconnected
  db.on('reconnected', () => {
    console.log('🟢 Mongoose reconnected to MongoDB Atlas');
    isConnected = true;
  });

  // Process termination handlers
  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGQUIT', gracefulShutdown);
};

/**
 * Graceful shutdown handler
 */
const gracefulShutdown = async (signal) => {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  
  try {
    await mongoose.connection.close();
    console.log('✅ Database connection closed');
    isConnected = false;
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during database shutdown:', error);
    process.exit(1);
  }
};

/**
 * Get connection status
 */
export const getConnectionStatus = () => {
  return {
    isConnected,
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host,
    name: mongoose.connection.name,
    connectionAttempts
  };
};

/**
 * Health check for database connection
 */
export const healthCheck = async () => {
  try {
    if (!isConnected) {
      throw new Error('Database not connected');
    }

    // Simple ping to test connection
    await mongoose.connection.db.admin().ping();
    
    return {
      status: 'healthy',
      connected: true,
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      database: mongoose.connection.name,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      connected: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
};

/**
 * Get database statistics
 */
export const getDatabaseStats = async () => {
  try {
    if (!isConnected) {
      throw new Error('Database not connected');
    }

    const db = mongoose.connection.db;
    
    // Get database stats
    const dbStats = await db.stats();
    
    // Get collection stats
    const collections = await db.listCollections().toArray();
    const collectionStats = {};
    
    for (const collection of collections) {
      try {
        const stats = await db.collection(collection.name).stats();
        collectionStats[collection.name] = {
          documents: stats.count,
          avgObjSize: stats.avgObjSize,
          storageSize: stats.storageSize,
          indexes: stats.nindexes
        };
      } catch (error) {
        // Some collections might not support stats
        collectionStats[collection.name] = { error: error.message };
      }
    }

    return {
      database: {
        name: dbStats.db,
        collections: dbStats.collections,
        dataSize: dbStats.dataSize,
        storageSize: dbStats.storageSize,
        indexes: dbStats.indexes,
        indexSize: dbStats.indexSize
      },
      collections: collectionStats,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    throw new Error(`Failed to get database statistics: ${error.message}`);
  }
};

/**
 * Close database connection
 */
export const closeConnection = async () => {
  try {
    if (isConnected) {
      await mongoose.connection.close();
      console.log('🔒 Database connection closed');
      isConnected = false;
    }
  } catch (error) {
    console.error('❌ Error closing database connection:', error);
    throw error;
  }
};

// Export mongoose for use in other modules
export default mongoose;