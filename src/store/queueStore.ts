// ============================================================
// Queue Vision Pro - Zustand Store (simulates full backend)
// Handles queue management, priority sorting, AI predictions
// ============================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistenceService } from '@/services/persistenceService';
import type { Patient, Priority, Settings, DailyAnalytics, WaitPrediction, User } from './types';

// Generate unique IDs
const generateId = () => Math.random().toString(36).substring(2, 15) + Date.now().toString(36);

// Priority weight for sorting: emergency > senior > normal
const priorityWeight: Record<Priority, number> = {
  emergency: 0,
  senior: 1,
  normal: 2,
};

interface QueueState {
  // Auth
  user: User | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;

  // Patient queue
  patients: Patient[];
  nextTokenNumber: number;
  settings: Settings;
  completedHistory: Patient[];

  // Actions
  addPatient: (name: string, phone: string, priority: Priority) => Patient;
  addPatientByToken: (tokenNumber: number, name?: string) => Patient;
  callNext: () => Patient | null;
  completePatient: (id: string) => void;
  removePatient: (id: string) => void;
  updateSettings: (settings: Partial<Settings>) => void;

  // Computed helpers
  getWaitingPatients: () => Patient[];
  getServingPatient: () => Patient | undefined;
  getQueuePosition: (tokenNumber: number) => number;
  predictWaitTime: (tokenNumber?: number) => WaitPrediction;
  getAnalytics: () => DailyAnalytics;

  // Event listeners (simulate Socket.IO)
  _listeners: Map<string, Set<() => void>>;
  subscribe_event: (event: string, callback: () => void) => () => void;
  _emit: (event: string) => void;
}

