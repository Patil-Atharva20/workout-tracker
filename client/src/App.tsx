import { useState } from 'react';
import QuickReferencePage from './pages/QuickReferencePage';
import LongTermPlanPage from './pages/LongTermPlanPage';
import WorkoutLogPage from './pages/WorkoutLogPage';
import { Dumbbell, BookOpen, ClipboardCheck } from 'lucide-react';

type Page = 'quick' | 'plan' | 'log';

export default function App() {
  const [page, setPage] = useState<Page>('quick');

  return (
    <div className="app-shell">
      <nav className="top-nav">
        <div className="brand">12-Week Tracker</div>
        <div className="nav-links">
          <button className={page === 'quick' ? 'active' : ''} onClick={() => setPage('quick')}>
            Quick Reference
          </button>
          <button className={page === 'plan' ? 'active' : ''} onClick={() => setPage('plan')}>
            12-Week Plan
          </button>
          <button className={page === 'log' ? 'active' : ''} onClick={() => setPage('log')}>
            Log Set
          </button>
        </div>
      </nav>

      <main className="main-content">
        {page === 'quick' && <QuickReferencePage />}
        {page === 'plan' && <LongTermPlanPage />}
        {page === 'log' && <WorkoutLogPage />}
      </main>

      <nav className="bottom-nav">
        <button className={page === 'quick' ? 'active' : ''} onClick={() => setPage('quick')}>
          <Dumbbell size={20} />
          <span>Gym Guide</span>
        </button>
        <button className={page === 'plan' ? 'active' : ''} onClick={() => setPage('plan')}>
          <BookOpen size={20} />
          <span>12-Wk Plan</span>
        </button>
        <button className={page === 'log' ? 'active' : ''} onClick={() => setPage('log')}>
          <ClipboardCheck size={20} />
          <span>Log Set</span>
        </button>
      </nav>
    </div>
  );
}
