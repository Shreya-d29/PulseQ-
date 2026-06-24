/**
 * ============================================================
 * Pulse Companion - AI Copilot for Healthcare
 * Floating AI assistant for doctors, patients, and receptionists
 * ============================================================
 */

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageCircle, 
  Mic, 
  MicOff, 
  Send, 
  X, 
  Minimize2, 
  Bot,
  Volume2,
  VolumeX,
  Clock,
  Users,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { useQueueStore } from '@/store/queueStore';
import { companionService } from '@/services/companionService';
import { socketService } from '@/services/socket';
import toast from 'react-hot-toast';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  type?: 'text' | 'action' | 'notification';
}

interface QuickAction {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  action: () => void;
}

export default function PulseCompanion() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [currentUser, setCurrentUser] = useState<'patient' | 'receptionist' | 'doctor'>('receptionist');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const speechSynthesisRef = useRef<SpeechSynthesis | null>(null);
  
  const { 
    user, 
    patients, 
    getWaitingPatients, 
    getServingPatient, 
    predictWaitTime, 
    getAnalytics 
  } = useQueueStore();

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.webkitSpeechRecognition || window.SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
        toast.error('Voice recognition failed');
      };
    }

    speechSynthesisRef.current = window.speechSynthesis;

    // Add initial greeting
    const greeting = getGreetingMessage();
    setMessages([{
      id: Date.now().toString(),
      role: 'assistant',
      content: greeting,
      timestamp: new Date(),
      type: 'notification'
    }]);
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Determine user role
  useEffect(() => {
    if (user?.role === 'doctor') {
      setCurrentUser('doctor');
    } else if (user?.role === 'receptionist' || user?.role === 'admin') {
      setCurrentUser('receptionist');
    } else {
      setCurrentUser('patient');
    }
  }, [user]);

  const getGreetingMessage = () => {
    const hour = new Date().getHours();
    const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    const waitingCount = getWaitingPatients().length;
    const servingPatient = getServingPatient();

    if (currentUser === 'patient') {
      return `Good ${timeOfDay}! 👋 I'm your Pulse Companion. Ask me about your wait time or any clinic updates.`;
    } else if (currentUser === 'doctor') {
      return `Good ${timeOfDay}, Doctor! 🩺 ${waitingCount} patients waiting. ${servingPatient ? `Currently serving Token #${servingPatient.tokenNumber}` : 'Ready for next patient'}.`;
    } else {
      return `Good ${timeOfDay}! 🏥 I'm here to help manage the clinic. ${waitingCount} patients in queue, ${servingPatient ? `serving Token #${servingPatient.tokenNumber}` : 'no active consultation'}.`;
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await companionService.processMessage(
        inputMessage,
        currentUser,
        {
          patients,
          waitingPatients: getWaitingPatients(),
          servingPatient: getServingPatient(),
          prediction: predictWaitTime(),
          analytics: getAnalytics()
        }
      );

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.message,
        timestamp: new Date(),
        type: response.type || 'text'
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Speak response if voice enabled
      if (voiceEnabled && response.speak) {
        speakMessage(response.message);
      }

      // Execute any actions
      if (response.actions) {
        response.actions.forEach((action: any) => {
          executeAction(action);
        });
      }

    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: "I apologize, I'm having trouble right now. Please try again in a moment.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    }

    setIsLoading(false);
  };

  const startVoiceInput = () => {
    if (!recognitionRef.current) {
      toast.error('Voice recognition not supported');
      return;
    }

    setIsListening(true);
    recognitionRef.current.start();
  };

  const speakMessage = (text: string) => {
    if (!speechSynthesisRef.current) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 0.8;
    
    speechSynthesisRef.current.speak(utterance);
  };

  const executeAction = (action: any) => {
    switch (action.type) {
      case 'delay_consultation':
        // Handle doctor delay action
        socketService.emit('doctorDelay', { minutes: action.minutes });
        toast.success(`Consultation extended by ${action.minutes} minutes`);
        break;
      case 'priority_alert':
        toast.error('🚨 Priority patient needs attention', { duration: 5000 });
        break;
      default:
        break;
    }
  };

  const getQuickActions = (): QuickAction[] => {
    if (currentUser === 'doctor') {
      return [
        {
          id: 'delay-5',
          label: '+5 min',
          icon: Clock,
          action: () => handleDoctorDelay(5)
        },
        {
          id: 'delay-10',
          label: '+10 min',
          icon: Clock,
          action: () => handleDoctorDelay(10)
        },
        {
          id: 'delay-15',
          label: '+15 min',
          icon: Clock,
          action: () => handleDoctorDelay(15)
        },
        {
          id: 'queue-status',
          label: 'Queue Status',
          icon: Users,
          action: () => handleQuickQuestion('How many patients are waiting?')
        }
      ];
    } else if (currentUser === 'receptionist') {
      return [
        {
          id: 'queue-length',
          label: 'Queue Length',
          icon: Users,
          action: () => handleQuickQuestion('How many patients are waiting?')
        },
        {
          id: 'peak-hour',
          label: 'Peak Hour',
          icon: TrendingUp,
          action: () => handleQuickQuestion('What is the peak hour today?')
        },
        {
          id: 'emergencies',
          label: 'Emergencies',
          icon: AlertTriangle,
          action: () => handleQuickQuestion('Any emergency cases?')
        },
        {
          id: 'longest-wait',
          label: 'Longest Wait',
          icon: Clock,
          action: () => handleQuickQuestion('Who has been waiting the longest?')
        }
      ];
    } else {
      return [
        {
          id: 'my-wait',
          label: 'My Wait Time',
          icon: Clock,
          action: () => handleQuickQuestion('How long is my wait?')
        },
        {
          id: 'current-token',
          label: 'Current Token',
          icon: Users,
          action: () => handleQuickQuestion('Who is being served?')
        }
      ];
    }
  };

  const handleDoctorDelay = (minutes: number) => {
    // Add delay message
    const delayMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: `Need ${minutes} more minutes`,
      timestamp: new Date(),
      type: 'action'
    };

    const responseMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: `✅ Added ${minutes} minutes to consultation time. All wait estimates have been updated and patients notified.`,
      timestamp: new Date(),
      type: 'action'
    };

    setMessages(prev => [...prev, delayMessage, responseMessage]);
    
    // Emit socket event for delay
    socketService.emit('doctorDelay', { minutes });
    toast.success(`⏱️ ${minutes} minutes added to consultation`);
  };

  const handleQuickQuestion = (question: string) => {
    setInputMessage(question);
    setTimeout(() => handleSendMessage(), 100);
  };

  if (!isOpen) {
    return (
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="fixed bottom-6 right-6 z-50"
      >
        <motion.button
          onClick={() => setIsOpen(true)}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full shadow-lg hover:shadow-xl flex items-center justify-center group"
        >
          <Bot size={24} />
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            className="absolute -left-2 -top-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white pulse-ring"
          />
        </motion.button>
        
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: 20 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ delay: 1 }}
          className="absolute bottom-0 right-20 bg-white rounded-lg shadow-lg px-3 py-2 whitespace-nowrap"
        >
          <p className="text-sm text-slate-600">Hi! I'm Pulse Companion 👋</p>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ 
          opacity: 1, 
          scale: 1, 
          y: 0,
          height: isMinimized ? 60 : 500 
        }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="fixed bottom-6 right-6 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Bot size={20} />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border border-white pulse-ring" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Pulse Companion</h3>
              <p className="text-xs text-indigo-100">Your Intelligent Clinic Companion</p>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors"
            >
              {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors"
            >
              <Minimize2 size={16} />
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Quick Actions */}
            <div className="p-3 bg-slate-50 border-b">
              <div className="flex gap-2 flex-wrap">
                {getQuickActions().map((action) => (
                  <button
                    key={action.id}
                    onClick={action.action}
                    className="flex items-center gap-1 px-2 py-1 bg-white rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    <action.icon size={12} />
                    {action.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 p-4 max-h-80 overflow-y-auto">
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`mb-3 ${message.role === 'user' ? 'text-right' : 'text-left'}`}
                >
                  <div
                    className={`inline-block max-w-[80%] p-3 rounded-lg text-sm ${
                      message.role === 'user'
                        ? 'bg-indigo-500 text-white'
                        : message.type === 'action'
                        ? 'bg-green-50 border border-green-200 text-green-800'
                        : message.type === 'notification'
                        ? 'bg-blue-50 border border-blue-200 text-blue-800'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    <div className="text-xs opacity-70 mt-1">
                      {message.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </div>
                  </div>
                </motion.div>
              ))}
              
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2 text-slate-500 text-sm"
                >
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-pulse" />
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-pulse delay-75" />
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-pulse delay-150" />
                  </div>
                  Thinking...
                </motion.div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t bg-slate-50">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Ask me anything about the clinic..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                
                <button
                  onClick={startVoiceInput}
                  disabled={isListening}
                  className={`p-2 rounded-lg transition-colors ${
                    isListening
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                  }`}
                >
                  {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
                
                <button
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim() || isLoading}
                  className="p-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}