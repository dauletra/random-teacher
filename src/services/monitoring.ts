/**
 * Error reporting. Without VITE_SENTRY_DSN (local work, emulators, tests) it
 * only logs to the console; with it, Sentry is loaded lazily and receives
 * every reported error plus uncaught ones.
 *
 * Privacy: the app holds children's names and grades. Sentry gets no
 * breadcrumbs (they would carry clicked labels like "Ахметов Әли: баға"),
 * no IP address, no session replay. Only the error, its stack and a context tag.
 */
type SentryModule = typeof import('./sentryClient');

let sentry: SentryModule | null = null;
const queued: Array<[unknown, string]> = [];

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;

export const initMonitoring = async (): Promise<void> => {
  if (!dsn || import.meta.env.VITE_USE_EMULATORS === 'true') return;
  try {
    const Sentry = await import('./sentryClient');
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_RELEASE as string | undefined,
      // No user fields, cookies, headers, bodies or query strings
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      beforeBreadcrumb: () => null,
    });
    sentry = Sentry;
    for (const [error, context] of queued.splice(0)) send(error, context);
  } catch (error) {
    console.error('Monitoring failed to start:', error);
  }
};

const send = (error: unknown, context: string) => {
  sentry?.captureException(error, { tags: { context } });
};

/** Logs an error and sends it to monitoring when that is configured. */
export const reportError = (error: unknown, context: string): void => {
  console.error(`${context}:`, error);
  if (sentry) send(error, context);
  else if (dsn && queued.length < 20) queued.push([error, context]);
};
