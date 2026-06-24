// ============================================================
// Token Tracking Page - Patient self-service tracking
// URL: /track or /token/:tokenNumber
// Shows queue position, estimated wait, live updates
// ============================================================

import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as QRCodeLib from 'qrcode.react';
const QRCode = QRCodeLib.default || QRCodeLib;
import { useQueueStore } from '@/store/queueStore';
import {
  Search,
  Clock,
  Users,
  Hash,
  Activity,
  Zap,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Download,
  Share2,
  QrCode,
} from 'lucide-react';

export default function TokenTrackingPage() {
  const { tokenNumber: urlToken } = useParams();
  const navigate = useNavigate();
  const { patients, settings, getQueuePosition, predictWaitTime, getServingPatient, getWaitingPatients } = useQueueStore();

  const [searchToken, setSearchToken] = useState(urlToken || '');
  const [trackedToken, setTrackedToken] = useState<number | null>(
    urlToken ? parseInt(urlToken) : null
  );
  const [notFound, setNotFound] = useState(false);
  const [showQR, setShowQR] = useState(false);

  const isDark = settings.darkMode;

  // Auto-update every 5 seconds
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(timer);
  }, []);

  // Find patient data
  const patientData = useMemo(() => {
    if (trackedToken === null) return null;
    return patients.find((p) => p.tokenNumber === trackedToken) || null;
  }, [patients, trackedToken]);

  const servingPatient = getServingPatient();
  const waitingPatients = getWaitingPatients();
  const queuePosition = trackedToken !== null ? getQueuePosition(trackedToken) : -1;
  const prediction = trackedToken !== null ? predictWaitTime(trackedToken) : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(searchToken);
    if (isNaN(num) || num < 1) {
      setNotFound(true);
      setTrackedToken(null);
      return;
    }

    const exists = patients.find((p) => p.tokenNumber === num);
    if (exists) {
      setTrackedToken(num);
      setNotFound(false);
    } else {
      setNotFound(true);
      setTrackedToken(null);
    }
  };

  // Status determination
  const getStatus = () => {
    if (!patientData) return 'not_found';
    if (patientData.status === 'serving') return 'serving';
    if (patientData.status === 'completed') return 'completed';
    if (queuePosition === 1) return 'next';
    return 'waiting';
  };

  const status = getStatus();

  const statusConfig = {
    serving: {
      label: "You're Being Served!",
      sublabel: 'Please proceed to the doctor',
      gradient: 'from-emerald-500 to-teal-500',
      icon: Activity,
      color: 'text-emerald-500',
    },
    next: {
      label: "You're Next!",
      sublabel: 'Get ready, you will be called shortly',
      gradient: 'from-blue-500 to-indigo-500',
      icon: Zap,
      color: 'text-blue-500',
    },
    waiting: {
      label: 'In Queue',
      sublabel: 'Please wait for your turn',
      gradient: 'from-amber-500 to-orange-500',
      icon: Clock,
      color: 'text-amber-500',
    },
    completed: {
      label: 'Consultation Complete',
      sublabel: 'Thank you for your visit',
      gradient: 'from-green-500 to-emerald-500',
      icon: CheckCircle2,
      color: 'text-green-500',
    },
    not_found: {
      label: 'Token Not Found',
      sublabel: 'Please check your token number',
      gradient: 'from-slate-500 to-slate-600',
      icon: Search,
      color: 'text-slate-500',
    },
  };

  const currentStatus = statusConfig[status];

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950' : 'bg-gradient-to-br from-blue-50 via-white to-emerald-50'}`}>
      {/* Header */}
      <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white/70 border-white/50'} backdrop-blur-xl border-b`}>
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
          >
            <ArrowLeft size={20} className={isDark ? 'text-white' : 'text-slate-600'} />
          </button>
          <div>
            <h1 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Track Your Token
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Enter or scan your token number
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="flex-1 relative">
              <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="number"
                value={searchToken}
                onChange={(e) => {
                  setSearchToken(e.target.value);
                  setNotFound(false);
                }}
                placeholder="Enter token number (e.g., 24)"
                className={`w-full pl-11 pr-4 py-3.5 rounded-2xl border text-sm transition-all focus:ring-2 focus:ring-blue-500/20 ${
                  isDark
                    ? 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-500'
                    : 'bg-white border-slate-200 placeholder-slate-400'
                }`}
                min={1}
              />
            </div>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="px-6 py-3.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium rounded-2xl hover:shadow-lg hover:shadow-blue-500/25 transition-all flex items-center gap-2"
            >
              <Search size={18} />
              Track
            </motion.button>
          </form>
        </motion.div>

        {/* Token Status Display */}
        {(trackedToken !== null || notFound) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            {/* Status Card */}
            <div className={`rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br ${currentStatus.gradient}`}>
              <div className="relative p-8 md:p-12 text-center text-white">
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute top-0 right-0 w-48 h-48 bg-white rounded-full -translate-y-1/2 translate-x-1/2" />
                  <div className="absolute bottom-0 left-0 w-32 h-32 bg-white rounded-full translate-y-1/2 -translate-x-1/2" />
                </div>

                <div className="relative z-10">
                  <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mx-auto mb-4">
                    <currentStatus.icon size={32} />
                  </div>

                  {trackedToken && !notFound && (
                    <motion.p
                      initial={{ scale: 0.5 }}
                      animate={{ scale: 1 }}
                      className="text-6xl md:text-7xl font-black mb-2"
                    >
                      #{trackedToken}
                    </motion.p>
                  )}

                  <h2 className="text-2xl font-bold">{currentStatus.label}</h2>
                  <p className="text-sm opacity-80 mt-1">{currentStatus.sublabel}</p>
                </div>
              </div>
            </div>

            {/* Detail Cards */}
            {patientData && status !== 'not_found' && (
              <div className="grid grid-cols-2 gap-4 mt-6">
                {/* Queue Position */}
                <div className={`p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
                  <Users size={20} className="text-blue-500 mb-2" />
                  <p className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {status === 'serving' ? '—' : status === 'completed' ? '✓' : queuePosition}
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Position in Queue
                  </p>
                </div>

                {/* Estimated Wait */}
                <div className={`p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
                  <Clock size={20} className="text-amber-500 mb-2" />
                  <p className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {status === 'serving' ? '0m' :
                     status === 'completed' ? '—' :
                     `${prediction?.estimatedWait ?? 0}m`}
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Estimated Wait
                  </p>
                </div>

                {/* Tokens Ahead */}
                <div className={`p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
                  <Hash size={20} className="text-purple-500 mb-2" />
                  <p className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {status === 'serving' || status === 'completed'
                      ? 0
                      : Math.max(0, queuePosition - 1)}
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Tokens Ahead
                  </p>
                </div>

                {/* AI Confidence */}
                <div className={`p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
                  <Zap size={20} className="text-emerald-500 mb-2" />
                  <p className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {prediction?.confidence ?? 0}%
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    AI Confidence
                  </p>
                </div>
              </div>
            )}

            {/* Patient Info */}
            {patientData && (
              <div className={`mt-4 p-5 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
                <h3 className={`font-semibold text-sm mb-3 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Patient Details
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Name</p>
                    <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {patientData.name}
                    </p>
                  </div>
                  <div>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Priority</p>
                    <p className={`font-medium text-sm capitalize ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {patientData.priority === 'emergency' ? '🔴 ' :
                       patientData.priority === 'senior' ? '🟡 ' : '🟢 '}
                      {patientData.priority}
                    </p>
                  </div>
                  <div>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Arrival Time</p>
                    <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {new Date(patientData.arrivalTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Status</p>
                    <p className={`font-medium text-sm capitalize ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {patientData.status}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* QR Code Section */}
            {trackedToken && !notFound && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mt-4"
              >
                <button
                  onClick={() => setShowQR(!showQR)}
                  className={`w-full p-4 rounded-2xl flex items-center justify-between ${
                    isDark
                      ? 'bg-gradient-to-r from-purple-500/20 to-pink-500/20 hover:from-purple-500/30 hover:to-pink-500/30 border border-purple-500/30'
                      : 'bg-gradient-to-r from-purple-50 to-pink-50 hover:from-purple-100 hover:to-pink-100 border border-purple-200'
                  } transition-all`}
                >
                  <div className="flex items-center gap-3">
                    <QrCode size={20} className={isDark ? 'text-purple-300' : 'text-purple-600'} />
                    <span className={`font-medium ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {showQR ? 'Hide QR Code' : 'Show QR Code'}
                    </span>
                  </div>
                </button>

                {showQR && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`mt-4 p-6 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm text-center`}
                  >
                    <p className={`text-sm font-medium mb-4 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      Scan this QR code to track your token
                    </p>
                    
                    <div className="flex justify-center mb-4">
                      <div className="p-4 bg-white rounded-xl">
                        <QRCode
                          value={`${window.location.origin}/#/token/${trackedToken}`}
                          size={200}
                          level="H"
                          includeMargin={true}
                          onClick={() => {
                            const qrCanvas = document.querySelector('canvas') as HTMLCanvasElement;
                            if (qrCanvas) {
                              const link = document.createElement('a');
                              link.href = qrCanvas.toDataURL('image/png');
                              link.download = `token-${trackedToken}-qr.png`;
                              link.click();
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => {
                          const qrCanvas = document.querySelector('canvas') as HTMLCanvasElement;
                          if (qrCanvas) {
                            const link = document.createElement('a');
                            link.href = qrCanvas.toDataURL('image/png');
                            link.download = `token-${trackedToken}-qr.png`;
                            link.click();
                          }
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium"
                      >
                        <Download size={16} />
                        Download QR
                      </button>
                      
                      <button
                        onClick={() => {
                          const url = `${window.location.origin}/#/token/${trackedToken}`;
                          if (navigator.share) {
                            navigator.share({
                              title: `Token #${trackedToken}`,
                              text: `Track my clinic token #${trackedToken}`,
                              url: url
                            });
                          } else {
                            // Fallback: copy to clipboard
                            navigator.clipboard.writeText(url);
                            alert('Link copied to clipboard!');
                          }
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors text-sm font-medium"
                      >
                        <Share2 size={16} />
                        Share Link
                      </button>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* Now Serving Indicator */}
            {servingPatient && status !== 'serving' && (
              <div className={`mt-4 p-4 rounded-2xl ${isDark ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100'} border`}>
                <div className="flex items-center gap-3">
                  <Loader2 size={18} className="text-emerald-500 animate-spin" />
                  <div>
                    <p className={`text-sm font-medium ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      Currently Serving: Token #{servingPatient.tokenNumber}
                    </p>
                    <p className={`text-xs ${isDark ? 'text-emerald-400/60' : 'text-emerald-600'}`}>
                      {servingPatient.name}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Quick Info */}
        {!trackedToken && !notFound && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="space-y-4"
          >
            <div className={`p-6 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm text-center`}>
              <Search size={48} className={`mx-auto mb-4 ${isDark ? 'text-slate-600' : 'text-slate-300'}`} />
              <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                Enter Your Token Number
              </h3>
              <p className={`text-sm mt-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                You received a token number when you registered. Enter it above to see your queue position and estimated wait time.
              </p>
            </div>

            {/* Current Queue Summary */}
            <div className={`p-6 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
              <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                📊 Current Queue Status
              </h3>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {servingPatient ? `#${servingPatient.tokenNumber}` : '—'}
                  </p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Serving</p>
                </div>
                <div>
                  <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {waitingPatients.length}
                  </p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Waiting</p>
                </div>
                <div>
                  <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    ~{predictWaitTime().estimatedWait}m
                  </p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Total Wait</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
