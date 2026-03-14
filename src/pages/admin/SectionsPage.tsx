import { useState, useMemo } from 'react';
import { AdminLayout } from './AdminLayout';
import { useSections } from '../../hooks/useSections';
import { sectionService } from '../../services/sectionService';
import type { Section } from '../../types/artifact.types';
import { GRADES } from '../../config/physicsConstants';
import toast from 'react-hot-toast';

const QUARTERS = [1, 2, 3, 4] as const;

export const SectionsPage = () => {
  const { sections, loading } = useSections();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState({ grade: 7, quarter: 1, label: '', order: 0 });

  const resetForm = () => {
    setFormData({ grade: 7, quarter: 1, label: '', order: 0 });
    setEditingId(null);
    setIsAdding(false);
  };

  const startEdit = (section: Section) => {
    setFormData({ grade: section.grade, quarter: section.quarter, label: section.label, order: section.order });
    setEditingId(section.id);
    setIsAdding(false);
  };

  const startAdd = () => {
    setFormData({ grade: 7, quarter: 1, label: '', order: 0 });
    setIsAdding(true);
    setEditingId(null);
  };

  const handleSave = async () => {
    if (!formData.label.trim()) {
      toast.error('Атауын енгізіңіз');
      return;
    }
    try {
      if (isAdding) {
        await sectionService.create({
          grade: formData.grade,
          quarter: formData.quarter,
          label: formData.label.trim(),
          order: formData.order,
        });
        toast.success('Бөлім қосылды');
      } else if (editingId) {
        await sectionService.update(editingId, {
          grade: formData.grade,
          quarter: formData.quarter,
          label: formData.label.trim(),
          order: formData.order,
        });
        toast.success('Бөлім жаңарды');
      }
      resetForm();
    } catch (error) {
      console.error('Error saving section:', error);
      toast.error('Сақтау кезінде қате кетті');
    }
  };

  const handleDelete = async (section: Section) => {
    if (!confirm(`"${section.label}" бөлімін жою керек пе?`)) return;
    try {
      await sectionService.delete(section.id);
      toast.success('Бөлім жойылды');
    } catch (error) {
      console.error('Error deleting section:', error);
      toast.error('Жою кезінде қате кетті');
    }
  };

  // Group sections by grade → quarter
  const grouped = useMemo(() => {
    const result: Record<number, Record<number, Section[]>> = {};
    for (const grade of GRADES) {
      result[grade] = {};
      for (const q of QUARTERS) {
        result[grade][q] = sections.filter(s => s.grade === grade && s.quarter === q);
      }
    }
    return result;
  }, [sections]);

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-3xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Бөлімдер</h1>
          {!isAdding && !editingId && (
            <button
              onClick={startAdd}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              Бөлім қосу
            </button>
          )}
        </div>

        {(isAdding || editingId) && (
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              {isAdding ? 'Жаңа бөлім' : 'Өңдеу'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Сынып</label>
                <select
                  value={formData.grade}
                  onChange={(e) => setFormData((prev) => ({ ...prev, grade: parseInt(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  {GRADES.map(g => (
                    <option key={g} value={g}>{g} сынып</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Тоқсан</label>
                <select
                  value={formData.quarter}
                  onChange={(e) => setFormData((prev) => ({ ...prev, quarter: parseInt(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  {QUARTERS.map(q => (
                    <option key={q} value={q}>{q} тоқсан</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1 flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Реті</label>
                <input
                  type="number"
                  value={formData.order}
                  onChange={(e) => setFormData((prev) => ({ ...prev, order: parseInt(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Атауы</label>
              <input
                type="text"
                value={formData.label}
                onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                placeholder="Колебания и волны, Законы сохранения..."
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              />
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleSave}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Сақтау
              </button>
              <button
                onClick={resetForm}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Кері қайту
              </button>
            </div>
          </div>
        )}

        {sections.length === 0 && !isAdding ? (
          <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
            <p className="text-gray-500 mb-4">Әзірге бөлімдер жоқ</p>
            <button
              onClick={startAdd}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              Бөлім қосу
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {GRADES.map(grade => {
              const hasAny = QUARTERS.some(q => grouped[grade][q].length > 0);
              if (!hasAny) return null;
              return (
                <div key={grade}>
                  <h2 className="text-lg font-semibold text-gray-800 mb-3">{grade} сынып</h2>
                  <div className="space-y-3">
                    {QUARTERS.map(q => {
                      const secs = grouped[grade][q];
                      if (secs.length === 0) return null;
                      return (
                        <div key={q} className="bg-white rounded-lg border border-gray-200">
                          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 rounded-t-lg">
                            <span className="text-sm font-medium text-gray-600">{q} тоқсан</span>
                          </div>
                          <div className="divide-y divide-gray-100">
                            {secs.map(section => (
                              <div key={section.id} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm text-gray-900">{section.label}</span>
                                  <span className="text-xs text-gray-400">(реті: {section.order})</span>
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => startEdit(section)}
                                    className="px-3 py-1 text-sm text-indigo-600 hover:text-indigo-900"
                                  >
                                    Өңдеу
                                  </button>
                                  <button
                                    onClick={() => handleDelete(section)}
                                    className="px-3 py-1 text-sm text-red-600 hover:text-red-900"
                                  >
                                    Жою
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
