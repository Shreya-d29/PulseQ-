/**
 * ============================================================
 * Pulse Companion Service - AI Processing Engine (Backend)
 * Handles intelligent responses and integrates with Gemini API
 * ============================================================
 */

import Patient from '../models/Patient.js';
import Settings from '../models/Settings.js';
import Analytics from '../models/Analytics.js';

class CompanionService {
  constructor() {
    // In production, initialize Gemini API client here
    this.geminiApiKey = process.env.GEMINI_API_KEY;
  }

  /**
   * Process AI companion message
   * @param {string} message - User message
   * @param {string} userRole - User role (patient, receptionist, doctor)
   * @param {string} userId - User ID for context
   * @returns {Object} AI response
   */
  async processMessage(message, userRole, userId) {
    try {
      // Get current clinic context
      const context = await this.getClinicContext(userRole, userId);
      
      // Generate AI response based on role and message
      const response = await this.generateResponse(message, userRole, context);
      
      // Log interaction for improvement
      this.logInteraction(message, response, userRole, userId);
      
      return response;
    } catch (error) {
      console.error('Companion service error:', error);
      return {
        message: "I apologize, I'm having trouble right now. Please try again in a moment.",
        speak: false,
        type: 'error'
      };
    }
  }

  /**
   * Get current clinic context for AI processing
   */
  async getClinicContext(userRole, userId) {
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // Get current queue state
    const [waitingPatients, servingPatient, completedPatients, settings, analytics] = await Promise.all([
      Patient.find({ 
        status: 'waiting',
        arrivalTime: { $gte: startOfDay, $lte: endOfDay }
      }).sort({ priority: 1, arrivalTime: 1 }),
      Patient.findOne({ 
        status: 'serving',
        arrivalTime: { $gte: startOfDay, $lte: endOfDay }
      }),
      Patient.find({ 
        status: 'completed',
        arrivalTime: { $gte: startOfDay, $lte: endOfDay }
      }),
      Settings.getCurrentSettings(),
      Analytics.getTodayAnalytics()
    ]);

    // Calculate wait prediction
    const totalWait = waitingPatients.reduce((sum, p) => sum + p.estimatedWait, 0);
    const avgWait = waitingPatients.length > 0 ? Math.round(totalWait / waitingPatients.length) : 0;

    return {
      waitingPatients,
      servingPatient,
      completedPatients,
      settings,
      analytics,
      metrics: {
        queueLength: waitingPatients.length,
        avgWaitTime: avgWait,
        emergencyCount: waitingPatients.filter(p => p.priority === 'emergency').length,
        seniorCount: waitingPatients.filter(p => p.priority === 'senior').length,
        completedToday: completedPatients.length
      }
    };
  }

  /**
   * Generate intelligent response using pattern matching and context
   */
  async generateResponse(message, userRole, context) {
    const lowerMessage = message.toLowerCase();
    
    switch (userRole) {
      case 'patient':
        return this.handlePatientQuery(message, lowerMessage, context);
      
      case 'receptionist':
        return this.handleReceptionistQuery(message, lowerMessage, context);
      
      case 'doctor':
        return this.handleDoctorQuery(message, lowerMessage, context);
      
      default:
        return {
          message: "I'm here to help! Please let me know what you'd like to know about the clinic.",
          speak: true,
          type: 'text'
        };
    }
  }