// Default demo users
const DEMO_USERS = [
  { username: 'admin', password: 'admin123', role: 'receptionist' },
  { username: 'doctor', password: 'doctor123', role: 'doctor' },
  { username: 'receptionist', password: 'receptionist123', role: 'receptionist' },
];

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      // ---- Auth ----
      user: null,

      login: (username: string, password: string) => {
        const found = DEMO_USERS.find(
          (u) => u.username === username && u.password === password
        );
        if (found) {
          const user: User = {
            username: found.username,
            role: found.role,
            token: 'jwt_' + generateId(),
          };
          set({ user });
          return true;
        }
        return false;
      },

      logout: () => set({ user: null }),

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

      // ---- Add Patient ----
      addPatient: (name: string, phone: string, priority: Priority) => {
        const state = get();
        // Check for duplicate token
        const tokenNumber = state.nextTokenNumber;

        const newPatient: Patient = {
          id: generateId(),
          tokenNumber,
          name,
          phone,
          priority,
          status: 'waiting',
          arrivalTime: new Date(),
          estimatedWait: 0,
        };

        // Calculate estimated wait
        newPatient.estimatedWait = calculateEstimatedWait(
          [...state.patients, newPatient],
          newPatient,
          state.completedHistory,
          state.settings.averageConsultationTime
        );

        const updatedPatients = [...state.patients, newPatient];
        
        set((s) => ({
          patients: updatedPatients,
          nextTokenNumber: s.nextTokenNumber + 1,
        }));

        // Save to persistent storage
        persistenceService.savePatients(updatedPatients);

        // Recalculate all wait times
        recalculateAllWaits(get, set);
        get()._emit('queueUpdated');
        return newPatient;
      },

      // Add patient by token number (from OCR)
      addPatientByToken: (tokenNumber: number, name?: string) => {
        const state = get();
        // Check duplicate
        const exists = state.patients.find((p) => p.tokenNumber === tokenNumber);
        if (exists) throw new Error(`Token ${tokenNumber} already exists in queue`);

        const newPatient: Patient = {
          id: generateId(),
          tokenNumber,
          name: name || `Patient #${tokenNumber}`,
          phone: '',
          priority: 'normal',
          status: 'waiting',
          arrivalTime: new Date(),
          estimatedWait: 0,
        };

        newPatient.estimatedWait = calculateEstimatedWait(
          [...state.patients, newPatient],
          newPatient,
          state.completedHistory,
          state.settings.averageConsultationTime
        );

        const updatedPatients = [...state.patients, newPatient];
        
        set((s) => ({
          patients: updatedPatients,
          nextTokenNumber: Math.max(s.nextTokenNumber, tokenNumber + 1),
        }));

        // Save to persistent storage
        persistenceService.savePatients(updatedPatients);

        recalculateAllWaits(get, set);
        get()._emit('queueUpdated');
        return newPatient;
      },

      // ---- Call Next Patient ----
      callNext: () => {
        const state = get();
        // Check if someone is already being served
        const currentlyServing = state.patients.find((p) => p.status === 'serving');
        if (currentlyServing) return null;

        // Get waiting patients sorted by priority
        const waiting = getSortedWaiting(state.patients);
        if (waiting.length === 0) return null;

        const nextPatient = waiting[0];

        set((s) => ({
          patients: s.patients.map((p) =>
            p.id === nextPatient.id
              ? { ...p, status: 'serving' as const, consultationStart: new Date() }
              : p
          ),
        }));

        recalculateAllWaits(get, set);
        get()._emit('currentTokenChanged');
        get()._emit('queueUpdated');
        return { ...nextPatient, status: 'serving' as const };
      },

      // ---- Complete Consultation ----
      completePatient: (id: string) => {
        const state = get();
        const patient = state.patients.find((p) => p.id === id);
        if (!patient) return;

        const completed: Patient = {
          ...patient,
          status: 'completed',
          consultationEnd: new Date(),
        };

        const updatedPatients = state.patients.filter((p) => p.id !== id);
        const updatedHistory = [...state.completedHistory, completed];

        set((s) => ({
          patients: updatedPatients,
          completedHistory: updatedHistory,
        }));

        // Save updated patients to persistent storage
        persistenceService.savePatients(updatedPatients);

        recalculateAllWaits(get, set);
        get()._emit('queueUpdated');
        get()._emit('currentTokenChanged');
      },

      // ---- Remove Patient ----
      removePatient: (id: string) => {
        const state = get();
        const updatedPatients = state.patients.filter((p) => p.id !== id);
        
        set((s) => ({
          patients: updatedPatients,
        }));

        // Save updated patients to persistent storage
        persistenceService.savePatients(updatedPatients);

        recalculateAllWaits(get, set);
        get()._emit('queueUpdated');
      },

      // ---- Update Settings ----
      updateSettings: (newSettings: Partial<Settings>) => {
        set((s) => ({
          settings: { ...s.settings, ...newSettings },
        }));
        recalculateAllWaits(get, set);
      },

      // ---- Computed: Waiting patients sorted by priority ----
      getWaitingPatients: () => {
        return getSortedWaiting(get().patients);
      },

      // ---- Computed: Currently serving patient ----
      getServingPatient: () => {
        return get().patients.find((p) => p.status === 'serving');
      },

      // ---- Queue Position ----
      getQueuePosition: (tokenNumber: number) => {
        const waiting = getSortedWaiting(get().patients);
        const idx = waiting.findIndex((p) => p.tokenNumber === tokenNumber);
        return idx === -1 ? -1 : idx + 1;
      },

      // ---- AI Wait Prediction ----
      predictWaitTime: (tokenNumber?: number) => {
        const state = get();
        const history = state.completedHistory;
        const waiting = getSortedWaiting(state.patients);
        const serving = state.patients.find((p) => p.status === 'serving');

        // Calculate actual average from history
        let avgConsultation = state.settings.averageConsultationTime;
        let confidence = 70; // base confidence

        if (history.length > 0) {
          const durations = history
            .filter((p) => p.consultationStart && p.consultationEnd)
            .map((p) => {
              const start = new Date(p.consultationStart!).getTime();
              const end = new Date(p.consultationEnd!).getTime();
              return (end - start) / 60000; // minutes
            })
            .filter((d) => d > 0 && d < 120); // filter unreasonable values

          if (durations.length > 0) {
            avgConsultation = durations.reduce((a, b) => a + b, 0) / durations.length;
            // More history = higher confidence
            confidence = Math.min(95, 70 + durations.length * 3);
          }
        }

        // Factor in peak hours (higher wait during 10-12, 5-7)
        const hour = new Date().getHours();
        const isPeak = (hour >= 10 && hour <= 12) || (hour >= 17 && hour <= 19);
        if (isPeak) {
          avgConsultation *= 1.15;
          confidence = Math.max(60, confidence - 5);
        }

        // Current serving patient remaining time estimate
        let currentRemaining = 0;
        if (serving && serving.consultationStart) {
          const elapsed = (Date.now() - new Date(serving.consultationStart).getTime()) / 60000;
          currentRemaining = Math.max(0, avgConsultation - elapsed);
        }

        if (tokenNumber !== undefined) {
          const position = waiting.findIndex((p) => p.tokenNumber === tokenNumber);
          if (position === -1) {
            // Patient is serving or not found
            const isServing = serving?.tokenNumber === tokenNumber;
            return { estimatedWait: isServing ? 0 : -1, confidence };
          }

          // Count priority adjustments
          let waitMinutes = currentRemaining;
          for (let i = 0; i < position; i++) {
            const p = waiting[i];
            // Emergency patients get faster service estimate
            const factor = p.priority === 'emergency' ? 0.8 : p.priority === 'senior' ? 0.9 : 1;
            waitMinutes += avgConsultation * factor;
          }

          return {
            estimatedWait: Math.round(Math.max(0, waitMinutes)),
            confidence: Math.round(confidence),
          };
        }

        // General queue wait time
        const totalWait = waiting.length * avgConsultation + currentRemaining;
        return {
          estimatedWait: Math.round(Math.max(0, totalWait)),
          confidence: Math.round(confidence),
        };
      },

      // ---- Analytics ----
      getAnalytics: () => {
        const state = get();
        const today = new Date().toDateString();
        const todayCompleted = state.completedHistory.filter(
          (p) => new Date(p.arrivalTime).toDateString() === today
        );

        // Average consultation time from today
        const durations = todayCompleted
          .filter((p) => p.consultationStart && p.consultationEnd)
          .map((p) => {
            const start = new Date(p.consultationStart!).getTime();
            const end = new Date(p.consultationEnd!).getTime();
            return (end - start) / 60000;
          })
          .filter((d) => d > 0 && d < 120);

        const avgConsultation = durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : state.settings.averageConsultationTime;

        // Hourly traffic
        const hourlyMap: Record<string, number> = {};
        for (let i = 8; i <= 20; i++) {
          const label = `${i}:00`;
          hourlyMap[label] = 0;
        }

        [...todayCompleted, ...state.patients].forEach((p) => {
          const h = new Date(p.arrivalTime).getHours();
          const label = `${h}:00`;
          if (hourlyMap[label] !== undefined) {
            hourlyMap[label]++;
          }
        });

        const hourlyTraffic = Object.entries(hourlyMap).map(([hour, count]) => ({
          hour,
          count,
        }));

        // Peak hour
        const peakEntry = hourlyTraffic.reduce((max, entry) =>
          entry.count > max.count ? entry : max,
          { hour: 'N/A', count: 0 }
        );

        // Priority distribution
        const allPatients = [...todayCompleted, ...state.patients];
        const priorityDist = {
          Normal: allPatients.filter((p) => p.priority === 'normal').length,
          Senior: allPatients.filter((p) => p.priority === 'senior').length,
          Emergency: allPatients.filter((p) => p.priority === 'emergency').length,
        };

        // Wait time trend (from completed patients)
        const waitTimeTrend = todayCompleted
          .filter((p) => p.consultationStart)
          .map((p) => {
            const arrival = new Date(p.arrivalTime).getTime();
            const start = new Date(p.consultationStart!).getTime();
            const wait = Math.round((start - arrival) / 60000);
            const time = new Date(p.arrivalTime).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            return { time, wait: Math.max(0, wait) };
          });

        return {
          date: today,
          patientsServed: todayCompleted.length,
          averageConsultation: avgConsultation,
          peakHour: peakEntry.hour,
          hourlyTraffic,
          priorityDistribution: Object.entries(priorityDist).map(([name, value]) => ({
            name,
            value,
          })),
          waitTimeTrend,
        };
      },

      // ---- Event System (simulates Socket.IO) ----
      _listeners: new Map(),

      subscribe_event: (event: string, callback: () => void) => {
        const state = get();
        if (!state._listeners.has(event)) {
          state._listeners.set(event, new Set());
        }
        state._listeners.get(event)!.add(callback);
        return () => {
          state._listeners.get(event)?.delete(callback);
        };
      },

      _emit: (event: string) => {
        const state = get();
        state._listeners.get(event)?.forEach((cb) => cb());
      },
    }),
    {
      name: 'queue-vision-pro-storage',
      partialize: (state) => ({
        patients: state.patients,
        nextTokenNumber: state.nextTokenNumber,
        completedHistory: state.completedHistory.slice(-100), // Keep last 100
        settings: state.settings,
        user: state.user,
      }),
    }
  )
);

