import { createContext } from 'react';
import type { ConfirmOptions } from '../components/common/ConfirmModal';

export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

export const ConfirmContext = createContext<ConfirmFn | null>(null);
