import type { ComponentProps } from 'react';

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** Read by screen readers and shown as a tooltip: an icon alone has no name. */
  label: string;
}

/** Icon-only button with a 44 px touch target. */
export const IconButton = ({ label, className = '', type = 'button', ...rest }: IconButtonProps) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={
      'min-w-11 min-h-11 inline-flex items-center justify-center rounded-lg transition-colors ' +
      'disabled:opacity-50 disabled:cursor-not-allowed ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ' +
      className
    }
    {...rest}
  />
);
