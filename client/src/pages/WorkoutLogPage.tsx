import { useState, useEffect, useRef } from 'react';
import { WORKOUT_DAYS } from '../data/workoutPlan';
import {
  Sparkles,
  CheckCircle2,
  Database,
  AlertTriangle,
  PlusCircle,
  Paperclip,
  Upload,
  Download,
  Trash2,
} from 'lucide-react';
import { apiFetch, getApiError } from '../lib/api';

interface LoggedSet {
  _id?: string;
  entry: string;
  date: string;
  weekNumber: number;
  workoutDay: string;
  exercise: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  targetReps: string;
  rir: number;
  reviewStatus: string;
  formMistakes: string;
  painDiscomfort: string;
  painLevel: number;
  notes: string;
}

interface Attachment {
  _id: string;
  originalName: string;
  contentType: string;
  size: number;
  createdAt: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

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

export default function WorkoutLogPage() {
  const initialDay = getTodayWorkoutId();
  const initialExercises = WORKOUT_DAYS.find((d) => d.id === initialDay)?.exercises || [];

  const [date, setDate] = useState(getTodayDate());
  const [weekNumber, setWeekNumber] = useState(1);
  const [workoutDay, setWorkoutDay] = useState(initialDay);
  const [exercise, setExercise] = useState(initialExercises[0]?.name || '');
  const [setNumber, setSetNumber] = useState(1);
  const [weightKg, setWeightKg] = useState('');
  const [reps, setReps] = useState('');
  const [targetReps, setTargetReps] = useState(initialExercises[0]?.targetReps || '');
  const [rir, setRir] = useState('2');
  const [reviewStatus, setReviewStatus] = useState('Normal');
  const [formMistakes, setFormMistakes] = useState('');
  const [painDiscomfort, setPainDiscomfort] = useState('');
  const [painLevel, setPainLevel] = useState('0');
  const [notes, setNotes] = useState('');

  const [showOptional, setShowOptional] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);

