// ============================================================
// Main Layout Component - Navigation, Sidebar, Footer
// ============================================================

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQueueStore } from '@/store/queueStore';
import PulseCompanion from './PulseCompanion';
import PulseGuardian from './PulseGuardian';
import EmergencyAlert from './EmergencyAlert';
import {
  LayoutDashboard,
  Monitor,
  Search,
  BarChart3,
  ScanLine,
  LogOut,
  Menu,
  X,
  Activity,
  Sun,
  Moon,
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/waiting-room', label: 'Waiting Room', icon: Monitor },
  { path: '/track', label: 'Track Token', icon: Search },
  { path: '/ocr', label: 'OCR Scan', icon: ScanLine },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
];

export default function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, settings, updateSettings, patients } = useQueueStore();

  const waitingCount = patients.filter((p) => p.status === 'waiting').length;
  const servingPatient = patients.find((p) => p.status === 'serving');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleDarkMode = () => {
    updateSettings({ darkMode: !settings.darkMode });
  };

  const isDark = settings.darkMode;

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950 text-white' : 'bg-gradient-to-br from-blue-50 via-white to-emerald-50'}`}>
      {/* Top Navigation Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 h-16 ${
          isDark ? 'glass-dark' : 'glass'
        } flex items-center justify-between px-4 md:px-6`}
      >
        {/* Left: Logo + hamburger */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-white/20 transition-colors"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
              <Activity className="text-white" size={20} />
            </div>
            <span className="font-bold text-lg hidden sm:block gradient-text">
              Queue Vision Pro
            </span>
          </Link>
        </div>

        {/* Center: Status indicators */}
        <div className="hidden md:flex items-center gap-4">
          <div className={`px-3 py-1.5 rounded-full text-xs font-medium ${
            isDark ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-100 text-blue-700'
          }`}>
            🏥 {waitingCount} waiting
          </div>
          {servingPatient && (
            <div className={`px-3 py-1.5 rounded-full text-xs font-medium ${
              isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
            }`}>
              🔔 Serving: Token #{servingPatient.tokenNumber}
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleDarkMode}
            className={`p-2 rounded-lg transition-colors ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'
            }`}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user && (
            <div className="flex items-center gap-2">
              <span className={`hidden sm:block text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {user.username}
              </span>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg hover:bg-red-100 text-red-500 transition-colors"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-16 bottom-0 z-40 w-64 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 ${isDark ? 'glass-dark' : 'glass'}`}
      >
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-medium ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-500 to-emerald-500 text-white shadow-lg shadow-blue-500/25'
                    : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/5'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Bottom info card */}
        <div className="absolute bottom-4 left-4 right-4">
          <div className={`p-4 rounded-xl ${isDark ? 'bg-slate-800/50' : 'bg-blue-50'}`}>
            <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-blue-600'}`}>
              AI-Powered Queue System
            </p>
            <p className={`text-xs mt-1 ${isDark ? 'text-slate-500' : 'text-blue-400'}`}>
              v2.0 • Smart Predictions
            </p>
          </div>
        </div>
      </aside>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/20 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 min-h-screen">
        <div className="p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>

      {/* AI Components - Available on all authenticated pages */}
      <EmergencyAlert />
      <PulseCompanion />
      <PulseGuardian />
    </div>
  );
}
