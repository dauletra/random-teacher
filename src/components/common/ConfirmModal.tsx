import React from 'react';
import { Modal } from './Modal';
import { t } from '@/i18n';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface ConfirmOptions {
  title: string;
  message: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
}

interface ConfirmModalProps extends ConfirmOptions {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const variantStyles = {
  danger: {
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    buttonBg: 'bg-red-600 hover:bg-red-700',
  },
  warning: {
    iconBg: 'bg-yellow-100',
    iconColor: 'text-yellow-700',
    buttonBg: 'bg-yellow-700 hover:bg-yellow-800',
  },
  info: {
    iconBg: 'bg-indigo-100',
    iconColor: 'text-indigo-600',
    buttonBg: 'bg-indigo-600 hover:bg-indigo-700',
  },
};

/** Yes/no dialog. Focus starts on "cancel", so Enter never deletes by accident. */
export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  title,
  message,
  description,
  confirmLabel = t.common.confirm,
  cancelLabel = t.common.cancel,
  variant = 'danger',
}) => {
  const styles = variantStyles[variant];

  return (
    <Modal isOpen={isOpen} onClose={onCancel} hideCloseButton>
      <div className="flex items-start gap-4">
        <div className={`flex-shrink-0 w-12 h-12 rounded-full ${styles.iconBg} flex items-center justify-center`} aria-hidden="true">
          <TriangleAlert className={`w-6 h-6 ${styles.iconColor}`} aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
          <p className="text-sm text-gray-600 mb-1">{message}</p>
          {description && <p className="text-sm text-gray-600">{description}</p>}
        </div>
      </div>
      <div className="mt-6 flex gap-3 justify-end">
        <Button
          type="button"
          data-autofocus
          onClick={onCancel}
          variant="secondary" size="md"
        >
          {cancelLabel}
        </Button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-11 px-4 py-2 text-sm font-medium text-white rounded-lg ${styles.buttonBg}`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
