// ============================================================
// Backend Connected Store - New Implementation
// Replaces the old simulated store with real API calls
// ============================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import toast from 'react-hot-toast';
import type { Patient, Priority, Settings, DailyAnalytics, WaitPrediction, User } from './types';
import { authAPI, patientAPI, settingsAPI, analyticsAPI } from '@/services/api';
import { socketService } from '@/services/socket';

interface QueueState {
  // Auth
  user: User | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<boolean>;

  // Patient queue
  patients: Patient[];
  nextTokenNumber: number;
  settings: Settings;
  completedHistory: Patient[];
  loading: boolean;
  error: string | null;

  // Actions
  fetchPatients: () => Promise<void>;
  addPatient: (name: string, phone: string, priority: Priority) => Promise<Patient>;
  addPatientByToken: (tokenNumber: number, name?: string) => Promise<Patient>;
  callNext: () => Promise<Patient | null>;
  completePatient: (id: string) => Promise<void>;
  removePatient: (id: string) => Promise<void>;
  updateSettings: (settings: Partial<Settings>) => Promise<void>;

  // Computed helpers
  getWaitingPatients: () => Patient[];
  getServingPatient: () => Patient | undefined;
  getQueuePosition: (tokenNumber: number) => number;
  predictWaitTime: (tokenNumber?: number) => WaitPrediction;
  getAnalytics: () => Promise<DailyAnalytics>;

  // Real-time updates
  subscribeToUpdates: () => () => void;
  
  // Utility actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

// Priority weight for sorting: emergency > senior > normal
const priorityWeight: Record<Priority, number> = {
  emergency: 0,
  senior: 1,
  normal: 2,
};

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      // ---- Auth ----
      user: null,
      loading: false,
      error: null,

      login: async (username: string, password: string): Promise<boolean> => {
        try {
          set({ loading: true, error: null });
          
          const { user } = await authAPI.login(username, password);
          
          set({ user, loading: false });
          
          // Connect to socket with auth
          socketService.connect();
          
          // Fetch initial data
          await get().fetchPatients();
          
          toast.success('Login successful');
          return true;
        } catch (error) {
          set({ 
            loading: false, 
            error: error instanceof Error ? error.message : 'Login failed',
            user: null 
          });
          return false;
        }
      },

      logout: async (): Promise<void> => {
        try {
          await authAPI.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          set({ 
            user: null, 
            patients: [], 
            completedHistory: [],
            error: null 
          });
          socketService.disconnect();
        }
      },

      checkAuth: async (): Promise<boolean> => {
        try {
          const isValid = await authAPI.verifyToken();
          if (!isValid) {
            set({ user: null });
            return false;
          }
          
          const user = await authAPI.getCurrentUser();
          set({ user });
          
          // Connect to socket and fetch data
          socketService.connect();
          await get().fetchPatients();
          
          return true;
        } catch (error) {
          set({ user: null });
          return false;
        }
      },

      // ---- Queue State ----
      patients: [],
      nextTokenNumber: 1,
      completedHistory: [],

      settings: {
        averageConsultationTime: 15,
        language: 'en',
        darkMode: false,
        voiceEnabled: true,
      },

      // ---- Actions ----
      fetchPatients: async (): Promise<void> => {
        try {
          set({ loading: true, error: null });
          
          const { patients, queue } = await patientAPI.getPatients();
          
          // Combine waiting, serving, and completed patients
          const allPatients = [
            ...queue.waiting,
            ...(queue.serving ? [queue.serving] : []),
            ...queue.completed
          ];
          
          // Get next token number
          const maxToken = Math.max(0, ...allPatients.map(p => p.tokenNumber));
          
          set({
            patients: allPatients,
            completedHistory: queue.completed,
            nextTokenNumber: maxToken + 1,
            loading: false
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch patients';
          set({ error: message, loading: false });
          toast.error(message);
        }
      },
    }),
    {
      name: 'queue-backend-storage',
      partialize: (state) => ({
        user: state.user,
        settings: state.settings,
      }),
    }
  )
);