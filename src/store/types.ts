// ============================================================
// Queue Vision Pro - Type Definitions
// ============================================================

export type Priority = 'normal' | 'senior' | 'emergency';
export type PatientStatus = 'waiting' | 'serving' | 'completed';
export type Language = 'en' | 'hi' | 'mr';

export interface Patient {
  id: string;
  tokenNumber: number;
  name: string;
  phone: string;
  priority: Priority;
  status: PatientStatus;
  arrivalTime: Date;
  consultationStart?: Date;
  consultationEnd?: Date;
  estimatedWait: number;
}

export interface Settings {
  averageConsultationTime: number;
  language: Language;
  darkMode: boolean;
  voiceEnabled: boolean;
}

export interface Analytics {
  date: Date;
  patientsServed: number;
  averageConsultation: number;
  peakHour: string;
}

export interface DailyAnalytics {
  date: string;
  patientsServed: number;
  averageConsultation: number;
  peakHour: string;
  hourlyTraffic: { hour: string; count: number }[];
  priorityDistribution: { name: string; value: number }[];
  waitTimeTrend: { time: string; wait: number }[];
}

export interface WaitPrediction {
  estimatedWait: number;
  confidence: number;
}

export interface User {
  username: string;
  role: string;
  token: string;
}

export interface OCRResult {
  tokenNumber: number | null;
  confidence: number;
  rawText: string;
  success: boolean;
}
