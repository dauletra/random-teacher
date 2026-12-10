import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useClasses } from '@/hooks/useClasses';
import { useAllJournals } from '@/hooks/useAllJournals';
import { classService } from '@/services/classService';
import { ClassForm } from '@/features/dashboard/ClassForm';
import { ClassList } from '@/features/dashboard/ClassList';
import { Modal } from '@/components/common/Modal';
import type { Class } from '@/types/class.types';
import toast from 'react-hot-toast';
import { t } from '@/i18n';
import { reportError } from '@/services/monitoring';
import { Plus } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';

const T = t.dashboard;

export const DashboardPage = () => {
  const { user } = useAuth();
  const { classes, loading, error } = useClasses();
  const { journalsByClass, loading: journalsLoading } = useAllJournals();
  const [showForm, setShowForm] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);

  // Not awaited: the live list shows the class at once, also offline
  const handleCreate = (name: string) => {
    if (!user) return;
    setShowForm(false);
    classService.create(user.uid, name).catch((error) => {
      reportError(error, 'Error creating class');
      toast.error(T.createError);
    });
  };

  const handleUpdate = (name: string) => {
    if (!editingClass) return;
    const classId = editingClass.id;
    setEditingClass(null);
    classService.update(classId, { name }).catch((error) => {
      reportError(error, 'Error updating class');
      toast.error(T.updateError);
    });
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingClass(null);
  };

  if (loading || journalsLoading) {
    return (
      <Spinner className="py-12" />
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">
        {T.welcome(user?.displayName || t.common.teacher)}
      </h1>

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{T.title}</h1>
          <p className="text-gray-600 mt-1">
            {T.subtitle}
          </p>
        </div>
        <Button
            onClick={() => setShowForm(true)}
            variant="primary" size="md"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          {T.createClass}
        </Button>
      </div>

      {/* Create/Edit Form Modal */}
      <Modal
        isOpen={showForm || !!editingClass}
        onClose={handleCancel}
        title={editingClass ? T.editClass : T.createClass}
      >
        <ClassForm
          onSubmit={editingClass ? handleUpdate : handleCreate}
          onCancel={handleCancel}
          initialData={editingClass || undefined}
          submitLabel={editingClass ? t.common.save : t.common.create}
        />
      </Modal>

      {/* Classes List */}
      <div className="flex-1">
        <ClassList
          classes={classes}
          journalsByClass={journalsByClass}
          onCreateClick={() => setShowForm(true)}
        />
      </div>
    </div>
  );
};
