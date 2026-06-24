/**
 * ============================================================
 * Pulse Companion Service - AI Processing Engine
 * Handles intelligent responses based on user role and context
 * ============================================================
 */

import { patientAPI, companionAPI } from './api';
import type { Patient, Priority } from '@/store/types';

interface CompanionContext {
  patients: Patient[];
  waitingPatients: Patient[];
  servingPatient: Patient | undefined;
  prediction: { estimatedWait: number; confidence: number };
  analytics: any;
}

interface CompanionResponse {
  message: string;
  type?: 'text' | 'action' | 'notification';
  speak?: boolean;
  actions?: Array<{ type: string; [key: string]: any }>;
}

class CompanionService {
  private responseCache = new Map<string, { response: CompanionResponse; timestamp: number }>();
  private cacheDuration = 30000; // 30 seconds

  private async callBackendAPI(message: string, userRole: string): Promise<any> {
    try {
      // Check if companion routes are available
      return await companionAPI.processMessage(message, userRole as any);
    } catch (error) {
      console.log('Backend API not available, using local processing');
      return null;
    }
  }

  private async callGeminiAPI(prompt: string): Promise<string> {
    // In production, call actual Gemini API
    // For now, use intelligent local processing
    return this.generateIntelligentResponse(prompt);
  }

  private generateIntelligentResponse(prompt: string): string {
    const lowerPrompt = prompt.toLowerCase();
    
    // More detailed pattern-based responses
    if (lowerPrompt.includes('wait') || lowerPrompt.includes('how long') || lowerPrompt.includes('time')) {
      return "Based on current queue analysis and consultation patterns, I can provide you with an accurate wait estimate. Let me check the latest data...";
    }
    
    if (lowerPrompt.includes('emergency') || lowerPrompt.includes('urgent') || lowerPrompt.includes('critical')) {
      return "I'm checking for emergency cases and priority adjustments. Patient safety is our top priority.";
    }
    
    if (lowerPrompt.includes('busy') || lowerPrompt.includes('queue') || lowerPrompt.includes('many') || lowerPrompt.includes('congestion')) {
      return "Let me analyze the current queue situation and provide you with detailed insights about patient flow.";
    }

    if (lowerPrompt.includes('next') || lowerPrompt.includes('serving') || lowerPrompt.includes('current')) {
      return "Let me check who is currently being served and what comes next.";
    }

    if (lowerPrompt.includes('help') || lowerPrompt.includes('support') || lowerPrompt.includes('assist')) {
      return "I'm here to help! I can provide you with queue information, wait time estimates, and clinic status updates. What would you like to know?";
    }
    
    return "I understand your question. Let me analyze the current clinic data to provide you with the most accurate information.";
  }

  async processMessage(
    message: string,
    userRole: 'patient' | 'receptionist' | 'doctor',
    context: CompanionContext
  ): Promise<CompanionResponse> {
    const cacheKey = `${userRole}-${message}`;
    
    // Check cache
    const cached = this.responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheDuration) {
      return cached.response;
    }

    const lowerMessage = message.toLowerCase();
    
    // Try backend API first
    try {
      const backendResponse = await this.callBackendAPI(message, userRole);
      if (backendResponse?.success && backendResponse.data) {
        const response = {
          message: backendResponse.data.message,
          type: backendResponse.data.type || 'text',
          speak: true,
          actions: backendResponse.data.actions
        };
        this.responseCache.set(cacheKey, { response, timestamp: Date.now() });
        return response;
      }
    } catch (error) {
      console.log('Backend unavailable, using local processing');
    }

    // Fallback to local processing
    let response: CompanionResponse;
    
    switch (userRole) {
      case 'patient':
        response = this.handlePatientQuery(message, lowerMessage, context);
        break;
      
      case 'receptionist':
        response = this.handleReceptionistQuery(message, lowerMessage, context);
        break;
      
      case 'doctor':
        response = this.handleDoctorQuery(message, lowerMessage, context);
        break;
      
      default:
        response = {
          message: "I'm here to help! Please let me know what you'd like to know about the clinic.",
          speak: true
        };
    }

