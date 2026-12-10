import { t } from '@/i18n';

const SIZES = { sm: 'h-5 w-5', md: 'h-8 w-8', lg: 'h-12 w-12' } as const;

interface SpinnerProps {
  size?: keyof typeof SIZES;
  /** Classes of the centering wrapper, e.g. `min-h-screen` or `py-12`. */
  className?: string;
}

export const Spinner = ({ size = 'lg', className = '' }: SpinnerProps) => (
  <div role="status" aria-label={t.common.loading} className={`flex items-center justify-center ${className}`}>
    <div className={`animate-spin rounded-full border-b-2 border-indigo-600 ${SIZES[size]}`} />
  </div>
);