  /**
   * Handle patient queries with personalized responses
   */
  handlePatientQuery(message, lowerMessage, context) {
    const { waitingPatients, servingPatient, metrics } = context;

    // Wait time queries
    if (lowerMessage.includes('wait') || lowerMessage.includes('how long') || lowerMessage.includes('time')) {
      if (metrics.queueLength === 0) {
        return {
          message: "🎉 Great news! There are no patients ahead of you. You should be called very soon!",
          speak: true,
          type: 'success'
        };
      }

      let timeAdvice = '';
      if (metrics.avgWaitTime > 30) {
        timeAdvice = ' Feel free to grab a coffee or take a short walk. I\'ll notify you when your turn approaches.';
      } else if (metrics.avgWaitTime > 15) {
        timeAdvice = ' You might want to stay nearby as your turn is coming up soon.';
      } else {
        timeAdvice = ' Please stay close - you\'ll be called shortly!';
      }

      return {
        message: `Hi there! 👋\n\nThere ${metrics.queueLength === 1 ? 'is 1 patient' : `are ${metrics.queueLength} patients`} ahead of you.\n\nBased on today's consultation pace, your estimated wait is around **${metrics.avgWaitTime} minutes**.${timeAdvice}`,
        speak: true,
        type: 'text'
      };
    }

    // Current token query
    if (lowerMessage.includes('current') || lowerMessage.includes('serving') || lowerMessage.includes('who')) {
      if (servingPatient) {
        return {
          message: `Currently serving **Token #${servingPatient.tokenNumber}** 🩺\n\nThe doctor is with ${servingPatient.name} right now. Based on average consultation time, they should be done soon.`,
          speak: true,
          type: 'text'
        };
      } else {
        return {
          message: "No patient is currently being served. The next patient should be called soon! 🔔",
          speak: true,
          type: 'text'
        };
      }
    }

    // Leave/cancel queries
    if (lowerMessage.includes('leave') || lowerMessage.includes('cancel') || lowerMessage.includes('go')) {
      const safeLeaveTime = Math.max(0, metrics.avgWaitTime - 10);
      return {
        message: `I understand you might need to step out! 🚪\n\nYou can safely leave for about **${safeLeaveTime} minutes**. I recommend returning at least 5 minutes before your estimated time.\n\nWould you like me to notify the reception desk about your temporary absence?`,
        speak: true,
        type: 'text'
      };
    }

    // Emergency status
    if (lowerMessage.includes('emergency') || lowerMessage.includes('urgent')) {
      if (metrics.emergencyCount > 0) {
        return {
          message: `🚨 There ${metrics.emergencyCount === 1 ? 'is 1 emergency case' : `are ${metrics.emergencyCount} emergency cases`} currently in the queue. Emergency patients are always prioritized and seen first.\n\nIf you have a medical emergency, please inform the reception immediately.`,
          speak: true,
          type: 'warning'
        };
      } else {
        return {
          message: "✅ No emergency cases currently in the queue. If you have a medical emergency, please inform the reception desk immediately.",
          speak: true,
          type: 'text'
        };
      }
    }

    // Default patient response
    return {
      message: "I'm here to help you with information about your wait time, current queue status, or any clinic updates. What would you like to know? 😊",
      speak: true,
      type: 'text'
    };
  }

  /**
   * Handle receptionist queries with operational insights
   */
  handleReceptionistQuery(message, lowerMessage, context) {
    const { waitingPatients, servingPatient, metrics } = context;

    // Queue status queries
    if (lowerMessage.includes('how many') || lowerMessage.includes('queue') || lowerMessage.includes('waiting')) {
      let status = '🟢 **manageable**';
      if (metrics.queueLength > 10) status = '🔴 **busy**';
      else if (metrics.queueLength > 5) status = '🟡 **moderate**';

      return {
        message: `📊 **Queue Overview**\n\n• **${metrics.queueLength}** patients currently waiting\n• **${servingPatient ? '1' : '0'}** patient being served\n• **${metrics.completedToday}** patients completed today\n\nQueue is ${status}`,
        speak: true,
        type: 'text'
      };
    }

    // Longest waiting patient
    if (lowerMessage.includes('longest') || lowerMessage.includes('waited most')) {
      if (waitingPatients.length === 0) {
        return {
          message: "🎉 No patients are currently waiting! Queue is clear.",
          speak: true,
          type: 'success'
        };
      }

      const longestWaiting = waitingPatients.reduce((longest, patient) => {
        const waitTime = Date.now() - new Date(patient.arrivalTime).getTime();
        const longestWaitTime = Date.now() - new Date(longest.arrivalTime).getTime();
        return waitTime > longestWaitTime ? patient : longest;
      });

      const waitMinutes = Math.floor((Date.now() - new Date(longestWaiting.arrivalTime).getTime()) / 60000);
      const priorityIcon = longestWaiting.priority === 'emergency' ? '🚨' : longestWaiting.priority === 'senior' ? '👴' : '👤';

      return {
        message: `⏰ **Longest Waiting Patient**\n\n${priorityIcon} **Token #${longestWaiting.tokenNumber}** - ${longestWaiting.name}\n• Priority: ${longestWaiting.priority.toUpperCase()}\n• Waiting: **${waitMinutes} minutes**\n\n${waitMinutes > 45 ? '⚠️ **Attention needed** - Consider prioritizing' : 'Within acceptable range'}`,
        speak: true,
        type: waitMinutes > 45 ? 'warning' : 'text'
      };
    }

    // Emergency cases
    if (lowerMessage.includes('emergency') || lowerMessage.includes('urgent')) {
      const emergencyPatients = waitingPatients.filter(p => p.priority === 'emergency');
      
      if (emergencyPatients.length === 0) {
        return {
          message: "✅ **No emergency cases** in the current queue. All patients have normal or senior priority.",
          speak: true,
          type: 'success'
        };
      }

      let emergencyMsg = `🚨 **${emergencyPatients.length} Emergency Case${emergencyPatients.length > 1 ? 's' : ''}**\n\n`;
      
      emergencyPatients.forEach(patient => {
        const waitTime = Math.floor((Date.now() - new Date(patient.arrivalTime).getTime()) / 60000);
        emergencyMsg += `• **Token #${patient.tokenNumber}** - ${patient.name} (${waitTime} min)\n`;
      });

      emergencyMsg += '\n🔔 **Recommendation**: Prioritize emergency cases immediately';

      return {
        message: emergencyMsg,
        speak: true,
        type: 'warning'
      };
    }

    // Default receptionist response
    return {
      message: "I can help you with queue management, patient analysis, emergency cases, peak hours, and load balancing. What would you like to know? 🏥",
      speak: true,
      type: 'text'
    };
  }

