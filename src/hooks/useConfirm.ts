import { useContext } from 'react';
import { ConfirmContext, type ConfirmFn } from '../context/ConfirmContext';

/**
 * Asks the teacher to confirm in an app dialog instead of window.confirm:
 * `if (!(await confirm({ title, message }))) return;`
 */
export const useConfirm = (): ConfirmFn => {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return confirm;
};
