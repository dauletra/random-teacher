import type { KeyboardEvent, ReactNode } from 'react';

export interface TabItem<K extends string> {
  key: K;
  label: string;
}

interface TabsProps<K extends string> {
  /** Prefix for tab and panel ids; must be unique on the page. */
  id: string;
  tabs: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
  /** Classes of the tab list (layout, scrolling). */
  className?: string;
  /** Classes of each tab (padding and text size). */
  tabClassName?: string;
}

/**
 * Tab list per the WAI-ARIA pattern: one tab in the Tab order, arrows, Home and
 * End move between tabs. Pair each tab with a `TabPanel` of the same `id` and key.
 */
export const Tabs = <K extends string>({
  id,
  tabs,
  active,
  onChange,
  className = '',
  tabClassName = 'py-4 px-6 text-sm',
}: TabsProps<K>) => {
  const focusTab = (key: K) => {
    onChange(key);
    document.getElementById(`${id}-tab-${key}`)?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    const target =
      e.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : e.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (target === null) return;
    e.preventDefault();
    focusTab(tabs[target].key);
  };

  return (
    <div role="tablist" className={`flex ${className}`}>
      {tabs.map((tab, index) => {
        const selected = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`${id}-tab-${tab.key}`}
            aria-selected={selected}
            aria-controls={`${id}-panel-${tab.key}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={e => handleKeyDown(e, index)}
            className={`border-b-2 font-medium whitespace-nowrap flex-shrink-0 transition-colors focus-visible:outline-none focus-visible:bg-indigo-50 ${tabClassName} ${
              selected
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

interface TabPanelProps {
  id: string;
  tabKey: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}

/** Stays mounted while hidden, so a tab keeps its state when the teacher switches away. */
export const TabPanel = ({ id, tabKey, active, children, className }: TabPanelProps) => (
  <div
    role="tabpanel"
    id={`${id}-panel-${tabKey}`}
    aria-labelledby={`${id}-tab-${tabKey}`}
    hidden={!active}
    className={className}
  >
    {children}
  </div>
);
