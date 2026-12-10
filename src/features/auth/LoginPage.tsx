import { GoogleLoginButton } from '@/features/auth/GoogleLoginButton';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { t } from '@/i18n';
import { BookOpen } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

export const LoginPage = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Spinner className="min-h-screen bg-gray-50" />
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="inline-block p-3 bg-indigo-100 rounded-full mb-4">
              <BookOpen className="w-12 h-12 text-indigo-600" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Random Teacher
            </h1>
            <p className="text-gray-600">
              {t.login.tagline}
            </p>
          </div>

          <div className="space-y-4">
            <GoogleLoginButton />
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              {t.login.signInHint}
            </p>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-sm text-gray-600">
            {t.login.pitch}
          </p>
        </div>
      </div>
    </div>
  );
};
