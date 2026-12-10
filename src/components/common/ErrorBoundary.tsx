import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { t } from '../../i18n';
import { reportError } from '../../services/monitoring';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** When this value changes (e.g. the route), a shown error is cleared. */
  resetKey?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render errors so a crash in one page shows a recovery screen
 * instead of a blank app.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, 'Unhandled render error');
    if (info.componentStack) console.error(info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div role="alert" className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-lg shadow p-6 text-center">
          <h1 className="text-lg font-semibold text-gray-900 mb-2">{t.errorBoundary.title}</h1>
          <p className="text-sm text-gray-600 mb-6">
            {t.errorBoundary.hint}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 min-h-11 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              {t.errorBoundary.reload}
            </button>
            <a
              href="/dashboard"
              className="px-4 py-2 min-h-11 inline-flex items-center justify-center text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {t.common.home}
            </a>
          </div>
        </div>
      </div>
    );
  }
}
