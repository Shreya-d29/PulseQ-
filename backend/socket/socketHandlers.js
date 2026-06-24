/**
 * ============================================================
 * Socket.IO Event Handlers - Real-time Queue Updates
 * Manages WebSocket connections and broadcasts queue changes
 * ============================================================
 */

import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

let io;

// Initialize Socket.IO server
export const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true
    },
    pingTimeout: 60000,
    pingInterval: 25000
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (token) {
        // Verify JWT token for authenticated connections
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        
        if (user && user.isActive) {
          socket.userId = user._id.toString();
          socket.userRole = user.role;
          socket.isAuthenticated = true;
        }
      }
      
      // Allow unauthenticated connections for public displays
      next();
    } catch (error) {
      console.log('Socket authentication failed:', error.message);
      // Still allow connection but mark as unauthenticated
      socket.isAuthenticated = false;
      next();
    }
  });

  // Handle socket connections
  io.on('connection', (socket) => {
    const userInfo = socket.isAuthenticated ? 
      `User ${socket.userId} (${socket.userRole})` : 
      'Public connection';
    
    console.log(`Socket connected: ${socket.id} - ${userInfo}`);

    // Join appropriate rooms based on user role
    if (socket.isAuthenticated) {
      socket.join('authenticated');
      socket.join(`role:${socket.userRole}`);
    } else {
      socket.join('public');
    }

    // Handle queue subscription for waiting room displays
    socket.on('subscribe:waiting-room', () => {
      socket.join('waiting-room');
      console.log(`Socket ${socket.id} subscribed to waiting room updates`);
    });

    // Handle token tracking subscription
    socket.on('subscribe:token-tracking', (tokenNumber) => {
      if (tokenNumber) {
        socket.join(`token:${tokenNumber}`);
        console.log(`Socket ${socket.id} subscribed to token ${tokenNumber} updates`);
      }
    });

    // Handle dashboard subscription (authenticated only)
    socket.on('subscribe:dashboard', () => {
      if (socket.isAuthenticated) {
        socket.join('dashboard');
        console.log(`Socket ${socket.id} subscribed to dashboard updates`);
      }
    });

    // Handle analytics subscription (authenticated only)
    socket.on('subscribe:analytics', () => {
      if (socket.isAuthenticated && socket.userRole !== 'patient') {
        socket.join('analytics');
        console.log(`Socket ${socket.id} subscribed to analytics updates`);
      }
    });

    // Handle Guardian subscription (authenticated only)
    socket.on('subscribe:guardian', () => {
      if (socket.isAuthenticated && ['admin', 'receptionist', 'doctor'].includes(socket.userRole)) {
        socket.join('guardian');
        console.log(`Socket ${socket.id} subscribed to Guardian updates`);
      }
    });

    // Handle doctor delay requests
    socket.on('doctorDelay', (data) => {
      if (socket.isAuthenticated && ['doctor', 'admin'].includes(socket.userRole)) {
        const { minutes } = data;
        if (minutes && minutes > 0 && minutes <= 60) {
          // Import and call the delay update function
          const delayUpdate = {
            type: 'doctor_delay_update',
            additionalMinutes: minutes,
            message: `Doctor requires ${minutes} additional minutes. Wait times have been updated.`,
            timestamp: new Date().toISOString()
          };

          // Broadcast to all clients
          io.emit('doctorDelayUpdate', delayUpdate);
          
          // Also trigger queue update
          emitQueueUpdate({ 
            type: 'delay_update',
            minutes 
          });

          console.log(`Doctor delay processed: +${minutes} minutes by ${socket.userRole}`);
        }
      }
    });

    // Handle unsubscription
    socket.on('unsubscribe', (channel) => {
      socket.leave(channel);
      console.log(`Socket ${socket.id} unsubscribed from ${channel}`);
    });

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      console.log(`Socket disconnected: ${socket.id} - Reason: ${reason}`);
    });

    // Handle client errors
    socket.on('error', (error) => {
      console.error(`Socket error from ${socket.id}:`, error);
    });

    // Send initial connection confirmation
    socket.emit('connected', {
      socketId: socket.id,
      authenticated: socket.isAuthenticated,
      role: socket.userRole || 'public',
      timestamp: new Date().toISOString()
    });
  });

  console.log('Socket.IO server initialized');
  return io;
};

// Emit queue update to all subscribed clients
export const emitQueueUpdate = (data = null) => {
  if (!io) return;

  const updateData = {
    type: 'queue_updated',
    timestamp: new Date().toISOString(),
    data
  };

  // Send to different rooms with appropriate data
  io.to('waiting-room').emit('queueUpdated', updateData);
  io.to('dashboard').emit('queueUpdated', updateData);
  io.to('public').emit('queueUpdated', updateData);

  console.log('Queue update broadcasted to all clients');
};

// Emit current token change
export const emitCurrentTokenUpdate = (tokenNumber) => {
  if (!io) return;

  const updateData = {
    type: 'current_token_updated',
    currentToken: tokenNumber,
    timestamp: new Date().toISOString()
  };

  io.emit('currentTokenUpdated', updateData);
  
  console.log(`Current token update broadcasted: ${tokenNumber || 'None'}`);
};

