/** App mark: an indigo tile with a cube and a star. Decorative: the link around it carries the name. */
export const Logo = ({ className = 'w-10 h-10' }: { className?: string }) => (
  <svg
    className={`flex-shrink-0 ${className}`}
    viewBox="0 0 64 64"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="12" fill="#4f46e5" />
    <polygon points="32,14 48,24 32,34 16,24" fill="#a5b4fc" />
    <polygon points="16,24 32,34 32,50 16,40" fill="#818cf8" />
    <polygon points="32,34 48,24 48,40 32,50" fill="#6366f1" />
    <polygon points="50,12 52,16 56,16 53,19 54,23 50,20 46,23 47,19 44,16 48,16" fill="white" />
  </svg>
);
