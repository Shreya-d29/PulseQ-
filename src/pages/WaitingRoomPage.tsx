// ============================================================
// Waiting Room Display - Public-facing patient view
// Shows current serving token, queue status, estimated wait
// Auto-refreshes every 10 seconds for live updates
// ============================================================

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQueueStore } from '@/store/queueStore';
import { Link } from 'react-router-dom';
import {
  Clock,
  Users,
  Activity,
  Volume2,
  Search,
  Zap,
  Star,
  ArrowRight,
} from 'lucide-react';

export default function WaitingRoomPage() {
  const { patients, settings, getWaitingPatients, getServingPatient, predictWaitTime } = useQueueStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const isDark = settings.darkMode;

  // Update time every second for live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-refresh queue data every 10 seconds
  useEffect(() => {
    const refreshTimer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000);
    return () => clearInterval(refreshTimer);
  }, []);

  const servingPatient = getServingPatient();
  const waitingPatients = getWaitingPatients();
  const prediction = predictWaitTime();

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950' : 'bg-gradient-to-br from-blue-50 via-white to-emerald-50'}`}>
      {/* Header */}
      <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white/70 border-white/50'} backdrop-blur-xl border-b`}>
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
              <Activity className="text-white" size={22} />
            </div>
            <div>
              <h1 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Waiting Room
              </h1>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Live Queue Display
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className={`text-right ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              <p className="text-2xl font-bold tabular-nums">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p className="text-xs">
                {currentTime.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Main Display: Current Token */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className={`rounded-3xl overflow-hidden shadow-2xl ${
            servingPatient
              ? 'bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-600'
              : isDark
              ? 'bg-gradient-to-br from-slate-800 to-slate-900'
              : 'bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600'
          }`}>
            {/* Pattern overlay */}
            <div className="relative p-8 md:p-12">
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white rounded-full translate-y-1/2 -translate-x-1/2" />
              </div>

              <div className="relative z-10 text-center text-white">
                <p className="text-sm font-medium opacity-80 uppercase tracking-wider mb-2">
                  {servingPatient ? '🔔 Now Serving' : '📋 Queue Status'}
                </p>

                {servingPatient ? (
                  <motion.div
                    key={servingPatient.tokenNumber}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 200 }}
                  >
                    <div className="text-8xl md:text-9xl font-black tabular-nums pulse-ring inline-block">
                      #{servingPatient.tokenNumber}
                    </div>
                    <p className="text-xl mt-4 font-medium">{servingPatient.name}</p>
                    <div className="flex items-center justify-center gap-2 mt-3">
                      <Volume2 size={16} />
                      <span className="text-sm opacity-80">Please proceed to the doctor</span>
                    </div>
                  </motion.div>
                ) : (
                  <div>
                    <div className="text-6xl md:text-7xl font-black opacity-30">—</div>
                    <p className="text-lg mt-4 opacity-80">
                      {waitingPatients.length > 0
                        ? 'Waiting for doctor to call next patient'
                        : 'No patients in queue'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            {
              label: 'Total Waiting',
              value: waitingPatients.length,
              icon: Users,
              gradient: 'from-blue-500 to-blue-600',
            },
            {
              label: 'Est. Total Wait',
              value: `${prediction.estimatedWait}m`,
              icon: Clock,
              gradient: 'from-amber-500 to-amber-600',
            },
            {
              label: 'AI Confidence',
              value: `${prediction.confidence}%`,
              icon: Zap,
              gradient: 'from-purple-500 to-purple-600',
            },
            {
              label: 'Priority Queue',
              value: patients.filter((p) => p.priority !== 'normal' && p.status === 'waiting').length,
              icon: Star,
              gradient: 'from-red-500 to-red-600',
            },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className={`p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}
            >
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.gradient} flex items-center justify-center mb-3`}>
                <stat.icon className="text-white" size={18} />
              </div>
              <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {stat.value}
              </p>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {stat.label}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Queue List */}
        <div className={`rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-lg overflow-hidden`}>
          <div className={`px-6 py-4 border-b ${isDark ? 'border-slate-700' : 'border-slate-200/50'}`}>
            <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
              📋 Queue Order
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Priority: Emergency → Senior → Normal (FIFO within same priority)
            </p>
          </div>

          {waitingPatients.length === 0 ? (
            <div className={`text-center py-16 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              <Users size={48} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">Queue is clear!</p>
              <p className="text-sm mt-1">No patients currently waiting</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              <AnimatePresence>
                {waitingPatients.map((patient, index) => {
                  const waitPred = predictWaitTime(patient.tokenNumber);
                  return (
                    <motion.div
                      key={patient.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05 }}
                      className={`px-6 py-4 flex items-center gap-4 ${
                        isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/50'
                      } transition-colors`}
                    >
                      {/* Position */}
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        index === 0
                          ? 'bg-emerald-100 text-emerald-700'
                          : isDark
                          ? 'bg-slate-700 text-slate-300'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {index + 1}
                      </div>

                      {/* Token */}
                      <div className={`w-14 h-14 rounded-xl flex items-center justify-center font-bold text-lg ${
                        patient.priority === 'emergency'
                          ? 'bg-red-100 text-red-700'
                          : patient.priority === 'senior'
                          ? 'bg-amber-100 text-amber-700'
                          : isDark
                          ? 'bg-blue-500/20 text-blue-300'
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        #{patient.tokenNumber}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium text-sm truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>
                          {patient.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            patient.priority === 'emergency'
                              ? 'bg-red-100 text-red-600'
                              : patient.priority === 'senior'
                              ? 'bg-amber-100 text-amber-600'
                              : isDark
                              ? 'bg-slate-700 text-slate-400'
                              : 'bg-blue-50 text-blue-600'
                          }`}>
                            {patient.priority === 'emergency' ? '🔴 Emergency' :
                             patient.priority === 'senior' ? '🟡 Senior' : '🟢 Normal'}
                          </span>
                        </div>
                      </div>

                      {/* Wait time */}
                      <div className="text-right">
                        <p className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                          ~{waitPred.estimatedWait}m
                        </p>
                        <p className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                          est. wait
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Track your token CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-8 text-center"
        >
          <Link
            to="/track"
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-all ${
              isDark
                ? 'bg-blue-500/20 text-blue-300 hover:bg-blue-500/30'
                : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
            }`}
          >
            <Search size={16} />
            Track Your Token
            <ArrowRight size={14} />
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
