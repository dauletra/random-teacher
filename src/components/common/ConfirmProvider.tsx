import { useCallback, useState, type ReactNode } from 'react';
import { ConfirmModal, type ConfirmOptions } from './ConfirmModal';
import { ConfirmContext, type ConfirmFn } from '../../context/ConfirmContext';

interface Request {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

/** Hosts the one confirmation dialog used by useConfirm() across the app. */
export const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const [request, setRequest] = useState<Request | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setRequest({ options, resolve });
      }),
    []
  );

  const answer = (confirmed: boolean) => {
    request?.resolve(confirmed);
    setRequest(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmModal
        {...(request?.options ?? { title: '', message: '' })}
        isOpen={request !== null}
        onConfirm={() => answer(true)}
        onCancel={() => answer(false)}
      />
    </ConfirmContext.Provider>
  );
};
