import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '../common/Modal';
import { t } from '../../i18n';
import { parseStudentList, type StudentName } from '../../utils/studentNames';
import { studentService } from '../../services/studentService';
import { reportError } from '../../services/monitoring';

interface ImportStudentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  classId: string;
  defaultJournalId?: string;
  existing: StudentName[];
}

/** Paste a list (one student per line) and add everyone at once. */
export const ImportStudentsModal: React.FC<ImportStudentsModalProps> = ({
  isOpen,
  onClose,
  classId,
  defaultJournalId,
  existing,
}) => {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseStudentList(text, existing), [text, existing]);
  const count = parsed.students.length;

  const handleClose = () => {
    setText('');
    onClose();
  };

  // Not awaited: offline the write is kept locally and the live list shows the
  // students at once, while commit() resolves only after the server confirms
  const handleImport = () => {
    if (count === 0) return;
    studentService.createMany(classId, parsed.students, defaultJournalId).catch((error) => {
      reportError(error, 'Error importing students');
      toast.error(t.classSettings.importError);
    });
    toast.success(t.classSettings.imported(count));
    handleClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t.classSettings.importTitle} maxWidth="lg">
      <label htmlFor="import-students" className="block text-sm text-gray-600 mb-2">
        {t.classSettings.importHint}
      </label>
      <textarea
        id="import-students"
        data-autofocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.classSettings.importPlaceholder}
        rows={10}
        className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      <div className="mt-3 space-y-1 text-sm" aria-live="polite">
        {count > 0 && <p className="text-green-700">{t.classSettings.importReady(count)}</p>}
        {parsed.duplicates.length > 0 && (
          <p className="text-gray-600">{t.classSettings.importDuplicates(parsed.duplicates.length)}</p>
        )}
        {parsed.invalid.length > 0 && (
          <p className="text-amber-700">
            {t.classSettings.importInvalid(parsed.invalid.length)}: {parsed.invalid.slice(0, 3).join(', ')}
            {parsed.invalid.length > 3 && '…'}
          </p>
        )}
      </div>

      <div className="mt-6 flex gap-3 justify-end">
        <button
          type="button"
          onClick={handleClose}
          className="min-h-11 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          {t.common.cancel}
        </button>
        <button
          type="button"
          onClick={handleImport}
          disabled={count === 0}
          className="min-h-11 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t.classSettings.importButton(count)}
        </button>
      </div>
    </Modal>
  );
};
