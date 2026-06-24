/**
 * ============================================================
 * Socket.IO Service - Real-time Communication
 * Handles WebSocket connections for live queue updates
 * ============================================================
 */

import { io, Socket } from 'socket.io-client';
import toast from 'react-hot-toast';

// Socket configuration
const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  // Event listeners storage
  private eventListeners: Map<string, Set<(...args: any[]) => void>> = new Map();

  /**
   * Connect to Socket.IO server
   */
  connect(): void {
    if (this.socket?.connected) {
      console.log('Socket already connected');
      return;
    }

    const token = localStorage.getItem('pulseq_token');

    this.socket = io(SOCKET_URL, {
      auth: {
        token: token || undefined,
      },
      transports: ['websocket', 'polling'],
      timeout: 20000,
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: this.reconnectDelay,
      reconnectionDelayMax: 5000,
    });

    this.setupEventHandlers();
  }

  /**
   * Setup socket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.socket) return;

    // Connection events
    this.socket.on('connect', () => {
      console.log('🟢 Socket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
      
      // Notify success if this was a reconnection
      if (this.reconnectAttempts > 0) {
        toast.success('Reconnected to server');
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔴 Socket disconnected:', reason);
      
      if (reason === 'io server disconnect') {
        // Server initiated disconnect - reconnect manually
        this.socket?.connect();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔴 Socket connection error:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts === 1) {
        toast.error('Lost connection to server. Attempting to reconnect...');
      }
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        toast.error('Unable to connect to server. Please refresh the page.');
      }
    });

    // Server status events
    this.socket.on('serverStatus', (data) => {
      console.log('Server status update:', data);
      
      if (data.status === 'shutting_down') {
        toast('Server is shutting down for maintenance', {
          icon: '🔧',
          duration: 5000,
        });
      }
    });

    // Connection confirmation
    this.socket.on('connected', (data) => {
      console.log('Socket connection confirmed:', data);
    });

    // Error handling
    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
      toast.error('Connection error occurred');
    });
  }

  /**
   * Disconnect from server
   */
  disconnect(): void {
    if (this.socket) {
      console.log('🔌 Disconnecting socket...');
      this.socket.disconnect();
      this.socket = null;
      this.eventListeners.clear();
    }
  }

  /**
   * Subscribe to queue updates
   */
  subscribeToQueue(callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    // Subscribe to queue updates
    this.socket.emit('subscribe:dashboard');
    this.socket.on('queueUpdated', callback);

    // Store listener for cleanup
    if (!this.eventListeners.has('queueUpdated')) {
      this.eventListeners.set('queueUpdated', new Set());
    }
    this.eventListeners.get('queueUpdated')!.add(callback);

    // Return unsubscribe function
    return () => {
      this.socket?.off('queueUpdated', callback);
      this.eventListeners.get('queueUpdated')?.delete(callback);
    };
  }

  /**
   * Subscribe to current token updates
   */
  subscribeToCurrentToken(callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    this.socket.on('currentTokenUpdated', callback);

    // Store listener for cleanup
    if (!this.eventListeners.has('currentTokenUpdated')) {
      this.eventListeners.set('currentTokenUpdated', new Set());
    }
    this.eventListeners.get('currentTokenUpdated')!.add(callback);

    return () => {
      this.socket?.off('currentTokenUpdated', callback);
      this.eventListeners.get('currentTokenUpdated')?.delete(callback);
    };
  }

  /**
   * Subscribe to waiting room updates (for public displays)
   */
  subscribeToWaitingRoom(callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    this.socket.emit('subscribe:waiting-room');
    this.socket.on('queueUpdated', callback);

    // Store listener for cleanup
    if (!this.eventListeners.has('waitingRoom')) {
      this.eventListeners.set('waitingRoom', new Set());
    }
    this.eventListeners.get('waitingRoom')!.add(callback);

    return () => {
      this.socket?.off('queueUpdated', callback);
      this.eventListeners.get('waitingRoom')?.delete(callback);
    };
  }

  /**
   * Subscribe to specific token tracking
   */
  subscribeToTokenTracking(tokenNumber: number, callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    this.socket.emit('subscribe:token-tracking', tokenNumber);
    this.socket.on('patientUpdated', callback);
    this.socket.on('currentTokenUpdated', callback);

    // Store listeners for cleanup
    const eventKey = `token:${tokenNumber}`;
    if (!this.eventListeners.has(eventKey)) {
      this.eventListeners.set(eventKey, new Set());
    }
    this.eventListeners.get(eventKey)!.add(callback);

    return () => {
      this.socket?.off('patientUpdated', callback);
      this.socket?.off('currentTokenUpdated', callback);
      this.eventListeners.get(eventKey)?.delete(callback);
    };
  }

  /**
   * Subscribe to analytics updates
   */
  subscribeToAnalytics(callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    this.socket.emit('subscribe:analytics');
    this.socket.on('analyticsUpdated', callback);

    // Store listener for cleanup
    if (!this.eventListeners.has('analyticsUpdated')) {
      this.eventListeners.set('analyticsUpdated', new Set());
    }
    this.eventListeners.get('analyticsUpdated')!.add(callback);

    return () => {
      this.socket?.off('analyticsUpdated', callback);
      this.eventListeners.get('analyticsUpdated')?.delete(callback);
    };
  }

  /**
   * Subscribe to system notifications
   */
  subscribeToNotifications(callback: (data: any) => void): () => void {
    if (!this.socket) {
      console.warn('Socket not connected');
      return () => {};
    }

    this.socket.on('notification', callback);
    this.socket.on('emergencyAlert', (data) => {
      // Handle emergency alerts with high priority
      toast.error(`🚨 Emergency: Token #${data.patient.tokenNumber}`, {
        duration: 10000,
      });
      callback(data);
    });

    // Store listeners for cleanup
    if (!this.eventListeners.has('notifications')) {
      this.eventListeners.set('notifications', new Set());
    }
    this.eventListeners.get('notifications')!.add(callback);

    return () => {
      this.socket?.off('notification', callback);
      this.socket?.off('emergencyAlert', callback);
      this.eventListeners.get('notifications')?.delete(callback);
    };
  }

  /**
   * Get connection status
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  /**
   * Get socket ID
   */
  getSocketId(): string | undefined {
    return this.socket?.id;
  }

  /**
   * Emit custom event to server
   */
  emit(event: string, data?: any): void {
    if (this.socket) {
      this.socket.emit(event, data);
    } else {
      console.warn('Socket not connected. Cannot emit event:', event);
    }
  }

  /**
   * Clean up all event listeners
   */
  removeAllListeners(): void {
    this.eventListeners.forEach((listeners, event) => {
      listeners.forEach(listener => {
        this.socket?.off(event, listener);
      });
    });
    this.eventListeners.clear();
  }
}

// Create singleton instance
export const socketService = new SocketService();

// Auto-connect when imported in development
if (import.meta.env.DEV) {
  // Small delay to ensure DOM is ready
  setTimeout(() => {
    socketService.connect();
  }, 1000);
}

export default socketService;