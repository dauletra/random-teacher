// Loaded only through a dynamic import from monitoring.ts. Named imports let
// the bundler drop the parts of the SDK the app does not use (replay, feedback).
export { captureException, init } from '@sentry/react';
