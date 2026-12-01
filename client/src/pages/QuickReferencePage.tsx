import { useState } from 'react';
import { WORKOUT_DAYS, SUBSTITUTIONS, WARMUP_STEPS, COOLDOWN_STEPS } from '../data/workoutPlan';
import { Dumbbell, Flame, RefreshCw, Info } from 'lucide-react';

function getTodayWorkoutId(): string {
  const day = new Date().getDay();
  const map: Record<number, string> = {
    1: 'Monday Upper A',
    2: 'Tuesday Lower A',
    3: 'Wednesday Recovery',
    4: 'Thursday Upper B',
    5: 'Friday Lower B',
    6: 'Saturday Conditioning',
    0: 'Other',
  };
  return map[day] || 'Monday Upper A';
}

export default function QuickReferencePage() {
  const [selectedDayId, setSelectedDayId] = useState<string>(getTodayWorkoutId());
  const [showSubs, setShowSubs] = useState(false);

  const currentDay = WORKOUT_DAYS.find((d) => d.id === selectedDayId) || WORKOUT_DAYS[0];

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="badge">Gym Quick Reference</div>
        <h1>Today&apos;s Session</h1>
        <p className="subtitle">Fast, phone-friendly reference between sets. Effort: 1–3 RIR.</p>
      </header>

      <div className="day-pills">
        {WORKOUT_DAYS.map((day) => (
          <button
            key={day.id}
            className={`pill ${day.id === selectedDayId ? 'active' : ''}`}
            onClick={() => setSelectedDayId(day.id)}
          >
            {day.shortLabel}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="card-title-row">
          <Dumbbell size={20} />
          <h2>{currentDay.label}</h2>
        </div>
        <div className="exercise-list">
          {currentDay.exercises.map((ex, idx) => (
            <div key={idx} className="exercise-row">
              <div className="exercise-name">
                <span className="ex-num">{idx + 1}.</span> {ex.name}
              </div>
              <div className="exercise-meta">
                <span className="meta-chip">{ex.sets} × {ex.targetReps}</span>
                <span className="meta-chip rir">RIR {ex.rir}</span>
                <span className="meta-chip rest">Rest {ex.rest}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="cues-box">
          <div className="cues-title">
            <Info size={16} /> Coaching Cues
          </div>
          <ul>
            {currentDay.cues.map((cue, i) => (
              <li key={i}>{cue}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <div className="card-title-row">
          <Flame size={20} />
          <h2>Warm-Up (8–10 min) & Cooldown</h2>
        </div>
        <ol className="compact-list">
          {WARMUP_STEPS.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
        <h3 className="subhead">Post-Workout (~5 min)</h3>
        <ul className="compact-list">
          {COOLDOWN_STEPS.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </section>

      <section className="card">
        <button className="toggle-btn" onClick={() => setShowSubs(!showSubs)}>
          <RefreshCw size={18} />
          <span>{showSubs ? 'Hide' : 'Show'} Equipment Substitutions</span>
        </button>
        {showSubs && (
          <div className="subs-table">
            {SUBSTITUTIONS.map((sub, i) => (
              <div key={i} className="sub-row">
                <strong>{sub.main}</strong>
                <span>{sub.alt}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