// ---- Helper Functions ----

/** Sort waiting patients by priority (emergency > senior > normal), then FIFO */
function getSortedWaiting(patients: Patient[]): Patient[] {
  return patients
    .filter((p) => p.status === 'waiting')
    .sort((a, b) => {
      const pw = priorityWeight[a.priority] - priorityWeight[b.priority];
      if (pw !== 0) return pw;
      return new Date(a.arrivalTime).getTime() - new Date(b.arrivalTime).getTime();
    });
}

/** Calculate estimated wait for a specific patient */
function calculateEstimatedWait(
  allPatients: Patient[],
  patient: Patient,
  history: Patient[],
  defaultAvg: number
): number {
  const waiting = getSortedWaiting(allPatients);
  const position = waiting.findIndex((p) => p.id === patient.id);
  if (position === -1) return 0;

  let avgConsultation = defaultAvg;
  if (history.length > 0) {
    const durations = history
      .filter((p) => p.consultationStart && p.consultationEnd)
      .map((p) => {
        const start = new Date(p.consultationStart!).getTime();
        const end = new Date(p.consultationEnd!).getTime();
        return (end - start) / 60000;
      })
      .filter((d) => d > 0 && d < 120);

    if (durations.length > 0) {
      avgConsultation = durations.reduce((a, b) => a + b, 0) / durations.length;
    }
  }

  // Account for currently serving patient
  const serving = allPatients.find((p) => p.status === 'serving');
  let currentRemaining = 0;
  if (serving && serving.consultationStart) {
    const elapsed = (Date.now() - new Date(serving.consultationStart).getTime()) / 60000;
    currentRemaining = Math.max(0, avgConsultation - elapsed);
  }

  return Math.round(position * avgConsultation + currentRemaining);
}

