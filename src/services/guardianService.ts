/**
 * ============================================================
 * Pulse Guardian Service - Intelligent Monitoring Engine
 * Analyzes clinic operations and generates proactive recommendations
 * ============================================================
 */

import { 
  AlertTriangle, 
  Clock, 
  Users, 
  TrendingUp, 
  CheckCircle,
  UserX,
  Activity,
  Zap,
  Bell
} from 'lucide-react';
import type { Patient } from '@/store/types';

interface GuardianContext {
  patients: Patient[];
  waitingPatients: Patient[];
  servingPatient: Patient | undefined;
  prediction: { estimatedWait: number; confidence: number };
  analytics: any;
}

interface GuardianAlert {
  id: string;
  type: 'emergency' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  recommendation: string;
  actions: Array<{
    label: string;
    action: () => void;
    type: 'primary' | 'secondary' | 'danger';
  }>;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
  icon: React.ComponentType<{ size?: number }>;
}

interface GuardianMetrics {
  queueLength: number;
  avgWaitTime: number;
  doctorDelay: number;
  queuePressure: 'low' | 'medium' | 'high' | 'critical';
  emergencyCount: number;
  seniorCount: number;
  peakTraffic: boolean;
  longConsultations: number;
  systemHealth: 'healthy' | 'warning' | 'critical';
}

interface GuardianAnalysis {
  metrics: GuardianMetrics;
  alerts: GuardianAlert[];
  recommendations: string[];
}

class GuardianService {
  private alertHistory: Map<string, number> = new Map();
  private lastAnalysis: Date | null = null;
  
  analyzeClinicStatus(context: GuardianContext): GuardianAnalysis {
    const { patients, waitingPatients, servingPatient, prediction, analytics } = context;
    
    // Calculate metrics
    const metrics = this.calculateMetrics(context);
    
    // Generate alerts based on analysis
    const alerts: GuardianAlert[] = [];
    
    // 1. Emergency Patient Detection
    const emergencyAlerts = this.checkEmergencyPatients(waitingPatients);
    alerts.push(...emergencyAlerts);
    
    // 2. Senior Citizen Monitoring
    const seniorAlerts = this.checkSeniorCitizens(waitingPatients);
    alerts.push(...seniorAlerts);
    
    // 3. Queue Congestion Analysis
    const congestionAlerts = this.checkQueueCongestion(waitingPatients, prediction);
    alerts.push(...congestionAlerts);
    
    // 4. Doctor Delay Detection
    const delayAlerts = this.checkDoctorDelays(servingPatient);
    alerts.push(...delayAlerts);
    
    // 5. Peak Hour Analysis
    const peakAlerts = this.checkPeakHours(patients);
    alerts.push(...peakAlerts);
    
    // 6. Long Consultation Detection
    const consultationAlerts = this.checkLongConsultations(servingPatient);
    alerts.push(...consultationAlerts);
    
    // 7. System Health Check
    const healthAlerts = this.checkSystemHealth(metrics);
    alerts.push(...healthAlerts);
    
    // 8. Queue Cleared Celebration
    const successAlerts = this.checkSuccessEvents(waitingPatients, patients);
    alerts.push(...successAlerts);
    
    // Filter duplicate/recent alerts
    const filteredAlerts = this.filterAlerts(alerts);
    
    this.lastAnalysis = new Date();
    
    return {
      metrics,
      alerts: filteredAlerts,
      recommendations: this.generateRecommendations(metrics, filteredAlerts)
    };
  }
  
  private calculateMetrics(context: GuardianContext): GuardianMetrics {
    const { patients, waitingPatients, servingPatient, prediction } = context;
    
    const queueLength = waitingPatients.length;
    const emergencyCount = waitingPatients.filter(p => p.priority === 'emergency').length;
    const seniorCount = waitingPatients.filter(p => p.priority === 'senior').length;
    
    // Calculate average wait time
    const totalWait = waitingPatients.reduce((sum, p) => sum + p.estimatedWait, 0);
    const avgWaitTime = queueLength > 0 ? Math.round(totalWait / queueLength) : 0;
    
    // Determine queue pressure
    let queuePressure: 'low' | 'medium' | 'high' | 'critical' = 'low';
    if (queueLength > 15 || avgWaitTime > 60) {
      queuePressure = 'critical';
    } else if (queueLength > 10 || avgWaitTime > 40) {
      queuePressure = 'high';
    } else if (queueLength > 5 || avgWaitTime > 20) {
      queuePressure = 'medium';
    }
    
    // Check if it's peak traffic time
    const currentHour = new Date().getHours();
    const peakTraffic = (currentHour >= 10 && currentHour <= 12) || (currentHour >= 17 && currentHour <= 19);
    
    // Calculate doctor delay
    let doctorDelay = 0;
    if (servingPatient && servingPatient.consultationStart) {
      const elapsed = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      const expectedDuration = 15; // Expected consultation time
      doctorDelay = Math.max(0, elapsed - expectedDuration);
    }
    
    // Count long consultations
    const longConsultations = patients.filter(p => {
      if (p.consultationStart && (p.consultationEnd || p.status === 'serving')) {
        const duration = p.consultationEnd 
          ? (new Date(p.consultationEnd).getTime() - new Date(p.consultationStart).getTime()) / 60000
          : (Date.now() - new Date(p.consultationStart).getTime()) / 60000;
        return duration > 25; // Consider 25+ minutes as long
      }
      return false;
    }).length;
    
    // Determine system health
    let systemHealth: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (queuePressure === 'critical' || emergencyCount > 2 || doctorDelay > 15) {
      systemHealth = 'critical';
    } else if (queuePressure === 'high' || emergencyCount > 0 || doctorDelay > 5) {
      systemHealth = 'warning';
    }
    
    return {
      queueLength,
      avgWaitTime,
      doctorDelay: Math.round(doctorDelay),
      queuePressure,
      emergencyCount,
      seniorCount,
      peakTraffic,
      longConsultations,
      systemHealth
    };
  }
  
