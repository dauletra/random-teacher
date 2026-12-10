import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, EllipsisVertical, Trash2 } from 'lucide-react';
import type { Timestamp } from 'firebase/firestore';
import { IconButton } from '@/components/ui/IconButton';
import { t } from '@/i18n';

const T = t.journal;

const isToday = (date: Timestamp): boolean => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lessonDate = date.toDate();
  lessonDate.setHours(0, 0, 0, 0);
  return today.getTime() === lessonDate.getTime();
};

interface LessonNavigatorProps {
  date: Timestamp;
  /** Lessons are listed newest first: "previous" is the older one. */
  hasOlder: boolean;
  hasNewer: boolean;
  onOlder: () => void;
  onNewer: () => void;
  onDelete: () => void;
}

/** Date of the shown lesson, arrows to older and newer lessons, lesson menu. */
export const LessonNavigator = ({ date, hasOlder, hasNewer, onOlder, onNewer, onDelete }: LessonNavigatorProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside and on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      // Back to the button that opened the menu
      menuRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <div className="mb-3 md:mb-6 flex items-center justify-between print:hidden bg-white rounded-lg shadow px-3 py-2 md:p-4">
      <IconButton label={T.prevLesson} onClick={onOlder} disabled={!hasOlder} className="hover:bg-gray-100">
        <ChevronLeft className="w-4 h-4 md:w-5 md:h-5" aria-hidden="true" />
      </IconButton>

      <div className="text-center">
        {isToday(date) && <p className="text-xs md:text-sm text-indigo-600 font-medium">{T.today}</p>}
        <p className="text-lg md:text-2xl font-bold text-gray-900">{t.dates.short(date.toDate())}</p>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        <IconButton label={T.nextLesson} onClick={onNewer} disabled={!hasNewer} className="hover:bg-gray-100">
          <ChevronRight className="w-4 h-4 md:w-5 md:h-5" aria-hidden="true" />
        </IconButton>

        <div className="relative" ref={menuRef}>
          <IconButton
            label={T.lessonMenu}
            onClick={() => setMenuOpen(open => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="hover:bg-gray-100"
          >
            <EllipsisVertical className="w-4 h-4 md:w-5 md:h-5 text-gray-600" aria-hidden="true" />
          </IconButton>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10"
            >
              <button
                type="button"
                role="menuitem"
                // The only item: focus it so Enter / Space act at once
                autoFocus
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="w-full min-h-11 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none rounded-lg flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {T.deleteLesson}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
