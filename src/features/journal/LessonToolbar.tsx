import React, { useState } from 'react';
import { Clock } from '@/features/journal/Clock';
import { Timer } from '@/features/journal/Timer';

export const LessonToolbar: React.FC = () => {
  const [timerMode, setTimerMode] = useState<'collapsed' | 'setup' | 'running' | 'paused' | 'completed'>('collapsed');

  const isSticky = timerMode === 'running' || timerMode === 'paused';

  return (
    <div className={`${isSticky ? 'sticky top-0' : ''} z-20 bg-white border-b border-gray-200 shadow-sm print:hidden`}>
      <div className="px-3 md:px-6 py-2 md:py-3 flex items-center justify-between">
        <div className="hidden md:block">
          <Clock />
        </div>
        <Timer onModeChange={setTimerMode} />
      </div>
    </div>
  );
};