  private checkEmergencyPatients(waitingPatients: Patient[]): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    const emergencyPatients = waitingPatients.filter(p => p.priority === 'emergency');
    
    emergencyPatients.forEach(patient => {
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      
      if (waitTime > 5) { // Emergency patient waiting more than 5 minutes
        alerts.push({
          id: `emergency-${patient.id}`,
          type: 'emergency',
          title: '🚨 Emergency Patient Alert',
          message: `Emergency patient Token ${patient.tokenNumber} detected.`,
          recommendation: 'Prioritize immediately. Emergency cases should be seen within 5 minutes.',
          severity: 'critical',
          icon: AlertTriangle,
          timestamp: new Date(),
          actions: [
            {
              label: 'Prioritize Now',
              type: 'primary',
              action: () => {
                // Emit priority event
                console.log('Prioritizing emergency patient', patient.tokenNumber);
              }
            },
            {
              label: 'Acknowledge',
              type: 'secondary',
              action: () => {
                console.log('Emergency alert acknowledged');
              }
            }
          ]
        });
      }
    });
    
    return alerts;
  }
  
  private checkSeniorCitizens(waitingPatients: Patient[]): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    const seniorPatients = waitingPatients.filter(p => p.priority === 'senior');
    
    // Find senior citizens who have waited too long
    const longWaitingSeniors = seniorPatients.filter(patient => {
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      return waitTime > 30; // Senior citizens waiting more than 30 minutes
    });
    
    if (longWaitingSeniors.length > 0) {
      const patient = longWaitingSeniors[0]; // Focus on the longest waiting
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      
      alerts.push({
        id: `senior-wait-${patient.id}`,
        type: 'warning',
        title: '👴 Senior Citizen Waiting',
        message: `Token ${patient.tokenNumber} has waited ${waitTime} minutes.`,
        recommendation: 'Consider calling next. Senior citizens should have priority after emergencies.',
        severity: 'high',
        icon: Clock,
        timestamp: new Date(),
        actions: [
          {
            label: 'Call Next',
            type: 'primary',
            action: () => {
              console.log('Calling senior citizen next');
            }
          },
          {
            label: 'Dismiss',
            type: 'secondary',
            action: () => {
              console.log('Senior alert dismissed');
            }
          }
        ]
      });
    }
    
    return alerts;
  }
  
  private checkQueueCongestion(waitingPatients: Patient[], prediction: any): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    const queueLength = waitingPatients.length;
    const avgWait = prediction.estimatedWait;
    
    if (queueLength > 15 || avgWait > 60) {
      alerts.push({
        id: 'queue-overload',
        type: 'warning',
        title: '⚠️ Queue Congestion',
        message: `Average wait exceeded ${avgWait} minutes with ${queueLength} patients waiting.`,
        recommendation: 'Consider opening another consultation room or calling additional medical staff.',
        severity: 'high',
        icon: Users,
        timestamp: new Date(),
        actions: [
          {
            label: 'Open Second Room',
            type: 'primary',
            action: () => {
              console.log('Opening second consultation room');
            }
          },
          {
            label: 'Call Additional Staff',
            type: 'secondary',
            action: () => {
              console.log('Calling additional medical staff');
            }
          }
        ]
      });
    }
    
    return alerts;
  }
  
  private checkDoctorDelays(servingPatient: Patient | undefined): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    
    if (servingPatient && servingPatient.consultationStart) {
      const elapsed = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      const expectedDuration = 15;
      const delay = elapsed - expectedDuration;
      
      if (delay > 10) { // More than 10 minutes over expected time
        alerts.push({
          id: `doctor-delay-${servingPatient.id}`,
          type: 'info',
          title: '🩺 Doctor Delay Detected',
          message: `Consultation is taking ${Math.round(delay)} minutes longer than normal.`,
          recommendation: 'Expected delay: +12 minutes. Consider informing waiting patients.',
          severity: 'medium',
          icon: Activity,
          timestamp: new Date(),
          actions: [
            {
              label: 'Notify Patients',
              type: 'primary',
              action: () => {
                console.log('Notifying patients of delay');
              }
            },
            {
              label: 'Update Wait Times',
              type: 'secondary',
              action: () => {
                console.log('Updating wait time estimates');
              }
            }
          ]
        });
      }
    }
    
    return alerts;
  }
  
  private checkPeakHours(patients: Patient[]): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    const currentHour = new Date().getHours();
    const isPeakTime = (currentHour >= 10 && currentHour <= 12) || (currentHour >= 17 && currentHour <= 19);
    
    if (isPeakTime) {
      // Calculate current hour's patient count
      const currentHourPatients = patients.filter(p => {
        const patientHour = new Date(p.arrivalTime).getHours();
        return patientHour === currentHour;
      }).length;
      
      if (currentHourPatients > 5) { // More than 5 patients in current hour
        alerts.push({
          id: 'peak-hour-traffic',
          type: 'info',
          title: '📈 Peak Hour Traffic',
          message: `Patient inflow increased by 30% during peak hours.`,
          recommendation: 'Monitor queue closely and prepare for increased wait times.',
          severity: 'medium',
          icon: TrendingUp,
          timestamp: new Date(),
          actions: [
            {
              label: 'Prepare Backup Plans',
              type: 'primary',
              action: () => {
                console.log('Preparing backup consultation plans');
              }
            }
          ]
        });
      }
    }
    
    return alerts;
  }
  
  private checkLongConsultations(servingPatient: Patient | undefined): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    
    if (servingPatient && servingPatient.consultationStart) {
      const duration = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      
      if (duration > 25) { // Consultation longer than 25 minutes
        alerts.push({
          id: `long-consultation-${servingPatient.id}`,
          type: 'info',
          title: '⏱️ Extended Consultation',
          message: `Current consultation has exceeded standard duration (${Math.round(duration)} minutes).`,
          recommendation: 'This may indicate a complex case. Consider informing waiting patients.',
          severity: 'low',
          icon: Clock,
          timestamp: new Date(),
          actions: [
            {
              label: 'Check Status',
              type: 'primary',
              action: () => {
                console.log('Checking consultation status');
              }
            }
          ]
        });
      }
    }
    
    return alerts;
  }
  
  private checkSystemHealth(metrics: GuardianMetrics): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    
    if (metrics.systemHealth === 'critical') {
      alerts.push({
        id: 'system-critical',
        type: 'emergency',
        title: '🚨 System Critical Alert',
        message: 'Multiple critical issues detected requiring immediate attention.',
        recommendation: 'Take immediate action to address queue overload and emergency cases.',
        severity: 'critical',
        icon: AlertTriangle,
        timestamp: new Date(),
        actions: [
          {
            label: 'Emergency Protocol',
            type: 'danger',
            action: () => {
              console.log('Activating emergency protocol');
            }
          }
        ]
      });
    }
    
    return alerts;
  }
  
  private checkSuccessEvents(waitingPatients: Patient[], allPatients: Patient[]): GuardianAlert[] {
    const alerts: GuardianAlert[] = [];
    
    // Queue cleared
    if (waitingPatients.length === 0 && allPatients.length > 0) {
      alerts.push({
        id: 'queue-cleared',
        type: 'success',
        title: '🎉 Queue Cleared',
        message: 'All patients have been served successfully!',
        recommendation: 'Excellent work! The clinic is operating efficiently.',
        severity: 'low',
        icon: CheckCircle,
        timestamp: new Date(),
        actions: [
          {
            label: 'View Summary',
            type: 'primary',
            action: () => {
              console.log('Viewing daily summary');
            }
          }
        ]
      });
    }
    
    return alerts;
  }
  
  private filterAlerts(alerts: GuardianAlert[]): GuardianAlert[] {
    const now = Date.now();
    const filtered: GuardianAlert[] = [];
    
    for (const alert of alerts) {
      const alertKey = `${alert.type}-${alert.title}`;
      const lastAlert = this.alertHistory.get(alertKey);
      
      // Only include alert if it hasn't been shown in the last 5 minutes
      if (!lastAlert || now - lastAlert > 5 * 60 * 1000) {
        filtered.push(alert);
        this.alertHistory.set(alertKey, now);
      }
    }
    
    return filtered;
  }
  
  private generateRecommendations(metrics: GuardianMetrics, alerts: GuardianAlert[]): string[] {
    const recommendations: string[] = [];
    
    if (metrics.emergencyCount > 0) {
      recommendations.push('Prioritize emergency patients immediately');
    }
    
    if (metrics.queuePressure === 'high' || metrics.queuePressure === 'critical') {
      recommendations.push('Consider opening additional consultation rooms');
    }
    
    if (metrics.avgWaitTime > 45) {
      recommendations.push('Inform patients about extended wait times');
    }
    
    if (metrics.seniorCount > 0) {
      recommendations.push('Monitor senior citizens for extended wait times');
    }
    
    if (metrics.peakTraffic) {
      recommendations.push('Prepare for increased patient flow during peak hours');
    }
    
    return recommendations;
  }
}

export const guardianService = new GuardianService();