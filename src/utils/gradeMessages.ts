import toast from 'react-hot-toast';
import type { GradeInputOutcome } from '../services/lessonService';

/** One wording for grade feedback everywhere it can be entered. */
export const notifyGradeOutcome = (outcome: GradeInputOutcome) => {
  switch (outcome) {
    case 'saved':
      toast.success('Баға сақталды');
      break;
    case 'removed':
      toast.success('Баға жойылды');
      break;
    case 'absent':
      toast.success('Оқушы жоқ деп белгіленді');
      break;
    case 'invalid':
      toast.error('Баға 1 мен 10-ның арасында болу керек');
      break;
    case 'unchanged':
      break;
  }
};