  /**
   * Handle doctor queries with clinical insights
   */
  handleDoctorQuery(message, lowerMessage, context) {
    const { waitingPatients, servingPatient, metrics } = context;

    // Queue status for doctors
    if (lowerMessage.includes('queue') || lowerMessage.includes('waiting') || lowerMessage.includes('next')) {
      let queueMsg = `🩺 **Doctor's Queue Overview**\n\n`;
      queueMsg += `• **${metrics.queueLength}** patients waiting\n`;
      
      if (metrics.emergencyCount > 0) {
        queueMsg += `• 🚨 **${metrics.emergencyCount}** emergency case${metrics.emergencyCount > 1 ? 's' : ''}\n`;
      }
      
      if (metrics.seniorCount > 0) {
        queueMsg += `• 👴 **${metrics.seniorCount}** senior citizen${metrics.seniorCount > 1 ? 's' : ''}\n`;
      }
      
      if (waitingPatients.length > 0) {
        const nextPatient = waitingPatients[0];
        queueMsg += `\n**Next Patient:**\n`;
        queueMsg += `• Token #${nextPatient.tokenNumber} - ${nextPatient.name}\n`;
        queueMsg += `• Priority: ${nextPatient.priority.toUpperCase()}\n`;
        queueMsg += `• Waiting: ${Math.floor((Date.now() - new Date(nextPatient.arrivalTime).getTime()) / 60000)} minutes`;
      } else {
        queueMsg += `\n🎉 **No patients waiting** - You're all caught up!`;
      }

      return {
        message: queueMsg,
        speak: true,
        type: 'text'
      };
    }

    // Time management queries
    if (lowerMessage.includes('time') || lowerMessage.includes('delay') || lowerMessage.includes('behind')) {
      return {
        message: `⏱️ **Time Management Options**\n\nIf you need more time with the current patient:\n\n• **+5 minutes** - Minor extension\n• **+10 minutes** - Standard extension  \n• **+15 minutes** - Major extension\n\n📡 All wait times will be automatically recalculated and patients will be notified of updates.`,
        speak: true,
        type: 'action'
      };
    }

    // Default doctor response
    return {
      message: "I can help you with queue status, patient priorities, time management, and consultation planning. What do you need, Doctor? 🩺",
      speak: true,
      type: 'text'
    };
  }

  /**
   * Log interaction for analytics and improvement
   */
  logInteraction(message, response, userRole, userId) {
    // In production, save to database for analytics
    console.log(`Companion Interaction - ${userRole}: ${message} -> ${response.message.substring(0, 50)}...`);
  }

  /**
   * Handle doctor delay requests
   * @param {number} minutes - Additional minutes needed
   * @param {string} doctorId - Doctor ID
   */
  async handleDoctorDelay(minutes, doctorId) {
    try {
      // Update all waiting patient estimates
      const waitingPatients = await Patient.find({ status: 'waiting' });
      
      for (const patient of waitingPatients) {
        patient.estimatedWait += minutes;
        await patient.save();
      }

      // Broadcast update via Socket.IO
      const io = require('../socket/socketHandlers.js').getIO();
      if (io) {
        io.emit('doctorDelayUpdate', {
          additionalMinutes: minutes,
          message: `Doctor requires ${minutes} additional minutes. Wait times have been updated.`,
          timestamp: new Date()
        });
      }

      return {
        success: true,
        message: `Added ${minutes} minutes to all wait estimates. Patients have been notified.`
      };
    } catch (error) {
      console.error('Doctor delay update error:', error);
      return {
        success: false,
        message: 'Failed to update wait times. Please try again.'
      };
    }
  }
}

export default new CompanionService();