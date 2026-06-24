// ============================================================
// Seed Data - Pre-populate queue with demo patients
// Used for showcasing the application
// ============================================================

import { useQueueStore } from '@/store/queueStore';
import type { Priority } from '@/store/types';

const DEMO_PATIENTS: { name: string; phone: string; priority: Priority }[] = [
  { name: 'Rajesh Kumar', phone: '9876543210', priority: 'normal' },
  { name: 'Priya Sharma', phone: '9876543211', priority: 'senior' },
  { name: 'Amit Patel', phone: '9876543212', priority: 'normal' },
  { name: 'Sunita Devi', phone: '9876543213', priority: 'emergency' },
  { name: 'Vikram Singh', phone: '9876543214', priority: 'normal' },
  { name: 'Meera Joshi', phone: '9876543215', priority: 'senior' },
  { name: 'Rahul Verma', phone: '9876543216', priority: 'normal' },
  { name: 'Anita Gupta', phone: '9876543217', priority: 'normal' },
];

export function seedDemoData(): void {
  const store = useQueueStore.getState();

  // Only seed if queue is empty and no history
  if (store.patients.length > 0 || store.completedHistory.length > 0) return;

  // Add demo patients with slight time offsets
  DEMO_PATIENTS.forEach((patient, _i) => {
    store.addPatient(patient.name, patient.phone, patient.priority);
  });
}