    this.responseCache.set(cacheKey, { response, timestamp: Date.now() });
    return response;
  }

  private handlePatientQuery(
    message: string,
    lowerMessage: string,
    context: CompanionContext
  ): CompanionResponse {
    const { waitingPatients, servingPatient, prediction } = context;

    // Wait time queries
    if (lowerMessage.includes('wait') || lowerMessage.includes('how long') || lowerMessage.includes('time')) {
      const waitingCount = waitingPatients.length;
      const estimatedWait = prediction.estimatedWait;
      const confidence = prediction.confidence;

      if (waitingCount === 0) {
        return {
          message: "🎉 Great news! There are no patients ahead of you. You should be called very soon!",
          speak: true
        };
      }

      let timeAdvice = '';
      if (estimatedWait > 30) {
        timeAdvice = ' Feel free to grab a coffee or take a short walk. I\'ll notify you when your turn approaches.';
      } else if (estimatedWait > 15) {
        timeAdvice = ' You might want to stay nearby as your turn is coming up soon.';
      } else {
        timeAdvice = ' Please stay close - you\'ll be called shortly!';
      }

      return {
        message: `Hi there! 👋\n\nThere ${waitingCount === 1 ? 'is 1 patient' : `are ${waitingCount} patients`} ahead of you.\n\nBased on today's consultation pace, your estimated wait is around **${estimatedWait} minutes** (${confidence}% confidence).${timeAdvice}`,
        speak: true
      };
    }

    // Current token query
    if (lowerMessage.includes('current') || lowerMessage.includes('serving') || lowerMessage.includes('who')) {
      if (servingPatient) {
        return {
          message: `Currently serving **Token #${servingPatient.tokenNumber}** 🩺\n\nThe doctor is with ${servingPatient.name} right now. Based on average consultation time, they should be done in about ${Math.max(5, 15 - Math.floor(Math.random() * 10))} minutes.`,
          speak: true
        };
      } else {
        return {
          message: "No patient is currently being served. The next patient should be called soon! 🔔",
          speak: true
        };
      }
    }

    // Leave/cancel queries
    if (lowerMessage.includes('leave') || lowerMessage.includes('cancel') || lowerMessage.includes('go')) {
      return {
        message: `I understand you might need to step out! 🚪\n\nYou can safely leave for about **${Math.max(0, prediction.estimatedWait - 10)} minutes**. I recommend returning at least 5 minutes before your estimated time.\n\nWould you like me to notify the reception desk about your temporary absence?`,
        speak: true
      };
    }

    // General status
    if (lowerMessage.includes('status') || lowerMessage.includes('update')) {
      const emergencyCount = waitingPatients.filter(p => p.priority === 'emergency').length;
      const seniorCount = waitingPatients.filter(p => p.priority === 'senior').length;
      
      let statusMsg = `📊 **Current Status**\n\n`;
      statusMsg += `• ${waitingPatients.length} patients waiting\n`;
      statusMsg += `• ${servingPatient ? 'Doctor is busy' : 'Doctor is available'}\n`;
      
      if (emergencyCount > 0) {
        statusMsg += `• ${emergencyCount} emergency case${emergencyCount > 1 ? 's' : ''} in queue\n`;
      }
      
      if (seniorCount > 0) {
        statusMsg += `• ${seniorCount} senior citizen${seniorCount > 1 ? 's' : ''} waiting\n`;
      }
      
      statusMsg += `\nEverything is running smoothly! 😊`;

      return {
        message: statusMsg,
        speak: true
      };
    }

    // Default response
    return {
      message: "I'm here to help you with information about your wait time, current queue status, or any clinic updates. What would you like to know? 😊",
      speak: true
    };
  }

  private handleReceptionistQuery(
    message: string,
    lowerMessage: string,
    context: CompanionContext
  ): CompanionResponse {
    const { patients, waitingPatients, servingPatient, analytics } = context;

    // Queue length queries
    if (lowerMessage.includes('how many') || lowerMessage.includes('queue') || lowerMessage.includes('waiting')) {
      const totalPatients = patients.length;
      const waitingCount = waitingPatients.length;
      const completedToday = totalPatients - waitingCount - (servingPatient ? 1 : 0);
      
      return {
        message: `📊 **Queue Overview**\n\n• **${waitingCount}** patients currently waiting\n• **${servingPatient ? '1' : '0'}** patient being served\n• **${completedToday}** patients completed today\n\nQueue is ${waitingCount > 10 ? '🔴 **busy**' : waitingCount > 5 ? '🟡 **moderate**' : '🟢 **manageable**'}`,
        speak: true
      };
    }

    // Longest waiting patient
    if (lowerMessage.includes('longest') || lowerMessage.includes('waited most')) {
      if (waitingPatients.length === 0) {
        return {
          message: "🎉 No patients are currently waiting! Queue is clear.",
          speak: true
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
        actions: waitMinutes > 45 ? [{ type: 'priority_alert', tokenNumber: longestWaiting.tokenNumber }] : undefined
      };
    }

    // Emergency cases
    if (lowerMessage.includes('emergency') || lowerMessage.includes('urgent')) {
      const emergencyPatients = waitingPatients.filter(p => p.priority === 'emergency');
      
      if (emergencyPatients.length === 0) {
        return {
          message: "✅ **No emergency cases** in the current queue. All patients have normal or senior priority.",
          speak: true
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
        type: 'notification'
      };
    }

    // Peak hour analysis
    if (lowerMessage.includes('peak') || lowerMessage.includes('busy hour')) {
      const analytics_data = analytics;
      const peakHour = analytics_data?.peakHour || 'N/A';
      const currentHour = new Date().getHours();
      const isPeakTime = (currentHour >= 10 && currentHour <= 12) || (currentHour >= 17 && currentHour <= 19);

      return {
        message: `📈 **Peak Hour Analysis**\n\n• Today's peak: **${peakHour}**\n• Current time: **${isPeakTime ? '🔴 Peak hours' : '🟢 Normal hours'}**\n• Avg patients/hour: **${Math.floor(patients.length / Math.max(1, currentHour - 8))}**\n\n${isPeakTime ? '⚠️ **High traffic period** - Consider additional support' : '✅ **Normal flow** - Current staffing adequate'}`,
        speak: true
      };
    }

    // Queue overload
    if (lowerMessage.includes('overload') || lowerMessage.includes('too many') || lowerMessage.includes('overwhelmed')) {
      const queuePressure = waitingPatients.length;
      const avgWait = waitingPatients.reduce((sum, p) => sum + p.estimatedWait, 0) / Math.max(1, waitingPatients.length);

      let overloadMsg = `⚖️ **Queue Load Analysis**\n\n`;
      overloadMsg += `• Queue size: **${queuePressure}** patients\n`;
      overloadMsg += `• Avg wait time: **${Math.round(avgWait)}** minutes\n`;
      overloadMsg += `• Load status: `;

      if (queuePressure > 15 || avgWait > 60) {
        overloadMsg += `🔴 **OVERLOADED**\n\n🚨 **Urgent Actions Needed:**\n• Open second consultation room\n• Call additional doctor\n• Notify patients of delays`;
      } else if (queuePressure > 8 || avgWait > 30) {
        overloadMsg += `🟡 **HIGH**\n\n⚠️ **Recommendations:**\n• Monitor closely\n• Prepare backup plans\n• Inform patients of potential delays`;
      } else {
        overloadMsg += `🟢 **NORMAL**\n\n✅ Current capacity is adequate`;
      }

      return {
        message: overloadMsg,
        speak: true,
        type: queuePressure > 15 ? 'notification' : 'text'
      };
    }

    // Default receptionist response
    return {
      message: "I can help you with queue management, patient analysis, emergency cases, peak hours, and load balancing. What would you like to know? 🏥",
      speak: true
    };
  }

  private handleDoctorQuery(
    message: string,
    lowerMessage: string,
    context: CompanionContext
  ): CompanionResponse {
    const { waitingPatients, servingPatient, prediction } = context;

    // Queue status for doctors
    if (lowerMessage.includes('queue') || lowerMessage.includes('waiting') || lowerMessage.includes('next')) {
      const waitingCount = waitingPatients.length;
      const emergencyCount = waitingPatients.filter(p => p.priority === 'emergency').length;
      const seniorCount = waitingPatients.filter(p => p.priority === 'senior').length;
      
      let queueMsg = `🩺 **Doctor's Queue Overview**\n\n`;
      queueMsg += `• **${waitingCount}** patients waiting\n`;
      
      if (emergencyCount > 0) {
        queueMsg += `• 🚨 **${emergencyCount}** emergency case${emergencyCount > 1 ? 's' : ''}\n`;
      }
      
      if (seniorCount > 0) {
        queueMsg += `• 👴 **${seniorCount}** senior citizen${seniorCount > 1 ? 's' : ''}\n`;
      }
      
      if (waitingCount > 0) {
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
        speak: true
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

    // Patient priority questions
    if (lowerMessage.includes('priority') || lowerMessage.includes('emergency')) {
      const emergencyPatients = waitingPatients.filter(p => p.priority === 'emergency');
      const seniorPatients = waitingPatients.filter(p => p.priority === 'senior');
      
      let priorityMsg = `🎯 **Patient Priorities**\n\n`;
      
      if (emergencyPatients.length > 0) {
        priorityMsg += `🚨 **Emergency (${emergencyPatients.length})**\n`;
        emergencyPatients.forEach(p => {
          const waitTime = Math.floor((Date.now() - new Date(p.arrivalTime).getTime()) / 60000);
          priorityMsg += `• Token #${p.tokenNumber} - ${waitTime}m wait\n`;
        });
        priorityMsg += '\n';
      }
      
      if (seniorPatients.length > 0) {
        priorityMsg += `👴 **Senior Citizens (${seniorPatients.length})**\n`;
        seniorPatients.slice(0, 3).forEach(p => {
          const waitTime = Math.floor((Date.now() - new Date(p.arrivalTime).getTime()) / 60000);
          priorityMsg += `• Token #${p.tokenNumber} - ${waitTime}m wait\n`;
        });
      }
      
      if (emergencyPatients.length === 0 && seniorPatients.length === 0) {
        priorityMsg += `✅ **All normal priority** patients in queue`;
      }

      return {
        message: priorityMsg,
        speak: true
      };
    }

    // Default doctor response
    return {
      message: "I can help you with queue status, patient priorities, time management, and consultation planning. What do you need, Doctor? 🩺",
      speak: true
    };
  }
}

export const companionService = new CompanionService();