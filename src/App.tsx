import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ConfirmProvider } from '@/components/common/ConfirmProvider';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/context/AuthContext';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { Layout } from '@/components/layout/Layout';

// Each page is its own chunk: the login screen does not download the journal
const LoginPage = lazy(() => import('@/features/auth/LoginPage').then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then(m => ({ default: m.DashboardPage })));
const ClassSettingsPage = lazy(() => import('@/features/class-settings/ClassSettingsPage').then(m => ({ default: m.ClassSettingsPage })));
const JournalPage = lazy(() => import('@/features/journal/JournalPage').then(m => ({ default: m.JournalPage })));
const RemotePage = lazy(() => import('@/features/remote/RemotePage').then(m => ({ default: m.RemotePage })));

const PageLoader = () => (
  <Spinner className="min-h-screen" />
);
import { t } from './i18n';
import { Spinner } from '@/components/ui/Spinner';

// Clears a crash screen when the user navigates to another page.
const RouteErrorBoundary = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <ConfirmProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#fff',
              color: '#363636',
            },
            success: {
              iconTheme: {
                primary: '#10b981',
                secondary: '#fff',
              },
            },
            // Errors stay longer: the teacher has to read and act on them
            error: {
              duration: 5000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <RouteErrorBoundary>
        <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <DashboardPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/classes/:classId/settings"
            element={
              <ProtectedRoute>
                <Layout headerVariant="back" mobileTitle={t.classSettings.mobileTitle}>
                  <ClassSettingsPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/journals/:journalId"
            element={
              <ProtectedRoute>
                <Layout fullWidth headerVariant="hidden-mobile">
                  <JournalPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/remote"
            element={
              <ProtectedRoute>
                <Layout headerVariant="back" mobileTitle={t.remote.title}>
                  <RemotePage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