  const [logs, setLogs] = useState<LoggedSet[]>([]);
  const [activeView, setActiveView] = useState<'all' | 'today' | 'byDay' | 'attention' | 'progress'>('today');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentStatus, setAttachmentStatus] = useState('');
  const [attachmentError, setAttachmentError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [aiFeedback, setAiFeedback] = useState('');
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<
    Array<{
      _id?: string;
      weekNumber: number;
      date: string;
      workoutDay: string;
      aiFeedback: string;
      setsCount: number;
      createdAt?: string;
    }>
  >([]);

  const currentDayPlan = WORKOUT_DAYS.find((d) => d.id === workoutDay) || WORKOUT_DAYS[0];

  const handleDayChange = (newDay: string) => {
    setWorkoutDay(newDay);
    const plan = WORKOUT_DAYS.find((d) => d.id === newDay);
    if (plan && plan.exercises.length > 0) {
      setExercise(plan.exercises[0].name);
      setTargetReps(plan.exercises[0].targetReps);
      setSetNumber(1);
    }
  };

  const handleExerciseChange = (newEx: string) => {
    setExercise(newEx);
    const found = currentDayPlan.exercises.find((e) => e.name === newEx);
    if (found) {
      setTargetReps(found.targetReps);
    }
    setSetNumber(1);
  };

  useEffect(() => {
    let active = true;
    apiFetch('/api/sets')
      .then(async (response) => {
        if (!response.ok) throw new Error(await getApiError(response, 'Could not load workout logs.'));
        return response.json();
      })
      .then((data) => {
        if (active) setLogs(data.sets || []);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatusIsError(true);
        setStatusMsg(error instanceof Error ? error.message : 'Could not load workout logs.');
      });
    apiFetch('/api/attachments')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await getApiError(response, 'Could not load attachments.'));
        }
        return response.json();
      })
      .then((data) => {
        if (active) setAttachments(data.attachments || []);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAttachmentError(true);
        setAttachmentStatus(
          error instanceof Error ? error.message : 'Could not load attachments.',
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : { reviews: [] }))
      .then((data) => {
        if (active) setReviews(data.reviews || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightKg || !reps) {
      setStatusIsError(true);
      setStatusMsg('Please enter Weight (kg) and Reps.');
      return;
    }

    setSaving(true);
    setStatusMsg('');

    const newSet: LoggedSet = {
      entry: `${date} · ${exercise} · Set ${setNumber}`,
      date,
      weekNumber,
      workoutDay,
      exercise,
      setNumber: Number(setNumber),
      weightKg: Number(weightKg),
      reps: Number(reps),
      targetReps,
      rir: Number(rir),
      reviewStatus,
      formMistakes,
      painDiscomfort,
      painLevel: Number(painLevel),
      notes,
    };

    try {
      const res = await apiFetch('/api/sets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSet),
      });
      if (!res.ok) throw new Error(await getApiError(res, 'Could not save this set.'));
      const data = await res.json();
      setLogs((prev) => [...(data.saved || [newSet]), ...prev]);
      setStatusIsError(false);
      setStatusMsg(`Saved Set ${setNumber} (${data.storage})`);
      setSetNumber((prev) => prev + 1);
      setFormMistakes('');
      setPainDiscomfort('');
      setPainLevel('0');
      setNotes('');
    } catch (error) {
      setStatusIsError(true);
      setStatusMsg(error instanceof Error ? `Save failed: ${error.message}` : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyzeWithGemini = async () => {
    setAnalyzing(true);
    setAiFeedback('');

    const sessionSets = logs.filter((l) => l.date === date || l.weekNumber === weekNumber);

    try {
      const res = await apiFetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workoutDay,
          date,
          weekNumber,
          sets: sessionSets.length > 0 ? sessionSets : logs.slice(0, 10),
          saveToDb: true,
        }),
      });
      if (!res.ok) throw new Error(await getApiError(res, 'Gemini analysis failed.'));
      const data = await res.json();
      setAiFeedback(data.aiFeedback);
      if (data.savedReview) {
        setReviews((prev) => [data.savedReview, ...prev]);
        setExpandedReviewId(null);
      }
      setStatusIsError(false);
      setStatusMsg(`Week ${weekNumber} review saved (${data.storage})`);
    } catch (error) {
      setStatusIsError(true);
      setStatusMsg(
        error instanceof Error
          ? `Analysis failed: ${error.message}`
          : 'Could not reach backend server for Gemini analysis.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUploadAttachment = async () => {
    if (!selectedFile) {
      setAttachmentError(true);
      setAttachmentStatus('Choose a file to upload.');
      return;
    }
    setAttachmentBusy(true);
    setAttachmentError(false);
    setAttachmentStatus('');
    const formData = new FormData();
    formData.append('file', selectedFile);
    try {
      const response = await apiFetch('/api/attachments', {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        throw new Error(await getApiError(response, 'Could not upload this attachment.'));
      }
      const data = await response.json();
      setAttachments((previous) => [data.attachment, ...previous]);
      setSelectedFile(null);
      setAttachmentStatus('Attachment uploaded.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error) {
      setAttachmentError(true);
      setAttachmentStatus(
        error instanceof Error ? `Upload failed: ${error.message}` : 'Upload failed.',
      );
    } finally {
      setAttachmentBusy(false);
    }
  };

  const handleDownloadAttachment = async (attachment: Attachment) => {
    setAttachmentBusy(true);
    setAttachmentError(false);
    setAttachmentStatus('');
    try {
      const response = await apiFetch(`/api/attachments/${attachment._id}/download`);
      if (!response.ok) {
        throw new Error(await getApiError(response, 'Could not download this attachment.'));
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setAttachmentError(true);
      setAttachmentStatus(
        error instanceof Error ? `Download failed: ${error.message}` : 'Download failed.',
      );
    } finally {
      setAttachmentBusy(false);
    }
  };

  const handleDeleteAttachment = async (attachment: Attachment) => {
    setAttachmentBusy(true);
    setAttachmentError(false);
    setAttachmentStatus('');
    try {
      const response = await apiFetch(`/api/attachments/${attachment._id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getApiError(response, 'Could not delete this attachment.'));
      }
      setAttachments((previous) => previous.filter((item) => item._id !== attachment._id));
      setAttachmentStatus('Attachment deleted.');
    } catch (error) {
      setAttachmentError(true);
      setAttachmentStatus(
        error instanceof Error ? `Delete failed: ${error.message}` : 'Delete failed.',
      );
    } finally {
      setAttachmentBusy(false);
    }
  };

  const filteredLogs = logs.filter((log) => {
    if (activeView === 'today') return log.date === date;
    if (activeView === 'byDay') return log.workoutDay === workoutDay;
    if (activeView === 'attention') {
      return ['Technique Issue', 'Pain — Review', 'Needs Follow-up'].includes(log.reviewStatus);
    }
    return true;
  });

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="badge">Daily Workout Check-in</div>
        <h1>Log Set & AI Review</h1>
        <p className="subtitle">Submit one entry per working set. Fast one-handed mobile form.</p>
      </header>

      <form className="card form-card" onSubmit={handleSubmitSet}>
        <div className="form-row-2">
          <label className="field">
            <span>1. Workout Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            <span>Week #</span>
            <input
              type="number"
              min={1}
              max={12}
              value={weekNumber}
              onChange={(e) => setWeekNumber(Number(e.target.value))}
            />
          </label>
        </div>

        <label className="field">
          <span>2. Workout Day</span>
          <select value={workoutDay} onChange={(e) => handleDayChange(e.target.value)}>
            {WORKOUT_DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>3. Exercise</span>
          <select value={exercise} onChange={(e) => handleExerciseChange(e.target.value)}>
            {currentDayPlan.exercises.map((ex) => (
              <option key={ex.name} value={ex.name}>
                {ex.name} ({ex.sets} × {ex.targetReps})
              </option>
            ))}
          </select>
        </label>

        <div className="form-row-3">
          <label className="field">
            <span>4. Set #</span>
            <input
              type="number"
              min={1}
              value={setNumber}
              onChange={(e) => setSetNumber(Number(e.target.value))}
              required
            />
          </label>
          <label className="field">
            <span>5. Weight (kg)</span>
            <input
              type="number"
              step="0.5"
              placeholder="e.g. 60"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>6. Reps</span>
            <input
              type="number"
              min={0}
              placeholder="e.g. 8"
              value={reps}
              onChange={(e) => setReps(e.target.value)}
              required
            />
          </label>
        </div>

        <div className="form-row-3">
          <label className="field">
            <span>7. Target Reps</span>
            <input type="text" value={targetReps} onChange={(e) => setTargetReps(e.target.value)} />
          </label>
          <label className="field">
            <span>8. RIR</span>
            <input type="number" min={0} max={10} value={rir} onChange={(e) => setRir(e.target.value)} />
          </label>
          <label className="field">
            <span>9. Status</span>
            <select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)}>
              <option value="Normal">Normal</option>
              <option value="Technique Issue">Technique Issue</option>
              <option value="Pain — Review">Pain — Review</option>
              <option value="Needs Follow-up">Needs Follow-up</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          className="toggle-btn"
          onClick={() => setShowOptional(!showOptional)}
        >
          {showOptional ? 'Hide' : 'Show'} Optional Feedback (Form, Pain, Notes)
        </button>

        {showOptional && (
          <div className="optional-fields">
            <label className="field">
              <span>10. Form mistakes or observations</span>
              <input
                type="text"
                placeholder="e.g. Slight butt wink at bottom"
                value={formMistakes}
                onChange={(e) => setFormMistakes(e.target.value)}
              />
            </label>
            <div className="form-row-2">
              <label className="field">
                <span>11. Pain or discomfort</span>
                <input
                  type="text"
                  placeholder="e.g. Left shoulder"
                  value={painDiscomfort}
                  onChange={(e) => setPainDiscomfort(e.target.value)}
                />
              </label>
              <label className="field">
                <span>12. Pain level (0–10)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={painLevel}
                  onChange={(e) => setPainLevel(e.target.value)}
                />
              </label>
            </div>
            <label className="field">
              <span>13. Additional notes</span>
              <textarea
                rows={2}
                placeholder="Sleep, energy, or other notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>
        )}

        <button type="submit" className="primary-btn" disabled={saving}>
          <PlusCircle size={18} />
          {saving ? 'Saving...' : `Save Set ${setNumber}`}
        </button>

        {statusMsg && (
          <div className={`status-banner ${statusIsError ? 'status-error' : ''}`} role={statusIsError ? 'alert' : 'status'}>
            {statusIsError ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            {statusMsg}
          </div>
        )}
      </form>

      <section className="card">
        <div className="card-title-row">
          <Paperclip size={20} />
          <h2>Private attachments</h2>
        </div>
        <p className="subtitle">Upload files up to 20 MB. Files are private and download as attachments.</p>
        <label className="field attachment-picker">
          <span>Choose a file</span>
          <input
            id="attachment-file"
            ref={fileInputRef}
            type="file"
            onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
          />
        </label>
        <button
          type="button"
          className="secondary-btn"
          onClick={handleUploadAttachment}
          disabled={attachmentBusy || !selectedFile}
        >
          <Upload size={18} />
          {attachmentBusy ? 'Working…' : 'Upload attachment'}
        </button>
        {attachmentStatus && (
          <div className={`status-banner ${attachmentError ? 'status-error' : ''}`} role={attachmentError ? 'alert' : 'status'}>
            {attachmentError ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            {attachmentStatus}
          </div>
        )}
        {attachments.length === 0 ? (
          <p className="empty-state">No attachments uploaded yet.</p>
        ) : (
          <ul className="attachment-list">
            {attachments.map((attachment) => (
              <li key={attachment._id} className="attachment-item">
                <div>
                  <strong>{attachment.originalName}</strong>
                  <span>{formatFileSize(attachment.size)}</span>
                </div>
                <div className="attachment-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Download ${attachment.originalName}`}
                    onClick={() => handleDownloadAttachment(attachment)}
                    disabled={attachmentBusy}
                  >
                    <Download size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete ${attachment.originalName}`}
                    onClick={() => handleDeleteAttachment(attachment)}
                    disabled={attachmentBusy}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {aiFeedback && (
        <section className="card">
          <div className="card-title-row">
            <Sparkles size={20} />
            <h2>Current AI Coach Response</h2>
          </div>
          <div className="ai-feedback">
            <pre>{aiFeedback}</pre>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-title-row">
          <Sparkles size={20} />
          <h2>Gemini AI Coach & MongoDB Weekly Save</h2>
        </div>
        <button
          type="button"
          className="secondary-btn"
          onClick={handleAnalyzeWithGemini}
          disabled={analyzing}
        >
          <Database size={18} />
          {analyzing ? 'Analyzing & Saving...' : `Analyze Week ${weekNumber} & Save to MongoDB`}
        </button>
      </section>

      <section className="card ai-history-card">
        <div className="card-title-row">
          <Sparkles size={20} />
          <h2>AI Chat History</h2>
          <span className="history-count">{reviews.length}</span>
        </div>
        {reviews.length === 0 ? (
          <p className="empty-state">No saved Gemini AI reviews yet.</p>
        ) : (
          <div className="ai-history-list">
            {reviews.map((rev, idx) => {
              const reviewId = rev._id || `${rev.date}-${rev.weekNumber}-${idx}`;
              const isExpanded = expandedReviewId === reviewId;
              return (
                <details
                  key={reviewId}
                  className="ai-history-item"
                  open={isExpanded}
                  onToggle={(event) => {
                    if (event.currentTarget.open) setExpandedReviewId(reviewId);
                    else if (expandedReviewId === reviewId) setExpandedReviewId(null);
                  }}
                >
                  <summary>
                    <span className="ai-history-title">Week {rev.weekNumber} · {rev.workoutDay}</span>
                    <span className="ai-history-meta">{rev.date} · {rev.setsCount} sets</span>
                  </summary>
                  <div className="ai-feedback ai-history-response">
                    <pre>{rev.aiFeedback}</pre>
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-title-row">
          <Database size={20} />
          <h2>Workout Set Log Views</h2>
        </div>
        <div className="day-pills">
          <button className={`pill ${activeView === 'today' ? 'active' : ''}`} onClick={() => setActiveView('today')}>
            Today&apos;s Workout
          </button>
          <button className={`pill ${activeView === 'all' ? 'active' : ''}`} onClick={() => setActiveView('all')}>
            All Logs
          </button>
          <button className={`pill ${activeView === 'byDay' ? 'active' : ''}`} onClick={() => setActiveView('byDay')}>
            By Workout Day
          </button>
          <button className={`pill ${activeView === 'attention' ? 'active' : ''}`} onClick={() => setActiveView('attention')}>
            Needs Attention
          </button>
          <button className={`pill ${activeView === 'progress' ? 'active' : ''}`} onClick={() => setActiveView('progress')}>
            Progress History
          </button>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="empty-state">No sets logged for this view yet.</p>
        ) : activeView === 'progress' ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Exercise</th>
                  <th>Weight</th>
                  <th>Reps</th>
                  <th>RIR</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((l, i) => (
                  <tr key={l._id || i}>
                    <td>{l.date}</td>
                    <td>{l.exercise}</td>
                    <td>{l.weightKg} kg</td>
                    <td>{l.reps}</td>
                    <td>{l.rir}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="log-list">
            {filteredLogs.map((l, i) => (
              <div key={l._id || i} className="log-item">
                <div className="log-top">
                  <strong>{l.exercise}</strong>
                  <span className={`status-tag ${l.reviewStatus !== 'Normal' ? 'warn' : ''}`}>
                    {l.reviewStatus !== 'Normal' && <AlertTriangle size={12} />} {l.reviewStatus}
                  </span>
                </div>
                <div className="log-meta">
                  {l.date} · Set {l.setNumber} · {l.weightKg} kg × {l.reps} reps (RIR {l.rir})
                </div>
                {(l.formMistakes || l.painDiscomfort || l.notes) && (
                  <div className="log-notes">
                    {l.formMistakes && <div>Form: {l.formMistakes}</div>}
                    {l.painDiscomfort && <div>Pain ({l.painLevel}/10): {l.painDiscomfort}</div>}
                    {l.notes && <div>Notes: {l.notes}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