// Emit patient-specific updates
export const emitPatientUpdate = (tokenNumber, patientData) => {
  if (!io) return;

  const updateData = {
    type: 'patient_updated',
    tokenNumber,
    patient: patientData,
    timestamp: new Date().toISOString()
  };

  // Send to specific token subscribers
  io.to(`token:${tokenNumber}`).emit('patientUpdated', updateData);
  
  // Also send to general queue subscribers
  emitQueueUpdate(updateData);

  console.log(`Patient update sent for token ${tokenNumber}`);
};

// Emit analytics updates
export const emitAnalyticsUpdate = (analyticsData) => {
  if (!io) return;

  const updateData = {
    type: 'analytics_updated',
    data: analyticsData,
    timestamp: new Date().toISOString()
  };

  io.to('analytics').emit('analyticsUpdated', updateData);
  io.to('dashboard').emit('analyticsUpdated', updateData);

  console.log('Analytics update broadcasted');
};

// Emit system notifications
export const emitNotification = (message, type = 'info', targetRoles = []) => {
  if (!io) return;

  const notification = {
    type: 'notification',
    message,
    level: type, // info, warning, error, success
    timestamp: new Date().toISOString()
  };

  if (targetRoles.length > 0) {
    // Send to specific roles
    targetRoles.forEach(role => {
      io.to(`role:${role}`).emit('notification', notification);
    });
  } else {
    // Send to all authenticated users
    io.to('authenticated').emit('notification', notification);
  }

  console.log(`Notification sent: ${message} (${type})`);
};

// Emit Guardian alert
export const emitGuardianAlert = (alert) => {
  if (!io) return;

  const guardianAlert = {
    type: 'guardian_alert',
    alert,
    timestamp: new Date().toISOString()
  };

  // Send to dashboard and analytics subscribers
  io.to('dashboard').emit('guardianAlert', guardianAlert);
  io.to('analytics').emit('guardianAlert', guardianAlert);
  
  // Send critical alerts to all authenticated users
  if (alert.severity === 'critical') {
    io.to('authenticated').emit('guardianAlert', guardianAlert);
  }

  console.log(`Guardian alert sent: ${alert.title} (${alert.severity})`);
};

// Emit doctor delay update
export const emitDoctorDelayUpdate = (minutes, message) => {
  if (!io) return;

  const delayUpdate = {
    type: 'doctor_delay_update',
    additionalMinutes: minutes,
    message,
    timestamp: new Date().toISOString()
  };

  // Broadcast to all clients
  io.emit('doctorDelayUpdate', delayUpdate);
  
  // Also trigger queue update
  emitQueueUpdate({ 
    type: 'delay_update',
    minutes 
  });

  console.log(`Doctor delay update sent: +${minutes} minutes`);
};

// Emit Guardian recommendation
export const emitGuardianRecommendation = (recommendation) => {
  if (!io) return;

  const recommendationData = {
    type: 'guardian_recommendation',
    recommendation,
    timestamp: new Date().toISOString()
  };

  io.to('dashboard').emit('guardianRecommendation', recommendationData);
  io.to(`role:admin`).emit('guardianRecommendation', recommendationData);
  io.to(`role:receptionist`).emit('guardianRecommendation', recommendationData);

  console.log(`Guardian recommendation sent: ${recommendation.title || 'New recommendation'}`);
};

// Emit emergency alert
export const emitEmergencyAlert = (patientData) => {
  if (!io) return;

  const alert = {
    type: 'emergency_alert',
    patient: patientData,
    timestamp: new Date().toISOString()
  };

  // Send to all authenticated users (high priority)
  io.to('authenticated').emit('emergencyAlert', alert);

  console.log(`Emergency alert sent for token ${patientData.tokenNumber}`);
};

// Get real-time connection statistics
export const getConnectionStats = () => {
  if (!io) return null;

  const sockets = io.sockets.sockets;
  const stats = {
    total: sockets.size,
    authenticated: 0,
    public: 0,
    byRole: {},
    rooms: {}
  };

  sockets.forEach(socket => {
    if (socket.isAuthenticated) {
      stats.authenticated++;
      stats.byRole[socket.userRole] = (stats.byRole[socket.userRole] || 0) + 1;
    } else {
      stats.public++;
    }
  });

  // Get room statistics
  const rooms = io.sockets.adapter.rooms;
  rooms.forEach((clients, room) => {
    if (!room.startsWith('socket-')) { // Exclude socket ID rooms
      stats.rooms[room] = clients.size;
    }
  });

  return stats;
};

// Broadcast server status
export const broadcastServerStatus = (status = 'online') => {
  if (!io) return;

  const statusData = {
    type: 'server_status',
    status,
    timestamp: new Date().toISOString(),
    connections: getConnectionStats()
  };

  io.emit('serverStatus', statusData);
  console.log(`Server status broadcasted: ${status}`);
};

// Handle graceful shutdown
export const closeSocket = () => {
  if (io) {
    console.log('Closing Socket.IO server...');
    
    // Notify clients of server shutdown
    broadcastServerStatus('shutting_down');
    
    // Give clients time to receive the message
    setTimeout(() => {
      io.close((err) => {
        if (err) {
          console.error('Error closing Socket.IO server:', err);
        } else {
          console.log('Socket.IO server closed successfully');
        }
      });
    }, 1000);
  }
};

// Export io instance for use in other modules
export const getIO = () => io;