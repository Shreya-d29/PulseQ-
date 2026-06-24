/**
 * ============================================================
 * Pulse Guardian - Intelligent Monitoring System
 * Proactive clinic intelligence and recommendations
 * ============================================================
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  AlertTriangle,
  Clock,
  Users,
  TrendingUp,
  CheckCircle,
  X,
  Eye,
  Bell,
  Activity,
  BarChart3,
  UserX,
  Zap
} from 'lucide-react';
import { useQueueStore } from '@/store/queueStore';
import { guardianService } from '@/services/guardianService';
import { socketService } from '@/services/socket';
import toast from 'react-hot-toast';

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
  dismissed?: boolean;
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

export default function PulseGuardian() {
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState<GuardianAlert[]>([]);
  const [metrics, setMetrics] = useState<GuardianMetrics | null>(null);
  const [activeMonitoring, setActiveMonitoring] = useState(true);
  
  const {
    patients,
    getWaitingPatients,
    getServingPatient,
    predictWaitTime,
    getAnalytics
  } = useQueueStore();

  // Run Guardian analysis every 15 seconds
  useEffect(() => {
    if (!activeMonitoring) return;

    const runGuardianAnalysis = () => {
      const analysis = guardianService.analyzeClinicStatus({
        patients,
        waitingPatients: getWaitingPatients(),
        servingPatient: getServingPatient(),
        prediction: predictWaitTime(),
        analytics: getAnalytics()
      });

      setMetrics(analysis.metrics);
      
      // Add new alerts
      analysis.alerts.forEach(alert => {
        setAlerts(prev => {
          // Avoid duplicate alerts
          const exists = prev.some(existing => 
            existing.type === alert.type && 
            existing.title === alert.title &&
            Date.now() - existing.timestamp.getTime() < 60000 // Within 1 minute
          );
          
          if (!exists) {
            // Show toast for critical alerts
            if (alert.severity === 'critical') {
              toast.error(`🚨 ${alert.title}`, { duration: 5000 });
            } else if (alert.severity === 'high') {
              toast(`⚠️ ${alert.title}`, { duration: 4000 });
            }
            
            return [alert, ...prev.slice(0, 9)]; // Keep max 10 alerts
          }
          return prev;
        });
      });
    };

    // Initial run
    runGuardianAnalysis();

    // Set up interval
    const interval = setInterval(runGuardianAnalysis, 15000);

    return () => clearInterval(interval);
  }, [activeMonitoring, patients]);

  // Socket.IO listener for real-time updates
  useEffect(() => {
    const unsubscribe = socketService.subscribeToNotifications((data) => {
      if (data.type === 'guardian_alert') {
        // Handle guardian alerts from other sources
        console.log('Guardian alert received:', data);
      }
    });

    return unsubscribe;
  }, []);

  const dismissAlert = (alertId: string) => {
    setAlerts(prev => prev.map(alert => 
      alert.id === alertId ? { ...alert, dismissed: true } : alert
    ));
  };

  const getAlertColor = (type: string, severity: string) => {
    if (severity === 'critical') return 'from-red-500 to-red-600';
    if (severity === 'high') return 'from-orange-500 to-orange-600';
    if (severity === 'medium') return 'from-yellow-500 to-yellow-600';
    
    switch (type) {
      case 'emergency': return 'from-red-500 to-red-600';
      case 'warning': return 'from-orange-500 to-orange-600';
      case 'success': return 'from-green-500 to-green-600';
      default: return 'from-blue-500 to-blue-600';
    }
  };

  const getStatusColor = (health: string) => {
    switch (health) {
      case 'healthy': return 'text-green-500';
      case 'warning': return 'text-yellow-500';
      case 'critical': return 'text-red-500';
      default: return 'text-slate-500';
    }
  };

  const activeAlerts = alerts.filter(alert => !alert.dismissed);
  const criticalAlerts = activeAlerts.filter(alert => alert.severity === 'critical');

  return (
    <>
      {/* Guardian Status Indicator */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="fixed bottom-24 right-6 z-40"
      >
        <motion.button
          onClick={() => setIsOpen(!isOpen)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={`relative w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all ${
            criticalAlerts.length > 0 
              ? 'bg-gradient-to-r from-red-500 to-red-600' 
              : activeAlerts.length > 0
              ? 'bg-gradient-to-r from-orange-500 to-orange-600'
              : 'bg-gradient-to-r from-indigo-500 to-purple-600'
          }`}
        >
          <Shield size={20} className="text-white" />
          
          {activeAlerts.length > 0 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-2 -right-2 w-6 h-6 bg-white rounded-full flex items-center justify-center text-xs font-bold text-red-600"
            >
              {activeAlerts.length}
            </motion.div>
          )}
          
          <motion.div
            animate={{ 
              scale: activeMonitoring ? [1, 1.2, 1] : 1,
              opacity: activeMonitoring ? [0.5, 1, 0.5] : 0.3
            }}
            transition={{ 
              duration: 2, 
              repeat: activeMonitoring ? Infinity : 0 
            }}
            className="absolute inset-0 rounded-full border-2 border-white/30"
          />
        </motion.button>
      </motion.div>

      {/* Guardian Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 400 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 400 }}
            className="fixed right-6 bottom-44 w-96 max-h-[70vh] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield size={20} />
                  <div>
                    <h3 className="font-semibold text-sm">Pulse Guardian</h3>
                    <p className="text-xs text-indigo-100">Clinic Intelligence Running In The Background</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveMonitoring(!activeMonitoring)}
                    className="p-1 hover:bg-white/20 rounded-lg transition-colors"
                    title={activeMonitoring ? 'Pause monitoring' : 'Resume monitoring'}
                  >
                    {activeMonitoring ? <Eye size={16} /> : <UserX size={16} />}
                  </button>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-1 hover:bg-white/20 rounded-lg transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* System Health Status */}
            {metrics && (
              <div className="p-4 bg-slate-50 border-b">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm text-slate-700">System Health</h4>
                  <span className={`text-sm font-medium ${getStatusColor(metrics.systemHealth)}`}>
                    {metrics.systemHealth.toUpperCase()}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-slate-400" />
                    <span>Queue: {metrics.queueLength}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-slate-400" />
                    <span>Avg Wait: {metrics.avgWaitTime}m</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="text-slate-400" />
                    <span>Emergency: {metrics.emergencyCount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Activity size={14} className="text-slate-400" />
                    <span>Pressure: {metrics.queuePressure}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Active Alerts */}
            <div className="flex-1 overflow-y-auto max-h-96">
              {activeAlerts.length === 0 ? (
                <div className="p-6 text-center">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <h4 className="font-medium text-slate-800 mb-1">All Clear!</h4>
                  <p className="text-sm text-slate-500">
                    No active alerts. The clinic is running smoothly.
                  </p>
                </div>
              ) : (
                <div className="p-4 space-y-3">
                  {activeAlerts.map((alert) => (
                    <motion.div
                      key={alert.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`relative p-4 rounded-xl border-l-4 ${
                        alert.severity === 'critical' 
                          ? 'bg-red-50 border-red-500' 
                          : alert.severity === 'high'
                          ? 'bg-orange-50 border-orange-500'
                          : alert.severity === 'medium'
                          ? 'bg-yellow-50 border-yellow-500'
                          : 'bg-blue-50 border-blue-500'
                      }`}
                    >
                      <button
                        onClick={() => dismissAlert(alert.id)}
                        className="absolute top-2 right-2 p-1 hover:bg-white/50 rounded-lg transition-colors"
                      >
                        <X size={12} />
                      </button>
                      
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg bg-gradient-to-r ${getAlertColor(alert.type, alert.severity)}`}>
                          <alert.icon size={16} className="text-white" />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <h5 className="font-semibold text-sm text-slate-800 mb-1">
                            {alert.title}
                          </h5>
                          <p className="text-xs text-slate-600 mb-2">
                            {alert.message}
                          </p>
                          
                          <div className="bg-white/50 p-2 rounded-lg mb-3">
                            <p className="text-xs font-medium text-slate-700 mb-1">
                              💡 Recommendation:
                            </p>
                            <p className="text-xs text-slate-600">
                              {alert.recommendation}
                            </p>
                          </div>
                          
                          {alert.actions.length > 0 && (
                            <div className="flex gap-2 flex-wrap">
                              {alert.actions.map((action, index) => (
                                <button
                                  key={index}
                                  onClick={action.action}
                                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                                    action.type === 'primary'
                                      ? 'bg-indigo-500 text-white hover:bg-indigo-600'
                                      : action.type === 'danger'
                                      ? 'bg-red-500 text-white hover:bg-red-600'
                                      : 'bg-slate-500 text-white hover:bg-slate-600'
                                  }`}
                                >
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          )}
                          
                          <div className="mt-2 text-xs text-slate-400">
                            {alert.timestamp.toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-3 bg-slate-50 border-t">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {activeMonitoring ? '🟢 Monitoring active' : '🔴 Monitoring paused'}
                </span>
                <span>
                  Last check: {new Date().toLocaleTimeString()}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}