/** Recalculate wait times for all waiting patients */
function recalculateAllWaits(
  get: () => QueueState,
  set: (fn: (s: QueueState) => Partial<QueueState>) => void
) {
  const state = get();
  const waiting = getSortedWaiting(state.patients);

  let avgConsultation = state.settings.averageConsultationTime;
  if (state.completedHistory.length > 0) {
    const durations = state.completedHistory
      .filter((p) => p.consultationStart && p.consultationEnd)
      .map((p) => {
        const start = new Date(p.consultationStart!).getTime();
        const end = new Date(p.consultationEnd!).getTime();
        return (end - start) / 60000;
      })
      .filter((d) => d > 0 && d < 120);

    if (durations.length > 0) {
      avgConsultation = durations.reduce((a, b) => a + b, 0) / durations.length;
    }
  }

  const serving = state.patients.find((p) => p.status === 'serving');
  let currentRemaining = 0;
  if (serving?.consultationStart) {
    const elapsed = (Date.now() - new Date(serving.consultationStart).getTime()) / 60000;
    currentRemaining = Math.max(0, avgConsultation - elapsed);
  }

  const updatedIds = new Map<string, number>();
  waiting.forEach((p, i) => {
    updatedIds.set(p.id, Math.round(i * avgConsultation + currentRemaining));
  });

  if (updatedIds.size > 0) {
    set((s) => ({
      patients: s.patients.map((p) => {
        if (updatedIds.has(p.id)) {
          return { ...p, estimatedWait: updatedIds.get(p.id)! };
        }
        return p;
      }),
    }));
  }
}