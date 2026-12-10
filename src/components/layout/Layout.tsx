import type { ReactNode } from 'react';
import { Header } from './Header';
import type { HeaderVariant } from './Header';
import { OfflineBanner } from './OfflineBanner';
import { t } from '@/i18n';

interface LayoutProps {
  children: ReactNode;
  fullWidth?: boolean;
  headerVariant?: HeaderVariant;
  mobileTitle?: string;
}

export const Layout = ({ children, fullWidth, headerVariant, mobileTitle }: LayoutProps) => {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* First stop for keyboard users: jump past the header */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-white focus:text-indigo-700 focus:rounded-lg focus:shadow-lg"
      >
        {t.common.skipToContent}
      </a>
      <Header variant={headerVariant} mobileTitle={mobileTitle} />
      <OfflineBanner />
      <main
        id="main"
        tabIndex={-1}
        className={`focus:outline-none ${fullWidth ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'}`}
      >
        {children}
      </main>
    </div>
  );
};
