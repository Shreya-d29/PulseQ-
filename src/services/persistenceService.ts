/**
 * ============================================================
 * Persistence Service - Local Data Storage
 * Handles saving and retrieving patient data from localStorage
 * ============================================================
 */

import type { Patient } from '@/store/types';

const STORAGE_KEYS = {
  PATIENTS: 'pulseq_patients',
  QUEUE_STATE: 'pulseq_queue_state',
  SETTINGS: 'pulseq_settings',
  ANALYTICS: 'pulseq_analytics'
};

interface StoredPatientData {
  patients: Patient[];
  lastUpdated: string;
  totalServed: number;
}

interface QueueState {
  currentServingId: string | null;
  nextPatientId: string | null;
  lastUpdated: string;
}

class PersistenceService {
  /**
   * Save all patients to localStorage
   */
  savePatients(patients: Patient[]): void {
    try {
      const data: StoredPatientData = {
        patients,
        lastUpdated: new Date().toISOString(),
        totalServed: patients.filter(p => p.status === 'completed').length
      };
      localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(data));
      console.log('✅ Patient data saved to localStorage');
    } catch (error) {
      console.error('❌ Failed to save patient data:', error);
    }
  }

  /**
   * Load patients from localStorage
   */
  loadPatients(): Patient[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PATIENTS);
      if (data) {
        const parsed: StoredPatientData = JSON.parse(data);
        console.log(`✅ Loaded ${parsed.patients.length} patients from localStorage`);
        return parsed.patients;
      }
    } catch (error) {
      console.error('❌ Failed to load patient data:', error);
    }
    return [];
  }

  /**
   * Add a single patient (incremental save)
   */
  addPatient(patient: Patient): void {
    try {
      const patients = this.loadPatients();
      const exists = patients.find(p => p.id === patient.id);
      
      if (!exists) {
        patients.push(patient);
        this.savePatients(patients);
      }
    } catch (error) {
      console.error('❌ Failed to add patient:', error);
    }
  }

  /**
   * Update a single patient
   */
  updatePatient(patient: Patient): void {
    try {
      const patients = this.loadPatients();
      const index = patients.findIndex(p => p.id === patient.id);
      
      if (index !== -1) {
        patients[index] = patient;
        this.savePatients(patients);
      }
    } catch (error) {
      console.error('❌ Failed to update patient:', error);
    }
  }

  /**
   * Remove a patient
   */
  removePatient(patientId: string): void {
    try {
      const patients = this.loadPatients();
      const filtered = patients.filter(p => p.id !== patientId);
      this.savePatients(filtered);
    } catch (error) {
      console.error('❌ Failed to remove patient:', error);
    }
  }

  /**
   * Get patient by token number
   */
  getPatientByToken(tokenNumber: number): Patient | undefined {
    try {
      const patients = this.loadPatients();
      return patients.find(p => p.tokenNumber === tokenNumber);
    } catch (error) {
      console.error('❌ Failed to get patient by token:', error);
      return undefined;
    }
  }

  /**
   * Save queue state
   */
  saveQueueState(state: QueueState): void {
    try {
      localStorage.setItem(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(state));
    } catch (error) {
      console.error('❌ Failed to save queue state:', error);
    }
  }

  /**
   * Load queue state
   */
  loadQueueState(): QueueState | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.QUEUE_STATE);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Failed to load queue state:', error);
      return null;
    }
  }

  /**
   * Save daily statistics
   */
  saveDailyStats(stats: any): void {
    try {
      const today = new Date().toISOString().split('T')[0];
      const key = `${STORAGE_KEYS.ANALYTICS}_${today}`;
      localStorage.setItem(key, JSON.stringify({
        ...stats,
        date: today,
        timestamp: new Date().toISOString()
      }));
    } catch (error) {
      console.error('❌ Failed to save daily stats:', error);
    }
  }

  /**
   * Get daily statistics
   */
  getDailyStats(): any {
    try {
      const today = new Date().toISOString().split('T')[0];
      const key = `${STORAGE_KEYS.ANALYTICS}_${today}`;
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('❌ Failed to get daily stats:', error);
      return null;
    }
  }

  /**
   * Export all patient data as JSON
   */
  exportPatientData(): string {
    try {
      const patients = this.loadPatients();
      const stats = this.getDailyStats();
      return JSON.stringify(
        {
          export: 'PulseQ Patient Data Export',
          exportDate: new Date().toISOString(),
          patients,
          dailyStats: stats
        },
        null,
        2
      );
    } catch (error) {
      console.error('❌ Failed to export data:', error);
      return '';
    }
  }

  /**
   * Import patient data from JSON
   */
  importPatientData(jsonData: string): boolean {
    try {
      const data = JSON.parse(jsonData);
      if (data.patients && Array.isArray(data.patients)) {
        this.savePatients(data.patients);
        if (data.dailyStats) {
          this.saveDailyStats(data.dailyStats);
        }
        console.log('✅ Patient data imported successfully');
        return true;
      }
    } catch (error) {
      console.error('❌ Failed to import data:', error);
    }
    return false;
  }

  /**
   * Clear all data
   */
  clearAllData(): void {
    try {
      Object.values(STORAGE_KEYS).forEach(key => {
        localStorage.removeItem(key);
      });
      console.log('✅ All localStorage data cleared');
    } catch (error) {
      console.error('❌ Failed to clear data:', error);
    }
  }

  /**
   * Get storage usage stats
   */
  getStorageStats(): { used: number; available: number; percentage: number } {
    try {
      let used = 0;
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          used += localStorage.getItem(key)?.length || 0;
        }
      }
      
      // Rough estimate of localStorage quota (usually 5-10MB)
      const available = 5 * 1024 * 1024; // 5MB estimate
      
      return {
        used,
        available,
        percentage: (used / available) * 100
      };
    } catch (error) {
      console.error('❌ Failed to get storage stats:', error);
      return { used: 0, available: 0, percentage: 0 };
    }
  }
}

export const persistenceService = new PersistenceService();
