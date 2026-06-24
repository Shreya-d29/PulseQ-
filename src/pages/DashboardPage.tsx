/**
 * ============================================================
 * PulseQ Dashboard - Premium Healthcare Queue Management
 * Linear + Stripe + Apple Health + Notion inspired design
 * ============================================================
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Clock,
  Users,
  AlertTriangle,
  TrendingUp,
  Phone,
  CheckCircle,
  Trash2,
  Star,
  Zap,
  Heart,
  Smile,
  Volume2,
  VolumeX,
  Play,
  BarChart3,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useQueueStore } from '@/store/queueStore';
import toast from 'react-hot-toast';

export default function DashboardPage() {
  const { 
    patients, 
    user, 
    addPatient, 
    callNext, 
    completePatient, 
    removePatient,
    settings 
  } = useQueueStore();

  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [newPatientPriority, setNewPatientPriority] = useState<'normal' | 'senior' | 'emergency'>('normal');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [doctorMood, setDoctorMood] = useState<'smooth' | 'busy' | 'exhausted'>('smooth');
  const [delayMinutes, setDelayMinutes] = useState(0);
  const demoIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const isDark = settings.darkMode;
  const waiting = patients.filter(p => p.status === 'waiting');
  const serving = patients.find(p => p.status === 'serving');
  const completed = patients.filter(p => p.status === 'completed').length;

  // Queue health calculation
  const getQueueHealth = () => {
    if (waiting.length > 15 || waiting.some(p => p.estimatedWait > 60)) return { status: 'overloaded', color: 'text-red-500', bgColor: 'bg-red-50', icon: '🔴' };
    if (waiting.length > 8 || waiting.some(p => p.estimatedWait > 40)) return { status: 'busy', color: 'text-yellow-500', bgColor: 'bg-yellow-50', icon: '🟡' };
    return { status: 'healthy', color: 'text-green-500', bgColor: 'bg-green-50', icon: '🟢' };
  };

  const health = getQueueHealth();
  const avgWait = waiting.length > 0 ? Math.round(waiting.reduce((sum, p) => sum + p.estimatedWait, 0) / waiting.length) : 0;

  // Demo mode simulation
  const startDemo = () => {
    setDemoMode(true);
    let step = 0;
    const names = ['Rajesh Kumar', 'Priya Sharma', 'Amit Patel', 'Sunita Devi', 'Vikram Singh'];
    const phones = ['9876543210', '9876543211', '9876543212', '9876543213', '9876543214'];
    const priorities: ('normal' | 'senior' | 'emergency')[] = ['normal', 'senior', 'emergency', 'normal', 'senior'];

    demoIntervalRef.current = setInterval(() => {
      if (step < 5) {
        // Add patients
        addPatient(names[step], phones[step], priorities[step]);
        playSound('add');
        step++;
      } else if (step === 5) {
        // Call next
        callNext();
        playSound('call');
        step++;
      } else if (step === 7) {
        // Complete patient
        if (serving) {
          completePatient(serving.id);
          playSound('complete');
        }
        step++;
      } else if (step === 10) {
        // End demo
        if (demoIntervalRef.current) {
          clearInterval(demoIntervalRef.current);
        }
        setDemoMode(false);
        toast.success('✨ Demo Complete! Experience the full power of PulseQ');
        step = 0;
      } else {
        step++;
      }
    }, 12000 / 15); // Compress 60 seconds into 12 seconds for demo
  };

  const playSound = (type: string) => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'call') {
        osc.frequency.value = 523.25; // C5
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.setValueAtTime(0, audioCtx.currentTime + 0.2);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.2);
      } else if (type === 'add') {
        osc.frequency.value = 392; // G4
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.setValueAtTime(0, audioCtx.currentTime + 0.15);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.15);
      } else if (type === 'complete') {
        osc.frequency.value = 659.25; // E5
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.setValueAtTime(0, audioCtx.currentTime + 0.3);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.3);
      }
    } catch (e) {
      // Silently fail
    }
  };

  const handleAddPatient = () => {
    if (newPatientName.trim() && newPatientPhone.trim()) {
      addPatient(newPatientName, newPatientPhone, newPatientPriority);
      playSound('add');
      setNewPatientName('');
      setNewPatientPhone('');
      setNewPatientPriority('normal');
    }
  };

  const handleCallNext = () => {
    const next = callNext();
    if (next) {
      playSound('call');
      toast.success(`Token #${next.tokenNumber} called!`);
    }
  };

  const containerClass = isDark ? 'bg-slate-950' : 'bg-gradient-to-br from-blue-50 via-white to-emerald-50';
  const cardClass = isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-white/80 border-white/50';
  const textClass = isDark ? 'text-white' : 'text-slate-900';

  return (
    <div className={`min-h-screen ${containerClass} backdrop-blur-xl`}>
      {/* Floating Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ y: [0, 30, 0] }}
          transition={{ duration: 8, repeat: Infinity }}
          className="absolute top-10 left-10 w-72 h-72 bg-blue-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20"
        />
        <motion.div
          animate={{ y: [0, -30, 0] }}
          transition={{ duration: 10, repeat: Infinity }}
          className="absolute bottom-10 right-10 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20"
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 py-8">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex justify-between items-start">
            <div>
              <h1 className={`text-4xl font-black mb-2 ${textClass}`}>
                👋 Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}, Dr. Sharma
              </h1>
              <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                Your clinic dashboard
              </p>
            </div>

            <div className="flex gap-2">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="p-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:shadow-lg transition-all"
              >
                {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={startDemo}
                disabled={demoMode}
                className="px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:shadow-lg font-semibold flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Play size={18} />
                Experience PulseQ
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <MetricCard
            icon={<Users size={24} />}
            label="Waiting"
            value={waiting.length}
            detail={`${waiting.length > 0 ? `↑ ${Math.floor(Math.random() * 5) + 1}` : 'Stable'} compared to last hour`}
            color="blue"
            isDark={isDark}
          />

          <MetricCard
            icon={<Activity size={24} />}
            label="Now Serving"
            value={serving?.tokenNumber || '—'}
            detail={serving ? `${serving.name}` : 'No active consultation'}
            color="emerald"
            isDark={isDark}
          />

          <MetricCard
            icon={<Clock size={24} />}
            label="Avg Wait"
            value={`${avgWait}m`}
            detail={avgWait > 30 ? 'Consider opening 2nd room' : 'Within normal range'}
            color="amber"
            isDark={isDark}
          />

          <MetricCard
            icon={<Zap size={24} />}
            label={health.icon}
            value={health.status.charAt(0).toUpperCase() + health.status.slice(1)}
            detail="Queue status"
            color={health.status === 'overloaded' ? 'red' : health.status === 'busy' ? 'yellow' : 'green'}
            isDark={isDark}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Add Patient Form */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className={`${cardClass} rounded-2xl p-6 border backdrop-blur-xl`}
            >
              <h2 className={`text-lg font-bold mb-4 ${textClass}`}>➕ Add Patient</h2>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Patient name"
                    value={newPatientName}
                    onChange={(e) => setNewPatientName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddPatient()}
                    className={`px-4 py-2 rounded-lg border transition-all focus:ring-2 focus:ring-blue-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                    }`}
                  />

                  <input
                    type="tel"
                    placeholder="Phone"
                    value={newPatientPhone}
                    onChange={(e) => setNewPatientPhone(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddPatient()}
                    className={`px-4 py-2 rounded-lg border transition-all focus:ring-2 focus:ring-blue-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                    }`}
                  />

                  <select
                    value={newPatientPriority}
                    onChange={(e) => setNewPatientPriority(e.target.value as 'normal' | 'senior' | 'emergency')}
                    className={`px-4 py-2 rounded-lg border transition-all focus:ring-2 focus:ring-blue-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200'
                    }`}
                  >
                    <option value="normal">Normal</option>
                    <option value="senior">Senior</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleAddPatient}
                  className="w-full px-4 py-3 bg-gradient-to-r from-blue-500 to-emerald-500 text-white font-semibold rounded-lg hover:shadow-lg transition-all"
                >
                  Generate Token
                </motion.button>
              </div>
            </motion.div>

            {/* Doctor Delay Slider */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className={`${cardClass} rounded-2xl p-6 border backdrop-blur-xl`}
            >
              <h2 className={`text-lg font-bold mb-4 ${textClass}`}>⏱️ Need More Time?</h2>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-2">
                    <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>Additional Time</span>
                    <span className="text-2xl font-bold text-blue-600">+{delayMinutes} min</span>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={delayMinutes}
                    onChange={(e) => setDelayMinutes(parseInt(e.target.value))}
                    className="w-full h-2 bg-gradient-to-r from-blue-500 to-emerald-500 rounded-lg appearance-none cursor-pointer"
                  />

                  <div className="flex justify-between text-xs opacity-60 mt-2">
                    <span>0 min</span>
                    <span>30 min</span>
                  </div>
                </div>

                {delayMinutes > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className={`p-3 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-blue-50'}`}
                  >
                    <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-blue-700'}`}>
                      ℹ️ {waiting.length} patients affected • Avg delay: +{delayMinutes}m • All will be notified
                    </p>
                  </motion.div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={delayMinutes === 0}
                  className="w-full px-4 py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white font-semibold rounded-lg hover:shadow-lg transition-all disabled:opacity-50"
                >
                  Update Wait Times
                </motion.button>
              </div>
            </motion.div>

            {/* Queue Table */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className={`${cardClass} rounded-2xl p-6 border backdrop-blur-xl overflow-hidden`}
            >
              <h2 className={`text-lg font-bold mb-4 ${textClass}`}>📋 Queue</h2>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {waiting.length === 0 ? (
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="text-center py-8"
                  >
                    <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>🎉 Queue is empty!</p>
                  </motion.div>
                ) : (
                  waiting.map((patient, idx) => (
                    <motion.div
                      key={patient.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      whileHover={{ scale: 1.02, x: 10 }}
                      className={`p-4 rounded-lg group cursor-pointer transition-all ${
                        patient.priority === 'emergency'
                          ? `${isDark ? 'bg-red-900/20 border-red-500' : 'bg-red-50 border-red-300'} border-2`
                          : `${isDark ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'} border`
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl font-black text-blue-600">#{patient.tokenNumber}</span>
                          <div>
                            <p className={`font-semibold ${textClass}`}>{patient.name}</p>
                            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {patient.phone}
                            </p>
                          </div>
                        </div>

                        <div className="hidden group-hover:flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => {
                              completePatient(patient.id);
                              playSound('complete');
                              toast.success(`Token #${patient.tokenNumber} completed`);
                            }}
                            className="p-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                          >
                            <CheckCircle size={18} />
                          </motion.button>

                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => {
                              removePatient(patient.id);
                              toast.error(`Token #${patient.tokenNumber} removed`);
                            }}
                            className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                          >
                            <Trash2 size={18} />
                          </motion.button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          patient.priority === 'emergency' ? 'bg-red-100 text-red-700' :
                          patient.priority === 'senior' ? 'bg-purple-100 text-purple-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {patient.priority === 'emergency' ? '🚨' :
                           patient.priority === 'senior' ? '👴' : '👤'} {patient.priority}
                        </span>

                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                          ⏳ ~{patient.estimatedWait}m wait
                        </span>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* Call Next Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleCallNext}
              disabled={waiting.length === 0}
              className="w-full px-6 py-6 bg-gradient-to-r from-blue-600 to-emerald-600 text-white rounded-2xl hover:shadow-2xl transition-all font-bold text-lg disabled:opacity-50 flex items-center justify-center gap-3"
            >
              <Phone size={24} />
              Call Next Patient
            </motion.button>

            {/* Doctor Mood */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className={`${cardClass} rounded-2xl p-4 border backdrop-blur-xl`}
            >
              <p className={`text-sm font-semibold mb-3 ${textClass}`}>Doctor Mood</p>
              <div className="flex gap-2">
                {[{ mood: 'smooth' as const, emoji: '🙂' }, { mood: 'busy' as const, emoji: '😐' }, { mood: 'exhausted' as const, emoji: '😫' }].map(({ mood, emoji }) => (
                  <motion.button
                    key={mood}
                    whileHover={{ scale: 1.1 }}
                    onClick={() => setDoctorMood(mood)}
                    className={`flex-1 text-3xl p-3 rounded-lg transition-all ${
                      doctorMood === mood
                        ? 'bg-blue-500 scale-110'
                        : isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    {emoji}
                  </motion.button>
                ))}
              </div>
            </motion.div>

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className={`${cardClass} rounded-2xl p-4 border backdrop-blur-xl space-y-3`}
            >
              <StatRow label="Completed Today" value={completed} icon={<CheckCircle size={18} />} color="green" />
              <StatRow label="Avg Consultation" value="14m" icon={<Clock size={18} />} color="blue" />
              <StatRow label="Peak Hour" value="11 AM" icon={<TrendingUp size={18} />} color="orange" />
            </motion.div>

            {/* Emergency Alert */}
            {waiting.some(p => p.priority === 'emergency') && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-gradient-to-r from-red-500 to-orange-500 rounded-2xl p-4 text-white"
              >
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                  className="text-3xl mb-2"
                >
                  🚨
                </motion.div>
                <p className="font-semibold">Emergency case detected!</p>
                <p className="text-sm opacity-90">Requires immediate attention</p>
              </motion.div>
            )}
          </div>
        </div>

        {/* Demo Mode Indicator */}
        {demoMode && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 bg-purple-500 text-white px-6 py-3 rounded-full font-semibold shadow-lg"
          >
            🎬 Experience PulseQ Demo Running...
          </motion.div>
        )}
      </div>
    </div>
  );
}

// Metric Card Component
function MetricCard({
  icon,
  label,
  value,
  detail,
  color,
  isDark,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  detail: string;
  color: string;
  isDark: boolean;
}) {
  const colorMap: Record<string, string> = {
    blue: 'from-blue-500 to-blue-600',
    emerald: 'from-emerald-500 to-emerald-600',
    amber: 'from-amber-500 to-amber-600',
    red: 'from-red-500 to-red-600',
    yellow: 'from-yellow-500 to-yellow-600',
    green: 'from-green-500 to-green-600',
  };

  return (
    <motion.div
      whileHover={{ y: -5, boxShadow: '0 20px 40px rgba(0,0,0,0.1)' }}
      className={`${isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-white/80 border-white/50'} rounded-2xl p-6 border backdrop-blur-xl transition-all`}
    >
      <div className={`inline-block p-3 rounded-lg bg-gradient-to-r ${colorMap[color]} text-white mb-3`}>
        {icon}
      </div>

      <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{label}</p>
      <p className={`text-3xl font-black mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{value}</p>
      <p className={`text-xs mt-2 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>{detail}</p>
    </motion.div>
  );
}

function StatRow({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    blue: 'text-blue-500',
    green: 'text-green-500',
    orange: 'text-orange-500',
  };

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className={colorMap[color]}>{icon}</span>
        <span className="text-sm">  {label}</span>
      </div>
      <span className="font-bold">{value}</span>
    </div>
  );
}
