import type { Class } from '../types/class.types';
import { COLLECTIONS } from '../utils/firestore';
import { useLiveDoc } from './useLive';
import { t } from '../i18n';

export const useClass = (classId: string) => {
  const { data, status } = useLiveDoc<Class>(COLLECTIONS.CLASSES, classId || undefined);
  return {
    classData: data,
    loading: Boolean(classId) && status === 'loading',
    error: status === 'missing' ? t.loadErrors.classNotFound : status === 'error' ? t.loadErrors.classLoad : null,
  };
};
