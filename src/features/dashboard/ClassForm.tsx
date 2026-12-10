import { useState } from 'react';
import type { Class } from '@/types/class.types';
import { t } from '@/i18n';
import { Button } from '@/components/ui/Button';

interface ClassFormProps {
  onSubmit: (name: string) => void;
  onCancel: () => void;
  initialData?: Class;
  submitLabel?: string;
}

export const ClassForm = ({
  onSubmit,
  onCancel,
  initialData,
  submitLabel = t.common.create,
}: ClassFormProps) => {
  const [name, setName] = useState(initialData?.name || '');
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim());
    setName('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="class-name"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          {t.classForm.nameLabel}
        </label>
        <input
          data-autofocus
          id="class-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.classForm.namePlaceholder}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          required
        />
        <p className="mt-1 text-xs text-gray-500">
          {t.classForm.nameHint}
        </p>
      </div>

      <div className="flex gap-3 pt-2">
        <Button
          type="submit"
          disabled={!name.trim()}
          variant="primary" size="md" className="flex-1"
        >
          {submitLabel}
        </Button>
        <Button
          type="button"
          onClick={onCancel}
          variant="secondary" size="md"
        >
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
};
