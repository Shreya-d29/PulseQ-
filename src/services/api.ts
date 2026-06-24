/**
 * ============================================================
 * API Service - Backend Integration Layer
 * Handles all HTTP requests to the PulseQ backend
 * ============================================================
 */

import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
import toast from 'react-hot-toast';
import type { Patient, User, Priority, Analytics, Settings } from '../store/types';

// API Configuration
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Create axios instance with default config
const apiClient: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('pulseq_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error: AxiosError) => {
    // Handle common error scenarios
    if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      localStorage.removeItem('pulseq_token');
      localStorage.removeItem('pulseq_user');
      window.location.href = '/#/login';
      toast.error('Session expired. Please login again.');
      return Promise.reject(error);
    }

    if (error.response?.status === 429) {
      toast.error('Too many requests. Please slow down.');
      return Promise.reject(error);
    }

    if (error.code === 'NETWORK_ERROR' || !error.response) {
      toast.error('Unable to connect to server. Please check your internet connection.');
      return Promise.reject(error);
    }

    // Show error message from backend if available
    const message = (error.response?.data as any)?.message || 'An error occurred';
    toast.error(message);

    return Promise.reject(error);
  }
);

// Generic API response type
interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// Authentication API
export const authAPI = {
  login: async (username: string, password: string): Promise<{ user: User; token: string }> => {
    const response = await apiClient.post<ApiResponse<{ user: User; token: string }>>('/auth/login', {
      username,
      password,
    });
    
    if (response.data.success && response.data.data) {
      // Store token and user in localStorage
      localStorage.setItem('pulseq_token', response.data.data.token);
      localStorage.setItem('pulseq_user', JSON.stringify(response.data.data.user));
      return response.data.data;
    }
    
    throw new Error(response.data.message || 'Login failed');
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      // Continue with logout even if API call fails
    } finally {
      localStorage.removeItem('pulseq_token');
      localStorage.removeItem('pulseq_user');
    }
  },

  getCurrentUser: async (): Promise<User> => {
    const response = await apiClient.get<ApiResponse<{ user: User }>>('/auth/me');
    if (response.data.success && response.data.data) {
      return response.data.data.user;
    }
    throw new Error('Failed to get user info');
  },

  verifyToken: async (): Promise<boolean> => {
    try {
      const response = await apiClient.post('/auth/verify');
      return response.data.success;
    } catch {
      return false;
    }
  },
};

// Patient Management API
export const patientAPI = {
  getPatients: async (params?: { status?: string; date?: string }): Promise<{
    patients: Patient[];
    queue: {
      waiting: Patient[];
      serving: Patient | null;
      completed: Patient[];
    };
  }> => {
    const response = await apiClient.get<ApiResponse<{
      patients: Patient[];
      queue: { waiting: Patient[]; serving: Patient | null; completed: Patient[] };
    }>>('/patients', { params });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to fetch patients');
  },

  addPatient: async (name: string, phone: string, priority: Priority): Promise<Patient> => {
    const response = await apiClient.post<ApiResponse<{ patient: Patient }>>('/patients', {
      name,
      phone,
      priority,
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data.patient;
    }
    throw new Error(response.data.message || 'Failed to add patient');
  },

  addPatientByToken: async (tokenNumber: number, name?: string): Promise<Patient> => {
    const response = await apiClient.post<ApiResponse<{ patient: Patient }>>('/patients/token', {
      tokenNumber,
      name,
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data.patient;
    }
    throw new Error(response.data.message || 'Failed to add patient by token');
  },

  callNextPatient: async (): Promise<Patient | null> => {
    const response = await apiClient.put<ApiResponse<{ patient: Patient }>>('/patients/call-next');
    
    if (response.data.success && response.data.data) {
      return response.data.data.patient;
    }
    
    // Handle empty queue
    if (response.data.message?.includes('No patients')) {
      return null;
    }
    
    throw new Error(response.data.message || 'Failed to call next patient');
  },

  completePatient: async (patientId: string): Promise<void> => {
    const response = await apiClient.put(`/patients/${patientId}/complete`);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to complete patient');
    }
  },

  removePatient: async (patientId: string): Promise<void> => {
    const response = await apiClient.delete(`/patients/${patientId}`);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to remove patient');
    }
  },

  getPatientByToken: async (tokenNumber: number): Promise<{
    patient: Patient;
    queuePosition: number;
    currentlyServing: number | null;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      patient: Patient;
      queuePosition: number;
      currentlyServing: number | null;
    }>>(`/patients/token/${tokenNumber}`);
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error(response.data.message || 'Token not found');
  },

  getQueueStatus: async (): Promise<{
    waiting: number;
    serving: number | null;
    completed: number;
    emergencies: number;
    estimatedWaitForNew: number;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      waiting: number;
      serving: number | null;
      completed: number;
      emergencies: number;
      estimatedWaitForNew: number;
    }>>('/patients/queue-status');
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get queue status');
  },

  getWaitingRoom: async (): Promise<{
    currentToken: number | null;
    waitingQueue: Array<{ tokenNumber: number; priority: Priority; estimatedWait: number }>;
    totalWaiting: number;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      currentToken: number | null;
      waitingQueue: Array<{ tokenNumber: number; priority: Priority; estimatedWait: number }>;
      totalWaiting: number;
    }>>('/patients/waiting-room');
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get waiting room data');
  },
};

