// ============================================================
// Queue Vision Pro - Main Application Entry Point
// React Router DOM setup with protected and public routes
// ============================================================

import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useQueueStore } from '@/store/queueStore';
import Layout from '@/components/Layout';
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import WaitingRoomPage from '@/pages/WaitingRoomPage';
import TokenTrackingPage from '@/pages/TokenTrackingPage';
import OCRPage from '@/pages/OCRPage';
import AnalyticsPage from '@/pages/AnalyticsPage';

// Protected Route wrapper - redirects to login if not authenticated
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useQueueStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

// Public Route with Layout (for waiting room, etc.)
function PublicLayoutRoute({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export default function App() {
  return (
    <HashRouter>
      {/* Toast notification system */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            borderRadius: '12px',
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: 500,
          },
          success: {
            iconTheme: { primary: '#10b981', secondary: '#fff' },
          },
          error: {
            iconTheme: { primary: '#ef4444', secondary: '#fff' },
          },
        }}
      />

      <Routes>
        {/* Public Routes - No authentication required */}
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/waiting-room"
          element={
            <PublicLayoutRoute>
              <WaitingRoomPage />
            </PublicLayoutRoute>
          }
        />

        <Route
          path="/track"
          element={
            <PublicLayoutRoute>
              <TokenTrackingPage />
            </PublicLayoutRoute>
          }
        />

        <Route
          path="/token/:tokenNumber"
          element={
            <PublicLayoutRoute>
              <TokenTrackingPage />
            </PublicLayoutRoute>
          }
        />

        {/* Protected Routes - Authentication required */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ocr"
          element={
            <ProtectedRoute>
              <OCRPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <AnalyticsPage />
            </ProtectedRoute>
          }
        />

        {/* Landing Page */}
        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
