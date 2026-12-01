import { PHASES, CARDIO_TARGETS, PROTEIN_OPTIONS, WORKOUT_DAYS } from '../data/workoutPlan';
import { Calendar, Target, Utensils, ShieldCheck, TrendingUp } from 'lucide-react';

export default function LongTermPlanPage() {
  return (
    <div className="page-container">
      <header className="page-header">
        <div className="badge">12-Week Programme</div>
        <h1>Strength, Fat-Loss & Conditioning</h1>
        <p className="subtitle">
          22yo male · 171 cm · 77 kg · 25–30% BF · 5 gym days/wk · 8:00 AM training · Non-veg Indian diet
        </p>
      </header>

      <section className="card">
        <div className="card-title-row">
          <Target size={20} />
          <h2>Starting Targets & Measurements</h2>
        </div>
        <div className="stats-grid">
          <div className="stat-box">
            <span className="stat-label">Calories</span>
            <span className="stat-value">~2,200 kcal</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Protein</span>
            <span className="stat-value">140–155 g/day</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Waist Target</span>
            <span className="stat-value">&lt; 85.5 cm</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Loss Rate</span>
            <span className="stat-value">0.25–0.75%/wk</span>
          </div>
        </div>
        <ul className="compact-list">
          <li>Weigh daily after bathroom; compare <strong>7-day averages</strong>, not single days.</li>
          <li>Measure waist weekly at the same location under consistent conditions.</li>
          <li>Adjust calories by ~150–200 kcal only after 2–3 weeks of consistent tracking.</li>
        </ul>
      </section>

      <section className="card">
        <div className="card-title-row">
          <Calendar size={20} />
          <h2>Weekly Structure</h2>
        </div>
        <ul className="compact-list">
          {WORKOUT_DAYS.map((d) => (
            <li key={d.id}>
              <strong>{d.label}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <div className="card-title-row">
          <TrendingUp size={20} />
          <h2>12-Week Progression & Phases</h2>
        </div>
        <p className="body-text">
          <strong>Double progression:</strong> Keep load the same while adding reps. Once all sets hit the top of the rep range with target RIR and clean form, increase load by 2.5–5%.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Weeks</th>
                <th>Focus</th>
                <th>Guidance</th>
              </tr>
            </thead>
            <tbody>
              {PHASES.map((p) => (
                <tr key={p.weeks}>
                  <td><strong>{p.weeks}</strong></td>
                  <td>{p.focus}</td>
                  <td>{p.guidance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-title-row">
          <TrendingUp size={20} />
          <h2>Cardio & Daily Steps</h2>
        </div>
        <p className="body-text">
          Zone 2 = conversational pace (talk test). Build toward 150–210 min/week of moderate aerobic activity.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Period</th>
                <th>Daily Steps</th>
                <th>Saturday Zone 2</th>
              </tr>
            </thead>
            <tbody>
              {CARDIO_TARGETS.map((c) => (
                <tr key={c.period}>
                  <td><strong>{c.period}</strong></td>
                  <td>{c.steps}</td>
                  <td>{c.zone2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-title-row">
          <Utensils size={20} />
          <h2>Indian Non-Veg Nutrition</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Food</th>
                <th>Portion</th>
                <th>Approx. Protein</th>
              </tr>
            </thead>
            <tbody>
              {PROTEIN_OPTIONS.map((p) => (
                <tr key={p.food}>
                  <td><strong>{p.food}</strong></td>
                  <td>{p.portion}</td>
                  <td>{p.protein}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="body-text" style={{ marginTop: '0.75rem' }}>
          <strong>8:00 AM Training:</strong> Light pre-workout option: 3 egg whites + 1 whole egg, 2 slices toast or 1 plain chapati, 1 banana, water. Post-workout: curd/Greek yogurt with oats, eggs, or chicken sandwich.
        </p>
      </section>

      <section className="card">
        <div className="card-title-row">
          <ShieldCheck size={20} />
          <h2>Recovery & Safety</h2>
        </div>
        <ul className="compact-list">
          <li>Aim for 7–9 hours of sleep.</li>
          <li>Stop immediately if you feel sharp pain, dizziness, or unusual breathlessness.</li>
          <li>Technique comes before load; brace trunk before squats and RDLs.</li>
        </ul>
      </section>
    </div>
  );
}

