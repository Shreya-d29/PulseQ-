import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Volume2, VolumeX, X, Phone } from 'lucide-react';
import { useQueueStore } from '@/store/queueStore';
import toast from 'react-hot-toast';

interface Emergency {
  id: string;
  tokenNumber: number;
  patientName: string;
  timestamp: Date;
}

export default function EmergencyAlert() {
  const { user, patients } = useQueueStore();
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [shownTokens, setShownTokens] = useState<Set<number>>(new Set());

  const isDoctor = user?.role === 'doctor' || user?.role === 'admin';

  useEffect(() => {
    if (!isDoctor) return;

    const checkEmergencies = setInterval(() => {
      const emergencyPatients = patients.filter(p => p.priority === 'emergency');

      emergencyPatients.forEach(patient => {
        if (!shownTokens.has(patient.tokenNumber)) {
          setShownTokens(prev => new Set(prev).add(patient.tokenNumber));

          const emergency: Emergency = {
            id: `${patient.tokenNumber}-${Date.now()}`,
            tokenNumber: patient.tokenNumber,
            patientName: patient.name,
            timestamp: new Date()
          };

          setEmergencies(prev => [emergency, ...prev]);

          // Play sound
          if (soundEnabled) {
            playSound();
          }

          // Speak
          speakAlert(emergency);

          // Toast
          toast.error(`🚨 EMERGENCY: Token #${patient.tokenNumber}`, { duration: 15000 });

          console.log('Emergency alert triggered for:', emergency);
        }
      });
    }, 2000);

    return () => clearInterval(checkEmergencies);
  }, [isDoctor, patients, shownTokens, soundEnabled]);

  const playSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = 800;
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);

      for (let i = 0; i < 3; i++) {
        osc.start(audioCtx.currentTime + i * 0.25);
        gain.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.25 + 0.15);
        osc.stop(audioCtx.currentTime + i * 0.25 + 0.15);
      }
    } catch (e) {
      console.error('Sound error:', e);
    }
  };

  const speakAlert = (emergency: Emergency) => {
    try {
      const msg = `Emergency! Patient ${emergency.patientName}, token ${emergency.tokenNumber} needs immediate attention!`;
      const utterance = new SpeechSynthesisUtterance(msg);
      utterance.rate = 0.8;
      speechSynthesis.cancel();
      speechSynthesis.speak(utterance);
    } catch (e) {
      console.error('Speech error:', e);
    }
  };

  const dismiss = (id: string) => {
    setEmergencies(prev => prev.filter(e => e.id !== id));
  };

  if (!isDoctor || emergencies.length === 0) return null;

  return (
    <AnimatePresence>
      {emergencies.map((emergency, index) => (
        <motion.div
          key={emergency.id}
          initial={{ opacity: 0, y: -100, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -100 }}
          className="fixed z-[9999] w-96 max-w-[95vw] right-4"
          style={{ top: `${20 + index * 320}px` }}
        >
          <div className="relative overflow-hidden rounded-2xl shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-r from-red-600 to-orange-500" />
            
            <motion.div
              animate={{ opacity: [0.2, 0.6, 0.2] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="absolute inset-0 bg-red-400/20"
            />

            <div className="relative p-6 text-white space-y-4">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="text-4xl"
              >
                🚨
              </motion.div>

              <div>
                <h3 className="text-2xl font-black">EMERGENCY ALERT</h3>
                <p className="text-xs opacity-90">CRITICAL - IMMEDIATE ATTENTION</p>
              </div>

              <div className="bg-white/15 rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-xs opacity-70">PATIENT</p>
                  <p className="text-xl font-bold">{emergency.patientName}</p>
                </div>
                <div>
                  <p className="text-xs opacity-70">TOKEN NUMBER</p>
                  <p className="text-3xl font-black">#{emergency.tokenNumber}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => dismiss(emergency.id)}
                  className="flex-1 px-4 py-3 bg-white text-red-600 font-bold rounded-lg hover:bg-gray-100 flex items-center justify-center gap-2"
                >
                  <Phone size={18} />
                  Attending
                </motion.button>

                <button
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className="px-4 py-3 bg-white/20 rounded-lg"
                >
                  {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>

                <button
                  onClick={() => dismiss(emergency.id)}
                  className="px-4 py-3 bg-white/20 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              <motion.div
                animate={{ boxShadow: ['0 0 0 0 rgba(255,255,255,0.7)', '0 0 0 20px rgba(255,255,255,0)'] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute inset-0 rounded-2xl pointer-events-none"
              />
            </div>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
