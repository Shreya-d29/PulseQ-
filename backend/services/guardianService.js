/**
 * ============================================================
 * Pulse Guardian Service - Intelligent Monitoring Engine (Backend)
 * Proactive clinic intelligence and recommendation system
 * ============================================================
 */

import Patient from '../models/Patient.js';
import Settings from '../models/Settings.js';
import Analytics from '../models/Analytics.js';
import { emitNotification, emitQueueUpdate, emitGuardianAlert } from '../socket/socketHandlers.js';

class GuardianService {
  constructor() {
    this.monitoringActive = true;
    this.lastAnalysis = null;
    this.alertHistory = new Map();
    
    // Start monitoring if in production
    if (process.env.NODE_ENV === 'production') {
      this.startMonitoring();
    }
  }

  /**
   * Start continuous monitoring
   */
  startMonitoring() {
    console.log('🛡️ Pulse Guardian monitoring started');
    
    // Run analysis every 15 seconds
    this.monitoringInterval = setInterval(async () => {
      if (this.monitoringActive) {
        await this.runAnalysis();
      }
    }, 15000);
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      console.log('🛡️ Pulse Guardian monitoring stopped');
    }
  }

  /**
   * Run comprehensive clinic analysis
   */
  async runAnalysis() {
    try {
      const context = await this.getClinicContext();
      const analysis = await this.analyzeClinicStatus(context);
      
      // Broadcast critical alerts
      for (const alert of analysis.alerts) {
        if (alert.severity === 'critical' || alert.severity === 'high') {
          emitNotification(alert.message, alert.type, ['admin', 'receptionist']);
          emitGuardianAlert(alert);
        }
      }
      
      this.lastAnalysis = new Date();
      
      return analysis;
    } catch (error) {
      console.error('Guardian analysis error:', error);
      return null;
    }
  }

  /**
   * Get current clinic context
   */
  async getClinicContext() {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const [patients, settings] = await Promise.all([
      Patient.find({ 
        arrivalTime: { $gte: startOfDay, $lte: endOfDay }
      }).sort({ arrivalTime: 1 }),
      Settings.getCurrentSettings()
    ]);

    const waitingPatients = patients.filter(p => p.status === 'waiting');
    const servingPatient = patients.find(p => p.status === 'serving');
    const completedPatients = patients.filter(p => p.status === 'completed');

    return {
      patients,
      waitingPatients,
      servingPatient,
      completedPatients,
      settings
    };
  }

  /**
   * Analyze clinic status and generate alerts
   */
  async analyzeClinicStatus(context) {
    const { patients, waitingPatients, servingPatient, completedPatients, settings } = context;
    
    // Calculate metrics
    const metrics = this.calculateMetrics(context);
    
    // Generate alerts
    const alerts = [];
    
    // 1. Emergency Patient Detection
    alerts.push(...await this.checkEmergencyPatients(waitingPatients));
    
    // 2. Senior Citizen Monitoring
    alerts.push(...await this.checkSeniorCitizens(waitingPatients));
    
    // 3. Queue Congestion Analysis
    alerts.push(...await this.checkQueueCongestion(waitingPatients, metrics));
    
    // 4. Doctor Delay Detection
    alerts.push(...await this.checkDoctorDelays(servingPatient, settings));
    
    // 5. Peak Hour Analysis
    alerts.push(...await this.checkPeakHours(patients));
    
    // 6. Long Consultation Detection
    alerts.push(...await this.checkLongConsultations(servingPatient, settings));
    
    // 7. System Health Check
    alerts.push(...await this.checkSystemHealth(metrics));
    
    // 8. Success Events
    alerts.push(...await this.checkSuccessEvents(waitingPatients, patients));
    
    // Filter alerts to avoid spam
    const filteredAlerts = this.filterAlerts(alerts);
    
    return {
      metrics,
      alerts: filteredAlerts,
      recommendations: this.generateRecommendations(metrics, filteredAlerts),
      timestamp: new Date()
    };
  }

  /**
   * Calculate system metrics
   */
  calculateMetrics(context) {
    const { waitingPatients, servingPatient, completedPatients, settings } = context;
    
    const queueLength = waitingPatients.length;
    const emergencyCount = waitingPatients.filter(p => p.priority === 'emergency').length;
    const seniorCount = waitingPatients.filter(p => p.priority === 'senior').length;
    
    // Calculate average wait time
    const totalWait = waitingPatients.reduce((sum, p) => sum + p.estimatedWait, 0);
    const avgWaitTime = queueLength > 0 ? Math.round(totalWait / queueLength) : 0;
    
    // Determine queue pressure
    let queuePressure = 'low';
    if (queueLength > 15 || avgWaitTime > 60) {
      queuePressure = 'critical';
    } else if (queueLength > 10 || avgWaitTime > 40) {
      queuePressure = 'high';
    } else if (queueLength > 5 || avgWaitTime > 20) {
      queuePressure = 'medium';
    }
    
    // Check peak traffic
    const currentHour = new Date().getHours();
    const peakTraffic = (currentHour >= 10 && currentHour <= 12) || (currentHour >= 17 && currentHour <= 19);
    
    // Calculate doctor delay
    let doctorDelay = 0;
    if (servingPatient && servingPatient.consultationStart) {
      const elapsed = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      const expected = settings.averageConsultationTime;
      doctorDelay = Math.max(0, elapsed - expected);
    }
    
    // System health determination
    let systemHealth = 'healthy';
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
      systemHealth,
      completedToday: completedPatients.length
    };
  }

  /**
   * Check for emergency patients
   */
  async checkEmergencyPatients(waitingPatients) {
    const alerts = [];
    const emergencyPatients = waitingPatients.filter(p => p.priority === 'emergency');
    
    for (const patient of emergencyPatients) {
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      
      if (waitTime > 5) { // Emergency patient waiting more than 5 minutes
        alerts.push({
          id: `emergency-${patient._id}`,
          type: 'emergency',
          title: '🚨 Emergency Patient Alert',
          message: `Emergency patient Token ${patient.tokenNumber} has been waiting ${waitTime} minutes`,
          recommendation: 'Prioritize immediately - Emergency cases should be seen within 5 minutes',
          severity: 'critical',
          timestamp: new Date(),
          patientId: patient._id,
          tokenNumber: patient.tokenNumber,
          icon: 'AlertTriangle',
          actions: [
            {
              label: 'Prioritize',
              action: () => console.log(`Prioritizing patient ${patient.tokenNumber}`),
              type: 'primary'
            },
            {
              label: 'Dismiss',
              action: () => console.log(`Alert dismissed for patient ${patient.tokenNumber}`),
              type: 'secondary'
            }
          ]
        });
      }
    }
    
    return alerts;
  }

  /**
   * Check senior citizens waiting time
   */
  async checkSeniorCitizens(waitingPatients) {
    const alerts = [];
    const seniorPatients = waitingPatients.filter(p => p.priority === 'senior');
    
    const longWaitingSeniors = seniorPatients.filter(patient => {
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      return waitTime > 30; // Senior citizens waiting more than 30 minutes
    });
    
    if (longWaitingSeniors.length > 0) {
      const patient = longWaitingSeniors[0]; // Focus on longest waiting
      const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
      
      alerts.push({
        id: `senior-wait-${patient._id}`,
        type: 'warning',
        title: '👴 Senior Citizen Extended Wait',
        message: `Senior citizen Token ${patient.tokenNumber} has waited ${waitTime} minutes`,
        recommendation: 'Consider prioritizing - Senior citizens should have priority after emergencies',
        severity: 'high',
        timestamp: new Date(),
        patientId: patient._id,
        tokenNumber: patient.tokenNumber,
        icon: 'Clock',
        actions: [
          {
            label: 'Call Next',
            action: () => console.log(`Calling senior patient ${patient.tokenNumber}`),
            type: 'primary'
          },
          {
            label: 'Dismiss',
            action: () => console.log(`Alert dismissed for senior patient ${patient.tokenNumber}`),
            type: 'secondary'
          }
        ]
      });
    }
    
    return alerts;
  }

  /**
   * Check queue congestion
   */
  async checkQueueCongestion(waitingPatients, metrics) {
    const alerts = [];
    
    if (metrics.queuePressure === 'critical') {
      alerts.push({
        id: 'queue-overload',
        type: 'warning',
        title: '⚠️ Queue Congestion Critical',
        message: `${metrics.queueLength} patients waiting with ${metrics.avgWaitTime} minutes average wait`,
        recommendation: 'Open additional consultation room or call backup medical staff',
        severity: 'critical',
        timestamp: new Date(),
        icon: 'Users',
        actions: [
          {
            label: 'Open Room 2',
            action: () => console.log('Opening additional consultation room'),
            type: 'primary'
          },
          {
            label: 'Call Backup',
            action: () => console.log('Calling backup medical staff'),
            type: 'secondary'
          },
          {
            label: 'Dismiss',
            action: () => console.log('Queue congestion alert dismissed'),
            type: 'secondary'
          }
        ]
      });
    } else if (metrics.queuePressure === 'high') {
      alerts.push({
        id: 'queue-high',
        type: 'info',
        title: '📊 Queue Load High',
        message: `Queue pressure increasing - ${metrics.queueLength} patients waiting`,
        recommendation: 'Monitor closely and prepare contingency plans',
        severity: 'medium',
        timestamp: new Date(),
        icon: 'BarChart3',
        actions: [
          {
            label: 'Monitor',
            action: () => console.log('Continuing to monitor queue'),
            type: 'primary'
          },
          {
            label: 'Dismiss',
            action: () => console.log('Queue pressure alert dismissed'),
            type: 'secondary'
          }
        ]
      });
    }
    
    return alerts;
  }

  /**
   * Check for doctor delays
   */
  async checkDoctorDelays(servingPatient, settings) {
    const alerts = [];
    
    if (servingPatient && servingPatient.consultationStart) {
      const elapsed = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      const expected = settings.averageConsultationTime;
      const delay = elapsed - expected;
      
      if (delay > 10) {
        alerts.push({
          id: `doctor-delay-${servingPatient._id}`,
          type: 'info',
          title: '🩺 Consultation Extended',
          message: `Current consultation running ${Math.round(delay)} minutes over expected time`,
          recommendation: 'Consider informing waiting patients of potential delays',
          severity: 'medium',
          timestamp: new Date(),
          patientId: servingPatient._id,
          delayMinutes: Math.round(delay)
        });
      }
    }
    
    return alerts;
  }

  /**
   * Check peak hours
   */
  async checkPeakHours(patients) {
    const alerts = [];
    const currentHour = new Date().getHours();
    const isPeakTime = (currentHour >= 10 && currentHour <= 12) || (currentHour >= 17 && currentHour <= 19);
    
    if (isPeakTime) {
      const currentHourPatients = patients.filter(p => {
        const patientHour = new Date(p.arrivalTime).getHours();
        return patientHour === currentHour;
      }).length;
      
      if (currentHourPatients > 5) {
        alerts.push({
          id: 'peak-hour-traffic',
          type: 'info',
          title: '📈 Peak Hour Traffic Detected',
          message: `High patient inflow during peak hours - ${currentHourPatients} patients this hour`,
          recommendation: 'Monitor queue closely and prepare for increased wait times',
          severity: 'low',
          timestamp: new Date()
        });
      }
    }
    
    return alerts;
  }

  /**
   * Check for long consultations
   */
  async checkLongConsultations(servingPatient, settings) {
    const alerts = [];
    
    if (servingPatient && servingPatient.consultationStart) {
      const duration = (Date.now() - new Date(servingPatient.consultationStart).getTime()) / 60000;
      const threshold = settings.averageConsultationTime * 1.8; // 80% longer than average
      
      if (duration > threshold) {
        alerts.push({
          id: `long-consultation-${servingPatient._id}`,
          type: 'info',
          title: '⏱️ Extended Consultation',
          message: `Current consultation duration: ${Math.round(duration)} minutes`,
          recommendation: 'May indicate complex case - consider checking if assistance is needed',
          severity: 'low',
          timestamp: new Date(),
          duration: Math.round(duration)
        });
      }
    }
    
    return alerts;
  }

  /**
   * Check system health
   */
  async checkSystemHealth(metrics) {
    const alerts = [];
    
    if (metrics.systemHealth === 'critical') {
      alerts.push({
        id: 'system-critical',
        type: 'emergency',
        title: '🚨 System Critical Status',
        message: 'Multiple critical issues detected requiring immediate attention',
        recommendation: 'Activate emergency protocols and address all high-priority issues',
        severity: 'critical',
        timestamp: new Date()
      });
    }
    
    return alerts;
  }

  /**
   * Check for success events
   */
  async checkSuccessEvents(waitingPatients, allPatients) {
    const alerts = [];
    
    // Queue cleared
    if (waitingPatients.length === 0 && allPatients.length > 0) {
      alerts.push({
        id: 'queue-cleared',
        type: 'success',
        title: '🎉 Queue Successfully Cleared',
        message: 'All patients have been served - excellent work!',
        recommendation: 'Perfect time for a short break or system maintenance',
        severity: 'low',
        timestamp: new Date(),
        icon: 'CheckCircle',
        actions: [
          {
            label: 'Take Break',
            action: () => console.log('Break time initiated'),
            type: 'secondary'
          },
          {
            label: 'System Check',
            action: () => console.log('System maintenance check initiated'),
            type: 'secondary'
          },
          {
            label: 'Dismiss',
            action: () => console.log('Queue cleared celebration dismissed'),
            type: 'secondary'
          }
        ]
      });
    }
    
    return alerts;
  }

  /**
   * Filter alerts to prevent spam
   */
  filterAlerts(alerts) {
    const now = Date.now();
    const filtered = [];
    
    for (const alert of alerts) {
      const alertKey = `${alert.type}-${alert.title}`;
      const lastAlert = this.alertHistory.get(alertKey);
      
      // Only include if not shown in last 5 minutes
      if (!lastAlert || now - lastAlert > 5 * 60 * 1000) {
        filtered.push(alert);
        this.alertHistory.set(alertKey, now);
      }
    }
    
    return filtered;
  }

  /**
   * Generate actionable recommendations
   */
  generateRecommendations(metrics, alerts) {
    const recommendations = [];
    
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

  /**
   * Handle doctor delay notification
   */
  async handleDoctorDelay(minutes, doctorId, io) {
    try {
      // Update all waiting patients' estimated wait times
      const waitingPatients = await Patient.find({ status: 'waiting' });
      
      const updatePromises = waitingPatients.map(patient => {
        patient.estimatedWait += minutes;
        return patient.save();
      });
      
      await Promise.all(updatePromises);
      
      // Broadcast update to all connected clients
      if (io) {
        io.emit('doctorDelayUpdate', {
          additionalMinutes: minutes,
          message: `Doctor requires ${minutes} additional minutes. Wait times have been updated.`,
          timestamp: new Date()
        });
        
        io.emit('queueUpdated', {
          type: 'delay_update',
          timestamp: new Date()
        });
      }
      
      // Generate Guardian alert
      const alert = {
        id: `doctor-delay-${Date.now()}`,
        type: 'info',
        title: '⏱️ Doctor Delay Processed',
        message: `Added ${minutes} minutes to all wait estimates`,
        recommendation: 'All patients have been notified of the updated wait times',
        severity: 'low',
        timestamp: new Date()
      };
      
      // Emit notification
      emitNotification(alert.message, 'info', ['receptionist']);
      
      return {
        success: true,
        message: `Successfully added ${minutes} minutes to all wait estimates`,
        updatedPatients: waitingPatients.length
      };
      
    } catch (error) {
      console.error('Doctor delay processing error:', error);
      return {
        success: false,
        message: 'Failed to update wait times',
        error: error.message
      };
    }
  }

  /**
   * Get current Guardian status
   */
  getStatus() {
    return {
      monitoring: this.monitoringActive,
      lastAnalysis: this.lastAnalysis,
      alertHistory: this.alertHistory.size,
      uptime: process.uptime()
    };
  }

  /**
   * Enable/disable monitoring
   */
  setMonitoring(enabled) {
    this.monitoringActive = enabled;
    console.log(`🛡️ Pulse Guardian monitoring ${enabled ? 'enabled' : 'disabled'}`);
  }
}

export default new GuardianService();