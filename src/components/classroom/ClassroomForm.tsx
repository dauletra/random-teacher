import React, { useState } from 'react';
import type { Classroom } from '../../types/classroom.types';
import { t } from '../../i18n';

interface ClassroomFormProps {
  /** The classroom being edited; a new one is created without it. */
  classroom?: Classroom;
  onSubmit: (name: string, columns: number, desksPerColumn: number[]) => void;
  onCancel: () => void;
}

const DEFAULT_DESKS = 5;
const clamp = (n: number) => Math.min(10, Math.max(1, n));

export const ClassroomForm: React.FC<ClassroomFormProps> = ({ classroom, onSubmit, onCancel }) => {
  const [name, setName] = useState(classroom?.name || '');
  const [desksPerColumn, setDesksPerColumn] = useState<number[]>(
    classroom?.desksPerColumn || [DEFAULT_DESKS, DEFAULT_DESKS, DEFAULT_DESKS]
  );
  const columns = desksPerColumn.length;

  const handleColumnsChange = (value: string) => {
    const count = clamp(parseInt(value, 10) || 1);
    setDesksPerColumn(prev => Array.from({ length: count }, (_, i) => prev[i] ?? DEFAULT_DESKS));
  };

  const handleDeskCountChange = (columnIndex: number, value: string) => {
    const count = parseInt(value, 10);
    if (isNaN(count)) return;
    setDesksPerColumn(prev => prev.map((c, i) => (i === columnIndex ? clamp(count) : c)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(name.trim(), columns, desksPerColumn);
  };

  const totalDesks = desksPerColumn.reduce((sum, count) => sum + count, 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="classroom-name" className="block text-sm font-medium text-gray-700 mb-1">
          {t.classroom.nameLabel}
        </label>
        <input
          id="classroom-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.classroom.namePlaceholder}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          // The form replaces the list inside an open dialog, so it takes focus itself
          autoFocus
          required
        />
      </div>

      <div>
        <label htmlFor="classroom-columns" className="block text-sm font-medium text-gray-700 mb-1">
          {t.classroom.columns}
        </label>
        <input
          id="classroom-columns"
          type="number"
          min="1"
          max="10"
          value={columns}
          onChange={(e) => handleColumnsChange(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          required
        />
      </div>

      <fieldset>
        <legend className="block text-sm font-medium text-gray-700 mb-2">{t.classroom.desksPerColumn}</legend>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {desksPerColumn.map((count, index) => (
            <div key={index}>
              <label htmlFor={`classroom-column-${index}`} className="block text-xs text-gray-600 mb-1">
                {t.classroom.column(index + 1)}
              </label>
              <input
                id={`classroom-column-${index}`}
                type="number"
                min="1"
                max="10"
                value={count}
                onChange={(e) => handleDeskCountChange(index, e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
          ))}
        </div>
        {classroom && <p className="text-xs text-gray-500 mt-2">{t.classroom.layoutChangeNote}</p>}
      </fieldset>

      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200" aria-hidden="true">
        <h4 className="text-sm font-medium text-gray-700 mb-3">{t.classroom.preview}</h4>
        <div className="flex gap-4 overflow-x-auto">
          {desksPerColumn.map((count, columnIndex) => (
            <div key={columnIndex} className="flex flex-col items-center gap-2">
              <span className="text-xs text-gray-600">{t.classroom.column(columnIndex + 1)}</span>
              <div className="flex flex-col gap-1">
                {Array.from({ length: count }).map((_, deskIndex) => (
                  <div
                    key={deskIndex}
                    className="w-8 h-8 border-2 border-indigo-300 bg-indigo-50 rounded"
                    title={t.classroom.desk(deskIndex + 1)}
                  />
                ))}
              </div>
              <span className="text-xs text-gray-500">{t.classroom.deskCount(count)}</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-gray-600 mt-3">{t.classroom.total(totalDesks, totalDesks * 2)}</p>
      </div>

      <div className="flex gap-3 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
        >
          {t.common.cancel}
        </button>
        <button
          type="submit"
          disabled={!name.trim()}
          className="min-h-11 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {classroom ? t.common.save : t.common.create}
        </button>
      </div>
    </form>
  );
};
