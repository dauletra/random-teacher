import type { ComponentProps } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

const BASE =
  'inline-flex items-center justify-center gap-2 font-medium transition-colors ' +
  'disabled:opacity-50 disabled:cursor-not-allowed ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
  secondary: 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'text-gray-700 hover:bg-gray-100',
};

const SIZES: Record<Size, string> = {
  // Toolbars above the lesson tools: compact on phones
  sm: 'px-3 md:px-4 py-1.5 text-xs md:text-sm rounded-md gap-1.5',
  // Forms and dialogs: 44 px touch target
  md: 'min-h-11 px-4 py-2 text-sm rounded-lg',
  lg: 'min-h-11 px-6 py-3 text-base rounded-lg',
};

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
  size?: Size;
}

/** The app's button. `type` is passed through: inside a form the default is still submit. */
export const Button = ({ variant = 'primary', size = 'md', className = '', ...rest }: ButtonProps) => (
  <button className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`} {...rest} />
);
