import React, { useState } from 'react';
import type { Classroom } from '../../types/classroom.types';
import { ClassroomForm } from './ClassroomForm';
import { Modal } from '../common/Modal';
import { useConfirm } from '../../hooks/useConfirm';
import { t } from '../../i18n';

interface ClassroomManagementModalProps {
  isOpen: boolean;
  classrooms: Classroom[];
  onClose: () => void;
  onCreateClassroom: (name: string, columns: number, desksPerColumn: number[]) => void;
  onUpdateClassroom: (id: string, name: string, columns: number, desksPerColumn: number[]) => void;
  onDeleteClassroom: (id: string) => void;
}

type Mode = { kind: 'list' } | { kind: 'create' } | { kind: 'edit'; classroom: Classroom };

export const ClassroomManagementModal: React.FC<ClassroomManagementModalProps> = ({
  isOpen,
  classrooms,
  onClose,
  onCreateClassroom,
  onUpdateClassroom,
  onDeleteClassroom,
}) => {
  const confirm = useConfirm();
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const toList = () => setMode({ kind: 'list' });

  const handleClose = () => {
    toList();
    onClose();
  };

  const handleDelete = async (classroom: Classroom) => {
    const ok = await confirm({
      title: t.classroom.deleteConfirm.title,
      message: t.classroom.deleteConfirm.message(classroom.name),
      confirmLabel: t.common.delete,
    });
    if (ok) onDeleteClassroom(classroom.id);
  };

  const title =
    mode.kind === 'list' ? t.classroom.manageTitle : mode.kind === 'create' ? t.classroom.createTitle : t.classroom.editTitle;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} maxWidth="2xl">
      {mode.kind === 'list' ? (
        <div className="space-y-4">
          {classrooms.length > 0 ? (
            <ul className="space-y-3">
              {classrooms.map((classroom) => (
                <li
                  key={classroom.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-4 bg-gray-50 rounded-lg border border-gray-200"
                >
                  <div>
                    <h3 className="font-semibold text-gray-900">{classroom.name}</h3>
                    <p className="text-sm text-gray-600">
                      {t.classroom.summary(classroom.columns, classroom.desksPerColumn.reduce((a, b) => a + b, 0))}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMode({ kind: 'edit', classroom })}
                      aria-label={`${t.common.edit}: ${classroom.name}`}
                      className="min-h-11 px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-100 transition-colors"
                    >
                      {t.common.edit}
                    </button>
                    <button
                      onClick={() => handleDelete(classroom)}
                      aria-label={`${t.common.delete}: ${classroom.name}`}
                      className="min-h-11 px-3 py-1.5 text-sm text-red-600 border border-red-300 rounded-md hover:bg-red-50 transition-colors"
                    >
                      {t.common.delete}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-gray-500 py-8">{t.classroom.noClassrooms}</p>
          )}

          <button
            onClick={() => setMode({ kind: 'create' })}
            className="w-full min-h-11 px-4 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {t.classroom.newClassroom}
          </button>
        </div>
      ) : (
        <ClassroomForm
          key={mode.kind === 'edit' ? mode.classroom.id : 'new'}
          classroom={mode.kind === 'edit' ? mode.classroom : undefined}
          onSubmit={(name, columns, desksPerColumn) => {
            if (mode.kind === 'edit') onUpdateClassroom(mode.classroom.id, name, columns, desksPerColumn);
            else onCreateClassroom(name, columns, desksPerColumn);
            toList();
          }}
          onCancel={toList}
        />
      )}
    </Modal>
  );
};
