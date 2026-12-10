import type { Class } from '../types/class.types';
import { COLLECTIONS } from '../utils/firestore';
import { useLiveDoc } from './useLive';

export const useClass = (classId: string) => {
  const { data, status } = useLiveDoc<Class>(COLLECTIONS.CLASSES, classId || undefined);
  return {
    classData: data,
    loading: Boolean(classId) && status === 'loading',
    error: status === 'missing' ? 'Сынып табылмады' : status === 'error' ? 'Сыныпты жүктеу кезінде қате кетті' : null,
  };
};