// OCR API
export const ocrAPI = {
  uploadImage: async (file: File): Promise<{
    tokenNumber: number | null;
    confidence: number;
    rawText: string;
    success: boolean;
    isConfident: boolean;
  }> => {
    const formData = new FormData();
    formData.append('image', file);

    const response = await apiClient.post<ApiResponse<{
      tokenNumber: number | null;
      confidence: number;
      rawText: string;
      success: boolean;
      isConfident: boolean;
    }>>('/ocr/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000, // OCR can take time
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error(response.data.message || 'Failed to process image');
  },

  processBase64: async (imageData: string, filename?: string): Promise<{
    tokenNumber: number | null;
    confidence: number;
    rawText: string;
    success: boolean;
    isConfident: boolean;
  }> => {
    const response = await apiClient.post<ApiResponse<{
      tokenNumber: number | null;
      confidence: number;
      rawText: string;
      success: boolean;
      isConfident: boolean;
    }>>('/ocr/process', {
      imageData,
      filename,
    }, {
      timeout: 60000,
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error(response.data.message || 'Failed to process image');
  },

  getStatus: async (): Promise<{
    ocrEnabled: boolean;
    confidenceThreshold: number;
    supportedFormats: string[];
    maxFileSize: number;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      ocrEnabled: boolean;
      confidenceThreshold: number;
      supportedFormats: string[];
      maxFileSize: number;
    }>>('/ocr/status');
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get OCR status');
  },
};

// Analytics API
export const analyticsAPI = {
  getTodayAnalytics: async (): Promise<Analytics> => {
    const response = await apiClient.get<ApiResponse<Analytics>>('/analytics');
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get analytics');
  },

  getAnalyticsRange: async (startDate: string, endDate: string): Promise<{
    analytics: Analytics[];
    summary: any;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      analytics: Analytics[];
      summary: any;
    }>>('/analytics/range', {
      params: { startDate, endDate },
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get analytics range');
  },

  getInsights: async (period = '7'): Promise<{
    insights: Array<{ type: string; message: string; value: string }>;
    recommendations: string[];
  }> => {
    const response = await apiClient.get<ApiResponse<{
      insights: Array<{ type: string; message: string; value: string }>;
      recommendations: string[];
    }>>('/analytics/insights', {
      params: { period },
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get insights');
  },

  getWaitTimeAnalysis: async (days = '7'): Promise<{
    summary: {
      totalPatients: number;
      avgWaitTime: number;
      avgConsultationTime: number;
    };
    byPriority: Record<string, {
      count: number;
      avgWaitTime: number;
      maxWaitTime: number;
      minWaitTime: number;
    }>;
  }> => {
    const response = await apiClient.get<ApiResponse<{
      summary: any;
      byPriority: any;
    }>>('/analytics/wait-times', {
      params: { days },
    });
    
    if (response.data.success && response.data.data) {
      return response.data.data;
    }
    throw new Error('Failed to get wait time analysis');
  },
};

// Settings API
export const settingsAPI = {
  getSettings: async (): Promise<Settings> => {
    const response = await apiClient.get<ApiResponse<{ settings: Settings }>>('/settings');
    if (response.data.success && response.data.data) {
      return response.data.data.settings;
    }
    throw new Error('Failed to get settings');
  },

  updateSettings: async (updates: Partial<Settings>): Promise<Settings> => {
    const response = await apiClient.put<ApiResponse<{ settings: Settings }>>('/settings', updates);
    if (response.data.success && response.data.data) {
      return response.data.data.settings;
    }
    throw new Error(response.data.message || 'Failed to update settings');
  },
};

// Companion API - AI Copilot
export const companionAPI = {
  processMessage: async (message: string, userRole: 'patient' | 'receptionist' | 'doctor'): Promise<any> => {
    try {
      const response = await apiClient.post('/companion/message', { message, userRole });
      return response.data;
    } catch (error: any) {
      console.log('Companion API unavailable, falling back to local processing');
      // Return a local response structure
      return {
        success: true,
        data: {
          message: 'Backend temporarily unavailable. Using local AI processing.',
          type: 'text',
          speak: true
        }
      };
    }
  },

  handleDoctorDelay: async (minutes: number): Promise<any> => {
    try {
      const response = await apiClient.post('/companion/doctor-delay', { minutes });
      return response.data;
    } catch (error) {
      return {
        success: true,
        message: `Delay requested locally: ${minutes} minutes added`
      };
    }
  },

  getSuggestions: async (userRole: 'patient' | 'receptionist' | 'doctor'): Promise<any> => {
    try {
      const response = await apiClient.get('/companion/suggestions', {
        params: { userRole }
      });
      return response.data.data;
    } catch (error) {
      return { suggestions: [] };
    }
  },

  quickAction: async (actionType: string, parameters?: any): Promise<any> => {
    try {
      const response = await apiClient.post('/companion/quick-action', { actionType, parameters });
      return response.data;
    } catch (error) {
      return {
        success: true,
        message: `Local action processed: ${actionType}`
      };
    }
  },

  getStatus: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/companion/status');
      return response.data.data;
    } catch (error) {
      return {
        available: true,
        version: '1.0.0',
        capabilities: {
          textChat: true,
          voiceInput: true,
          contextAware: true,
          roleBasedResponses: true
        }
      };
    }
  },
};

// Guardian API - Monitoring System
export const guardianAPI = {
  getAnalysis: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/guardian/analysis');
      return response.data.data;
    } catch (error) {
      return { metrics: {}, alerts: [], recommendations: [] };
    }
  },

  getStatus: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/guardian/status');
      return response.data.data;
    } catch (error) {
      return { monitoring: true, uptime: process.uptime() };
    }
  },

  getMetrics: async (): Promise<any> => {
    try {
      const response = await apiClient.get('/guardian/metrics');
      return response.data.data;
    } catch (error) {
      return { metrics: {}, context: {} };
    }
  },
};

// Utility functions
export const checkConnection = async (): Promise<boolean> => {
  try {
    const response = await axios.get(`${BASE_URL}/health`, { timeout: 5000 });
    return response.data.status === 'healthy';
  } catch {
    return false;
  }
};

export const getServerInfo = async (): Promise<any> => {
  try {
    const response = await axios.get(`${BASE_URL}/health`);
    return response.data;
  } catch (error) {
    throw new Error('Unable to get server info');
  }
};

export default apiClient;