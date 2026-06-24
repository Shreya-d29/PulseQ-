// ============================================================
// OCR Module Page - Scan paper tokens via image upload
// Extracts token numbers from uploaded images
// Allows manual correction if OCR fails
// ============================================================

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useQueueStore } from '@/store/queueStore';
import { processTokenImage, validateTokenNumber } from '@/utils/ocr';
import type { OCRResult } from '@/store/types';
import {
  ScanLine,
  Upload,
  Camera,
  CheckCircle2,
  AlertCircle,
  X,
  Edit3,
  Loader2,
  Image as ImageIcon,
  Zap,
} from 'lucide-react';

export default function OCRPage() {
  const { addPatientByToken, settings, patients } = useQueueStore();
  const isDark = settings.darkMode;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [addedToken, setAddedToken] = useState<number | null>(null);

  // Handle file selection
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Preview
    const reader = new FileReader();
    reader.onload = () => setSelectedImage(reader.result as string);
    reader.readAsDataURL(file);

    // Process OCR
    setIsProcessing(true);
    setOcrResult(null);
    setAddedToken(null);
    setShowManualEdit(false);

    try {
      const result = await processTokenImage(file);
      setOcrResult(result);

      if (result.success && result.tokenNumber) {
        setManualToken(result.tokenNumber.toString());
        toast.success(`Detected token number: ${result.tokenNumber}`);
      } else {
        toast.error('Could not extract token number');
        setShowManualEdit(true);
      }
    } catch {
      toast.error('OCR processing failed');
      setShowManualEdit(true);
    }

    setIsProcessing(false);
  };

  // Add extracted token to queue
  const handleAddToken = (tokenNum?: number) => {
    const token = tokenNum || validateTokenNumber(manualToken);
    if (!token) {
      toast.error('Invalid token number');
      return;
    }

    // Check duplicate
    const exists = patients.find((p) => p.tokenNumber === token);
    if (exists) {
      toast.error(`Token #${token} already exists in queue`);
      return;
    }

    try {
      addPatientByToken(token);
      setAddedToken(token);
      toast.success(`Token #${token} added to queue!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add token');
    }
  };

  // Reset the form
  const handleReset = () => {
    setSelectedImage(null);
    setOcrResult(null);
    setManualToken('');
    setShowManualEdit(false);
    setAddedToken(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Confidence color
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-emerald-500';
    if (confidence >= 50) return 'text-amber-500';
    return 'text-red-500';
  };

  const getConfidenceBg = (confidence: number) => {
    if (confidence >= 80) return isDark ? 'bg-emerald-500/10' : 'bg-emerald-50';
    if (confidence >= 50) return isDark ? 'bg-amber-500/10' : 'bg-amber-50';
    return isDark ? 'bg-red-500/10' : 'bg-red-50';
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
          OCR Token Scanner
        </h1>
        <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          Upload a picture of a paper token to automatically add it to the queue
        </p>
      </div>

      {/* Upload Area */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-lg overflow-hidden`}
      >
        {!selectedImage ? (
          <label
            className={`block cursor-pointer p-12 text-center transition-all ${
              isDark ? 'hover:bg-white/5' : 'hover:bg-blue-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center mx-auto mb-4 shadow-lg">
              <Camera className="text-white" size={36} />
            </div>
            <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
              Upload Token Image
            </h3>
            <p className={`text-sm mt-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Take a photo or upload an image of the paper token
            </p>
            <div className="flex items-center justify-center gap-4 mt-4">
              <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full ${
                isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                <Camera size={12} /> Camera
              </span>
              <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full ${
                isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                <Upload size={12} /> Upload
              </span>
              <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full ${
                isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}>
                <ImageIcon size={12} /> Gallery
              </span>
            </div>
          </label>
        ) : (
          <div>
            {/* Image Preview */}
            <div className="relative">
              <img
                src={selectedImage}
                alt="Uploaded token"
                className="w-full max-h-64 object-contain bg-slate-100"
              />
              <button
                onClick={handleReset}
                className="absolute top-3 right-3 p-2 bg-black/50 hover:bg-black/70 text-white rounded-lg transition-colors"
              >
                <X size={16} />
              </button>

              {/* Processing Overlay */}
              {isProcessing && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <div className="text-center text-white">
                    <Loader2 size={36} className="animate-spin mx-auto mb-2" />
                    <p className="text-sm font-medium">Processing image...</p>
                    <p className="text-xs opacity-70">Extracting token number</p>
                  </div>
                </div>
              )}

              {/* Scanning line animation */}
              {isProcessing && (
                <motion.div
                  className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-500 to-transparent"
                  animate={{ top: ['0%', '100%', '0%'] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* OCR Results */}
      <AnimatePresence>
        {ocrResult && !isProcessing && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {/* Confidence Score */}
            <div className={`p-5 rounded-2xl ${getConfidenceBg(ocrResult.confidence)} border ${
              isDark ? 'border-slate-700' : 'border-transparent'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${
                  ocrResult.confidence >= 80
                    ? 'bg-emerald-100'
                    : ocrResult.confidence >= 50
                    ? 'bg-amber-100'
                    : 'bg-red-100'
                } flex items-center justify-center`}>
                  <Zap size={20} className={getConfidenceColor(ocrResult.confidence)} />
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    OCR Confidence Score
                  </p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Raw text: "{ocrResult.rawText}"
                  </p>
                </div>
                <span className={`text-2xl font-bold ${getConfidenceColor(ocrResult.confidence)}`}>
                  {Math.round(ocrResult.confidence)}%
                </span>
              </div>

              {/* Confidence bar */}
              <div className="mt-3 h-2 bg-white/50 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${ocrResult.confidence}%` }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                  className={`h-full rounded-full ${
                    ocrResult.confidence >= 80
                      ? 'bg-emerald-500'
                      : ocrResult.confidence >= 50
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                  }`}
                />
              </div>
            </div>

            {/* Extracted Token */}
            {!addedToken && (
              <div className={`p-6 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-lg`}>
                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Extracted Token Number
                </h3>

                <div className="flex items-center gap-4">
                  <div className={`flex-1 flex items-center gap-3 p-3 rounded-xl ${
                    isDark ? 'bg-slate-800' : 'bg-slate-50'
                  }`}>
                    <ScanLine size={20} className="text-blue-500" />
                    {showManualEdit ? (
                      <input
                        type="number"
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="Enter token number"
                        className={`flex-1 bg-transparent outline-none text-lg font-bold ${
                          isDark ? 'text-white' : 'text-slate-800'
                        }`}
                        autoFocus
                        min={1}
                      />
                    ) : (
                      <span className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        #{ocrResult.tokenNumber}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      setShowManualEdit(!showManualEdit);
                      if (!showManualEdit && ocrResult.tokenNumber) {
                        setManualToken(ocrResult.tokenNumber.toString());
                      }
                    }}
                    className={`p-3 rounded-xl transition-colors ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                    title="Manual correction"
                  >
                    <Edit3 size={18} />
                  </button>
                </div>

                {ocrResult.confidence < 80 && (
                  <p className={`text-xs mt-2 flex items-center gap-1 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                    <AlertCircle size={12} />
                    Low confidence — please verify the token number
                  </p>
                )}

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleAddToken(showManualEdit ? undefined : ocrResult.tokenNumber ?? undefined)}
                  className="w-full mt-4 py-3 bg-gradient-to-r from-blue-500 to-emerald-500 text-white font-medium rounded-xl hover:shadow-lg transition-all flex items-center justify-center gap-2"
                >
                  <CheckCircle2 size={18} />
                  Add Token to Queue
                </motion.button>
              </div>
            )}

            {/* Success State */}
            {addedToken && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="p-8 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white text-center shadow-xl"
              >
                <CheckCircle2 size={48} className="mx-auto mb-3" />
                <h3 className="text-2xl font-bold">Token #{addedToken} Added!</h3>
                <p className="text-sm opacity-80 mt-1">Successfully added to the queue</p>

                <button
                  onClick={handleReset}
                  className="mt-6 px-6 py-2.5 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-medium transition-colors"
                >
                  Scan Another Token
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instructions */}
      <div className={`p-6 rounded-2xl ${isDark ? 'glass-dark' : 'glass'} shadow-sm`}>
        <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-slate-800'}`}>
          📋 How It Works
        </h3>
        <div className="space-y-3">
          {[
            { step: '1', text: 'Upload or take a photo of the paper token' },
            { step: '2', text: 'AI extracts the token number automatically' },
            { step: '3', text: 'Verify the extracted number (manual correction available)' },
            { step: '4', text: 'Click "Add Token to Queue" to register the patient' },
          ].map((item) => (
            <div key={item.step} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {item.step}
              </span>
              <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {item.text}
              </p>
            </div>
          ))}
        </div>

        <div className={`mt-4 p-3 rounded-xl ${isDark ? 'bg-amber-500/10' : 'bg-amber-50'} flex items-start gap-2`}>
          <AlertCircle size={14} className="text-amber-500 mt-0.5 shrink-0" />
          <p className={`text-xs ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
            <strong>Note:</strong> In the full-stack version, Tesseract.js runs on the backend for
            accurate OCR. This demo simulates the extraction process with manual correction support.
          </p>
        </div>
      </div>
    </div>
  );
}
