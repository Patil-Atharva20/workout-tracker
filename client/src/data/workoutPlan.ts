export interface ExerciseItem {
  name: string;
  sets: number;
  targetReps: string;
  rir: string;
  rest: string;
}

export interface WorkoutDayPlan {
  id: string;
  label: string;
  shortLabel: string;
  focus: string;
  exercises: ExerciseItem[];
  cues: string[];
  notes?: string[];
}

export const WORKOUT_DAYS: WorkoutDayPlan[] = [
  {
    id: 'Monday Upper A',
    label: 'Monday — Upper A (strength)',
    shortLabel: 'Mon · Upper A',
    focus: 'Strength',
    exercises: [
      { name: 'Barbell bench press', sets: 4, targetReps: '6–8', rir: '2', rest: '2–3 min' },
      { name: 'Lat pulldown', sets: 4, targetReps: '8–10', rir: '2', rest: '2 min' },
      { name: 'Seated cable row', sets: 3, targetReps: '8–10', rir: '1–2', rest: '90–120 sec' },
      { name: 'Seated dumbbell overhead press', sets: 3, targetReps: '8–10', rir: '2', rest: '2 min' },
      { name: 'Dumbbell lateral raise', sets: 3, targetReps: '12–15', rir: '1–2', rest: '60 sec' },
      { name: 'Incline dumbbell curl', sets: 3, targetReps: '10–12', rir: '1–2', rest: '60 sec' },
      { name: 'Rope triceps pushdown', sets: 3, targetReps: '10–12', rir: '1–2', rest: '60 sec' },
    ],
    cues: [
      'Set the shoulder blades on bench',
      'Keep ribs stacked over pelvis during overhead pressing',
      'Lead rows with elbows',
      'Control each lowering phase',
    ],
  },
  {
    id: 'Tuesday Lower A',
    label: 'Tuesday — Lower A (squat & bilateral strength)',
    shortLabel: 'Tue · Lower A',
    focus: 'Squat & Bilateral Strength',
    exercises: [
      { name: 'Barbell back squat', sets: 4, targetReps: '6–8', rir: '2', rest: '3 min' },
      { name: '45° leg press', sets: 3, targetReps: '10–12', rir: '2', rest: '2 min' },
      { name: 'Seated or lying leg curl', sets: 3, targetReps: '10–12', rir: '1–2', rest: '90–120 sec' },
      { name: 'Light dumbbell Romanian deadlift (RDL)', sets: 3, targetReps: '8–10', rir: '2–3', rest: '2 min' },
      { name: 'Seated calf raise', sets: 4, targetReps: '12–15', rir: '1–2', rest: '60 sec' },
      { name: 'Hanging knee raise or captain’s chair', sets: 3, targetReps: '10–15', rir: '2', rest: '60 sec' },
    ],
    cues: [
      'Brace before squatting; keep the whole foot planted',
      'Hinge at the hips during RDLs; only lower as far as you can maintain a neutral spine',
      'Avoid swinging during knee raises',
    ],
  },
  {
    id: 'Wednesday Recovery',
    label: 'Wednesday — Recovery & mobility',
    shortLabel: 'Wed · Recovery',
    focus: 'Recovery & Mobility',
    exercises: [
      { name: 'Conversational Walk', sets: 1, targetReps: '20–35 min', rir: 'Easy', rest: '—' },
      { name: 'Mobility Flow (Section 3)', sets: 1, targetReps: '10–15 min', rir: 'Smooth', rest: '—' },
    ],
    cues: ['This is recovery, not another hard training day.'],
  },
  {
    id: 'Thursday Upper B',
    label: 'Thursday — Upper B (hypertrophy)',
    shortLabel: 'Thu · Upper B',
    focus: 'Hypertrophy',
    exercises: [
      { name: 'Incline dumbbell press (around 30°)', sets: 4, targetReps: '8–10', rir: '2', rest: '2 min' },
      { name: 'Assisted pull-up', sets: 4, targetReps: '8–10', rir: '1–2', rest: '2 min' },
      { name: 'Chest-supported row', sets: 3, targetReps: '10–12', rir: '1–2', rest: '90 sec' },
      { name: 'Cable fly or pec deck', sets: 3, targetReps: '12–15', rir: '1–2', rest: '60–90 sec' },
      { name: 'Cable or machine lateral raise', sets: 3, targetReps: '12–15', rir: '1–2', rest: '60 sec' },
      { name: 'Cable face pull', sets: 3, targetReps: '15–20', rir: '1–2', rest: '60 sec' },
      { name: 'EZ-bar curl', sets: 3, targetReps: '10–12', rir: '1–2', rest: '60 sec' },
      { name: 'Overhead cable triceps extension', sets: 3, targetReps: '10–12', rir: '1–2', rest: '60 sec' },
    ],
    cues: [
      'Keep incline pressing controlled',
      'Pull elbows toward hips on pull-ups',
      'Avoid shrugging on lateral raises',
      'Pull face pulls toward eye level',
    ],
  },
  {
    id: 'Friday Lower B',
    label: 'Friday — Lower B (hinge & unilateral emphasis)',
    shortLabel: 'Fri · Lower B',
    focus: 'Hinge & Unilateral',
    exercises: [
      { name: 'Dumbbell or barbell RDL', sets: 4, targetReps: '8–10', rir: '2', rest: '2–3 min' },
      { name: 'Bulgarian split squat', sets: 3, targetReps: '8–10 per leg', rir: '2', rest: '90 sec' },
      { name: 'Leg press (comfortable stance)', sets: 3, targetReps: '12–15', rir: '1–2', rest: '2 min' },
      { name: 'Seated or lying leg curl', sets: 3, targetReps: '10–12', rir: '1–2', rest: '90 sec' },
      { name: 'Standing Smith-machine calf raise', sets: 4, targetReps: '10–12', rir: '1–2', rest: '60 sec' },
      { name: 'Cable Pallof press', sets: 3, targetReps: '12–15 per side', rir: '2', rest: '60 sec' },
      { name: 'Side plank', sets: 3, targetReps: '30–45 sec per side', rir: 'controlled', rest: '45–60 sec' },
    ],
    cues: [
      'Keep the RDL load close to the legs; stop before lower back rounds',
      'Control split-squat depth',
      'Resist trunk rotation on Pallof presses',
    ],
  },
  {
    id: 'Saturday Conditioning',
    label: 'Saturday — Conditioning, carries & core',
    shortLabel: 'Sat · Conditioning',
    focus: 'Conditioning & Core',
    exercises: [
      { name: 'Zone 2 cardio (treadmill/bike/elliptical/walk)', sets: 1, targetReps: '30–60 min', rir: 'Talk test', rest: '—' },
      { name: 'Farmer’s carries', sets: 4, targetReps: '30–40 m', rir: 'Moderate-heavy', rest: '90 sec' },
      { name: 'Bird dog', sets: 3, targetReps: '8 per side', rir: 'Slow & steady', rest: '60 sec' },
      { name: 'Optional back extension', sets: 2, targetReps: '12–15', rir: 'Pain-free', rest: '60 sec' },
      { name: 'Mobility/downregulation', sets: 1, targetReps: '10 min', rir: 'Easy', rest: '—' },
    ],
    cues: [
      'Walk tall on carries, keep trunk steady with controlled steps',
      'Move slowly on bird dog without rotating the pelvis',
      'Do not hyperextend the lower back on back extensions',
    ],
  },
  {
    id: 'Other',
    label: 'Sunday / Other — Full Rest',
    shortLabel: 'Sun · Rest',
    focus: 'Full Rest',
    exercises: [{ name: 'Normal easy movement', sets: 1, targetReps: 'Optional', rir: 'Easy', rest: '—' }],
    cues: ['No structured training. Normal easy movement is fine.'],
  },
];

export const SUBSTITUTIONS = [
  { main: 'Barbell back squat', alt: 'Smith-machine squat, goblet squat or leg press' },
  { main: 'Barbell bench press', alt: 'Machine chest press or flat dumbbell bench press' },
  { main: 'Incline dumbbell press', alt: 'Smith-machine incline press or incline cable press' },
  { main: 'Lat pulldown', alt: 'Assisted pull-up or half-kneeling single-arm cable pulldown' },
  { main: 'Seated cable row', alt: 'Chest-supported machine row or incline dumbbell row' },
  { main: 'Bulgarian split squat', alt: 'Smith-machine split squat or dumbbell reverse lunge' },
  { main: 'Seated/lying leg curl', alt: 'Assisted Nordic curl or Swiss-ball leg curl' },
  { main: 'Cable face pull', alt: 'Rear-delt fly machine or prone incline dumbbell rear-delt raise' },
];

export const WARMUP_STEPS = [
  'Easy treadmill or elliptical — 3 minutes',
  'Cat-camel — 8 repetitions',
  'Thoracic windmills — 8 per side',
  '90/90 hip rotations — 6 per side',
  'Half-kneeling ankle rocks — 10 per side',
  'Bodyweight squat-to-stand — 6 repetitions',
  '2–4 progressively heavier practice sets before first main lift (not working sets)',
];

export const COOLDOWN_STEPS = [
  'Slow, comfortable breathing — 1–2 minutes',
  'Half-kneeling hip-flexor stretch — 30 sec per side',
  'Doorway chest stretch — 30 sec per side',
];

export const PROTEIN_OPTIONS = [
  { food: 'Eggs', portion: '3 whole eggs', protein: '18 g' },
  { food: 'Chicken', portion: '150 g', protein: '45 g' },
  { food: 'Fish', portion: '150 g', protein: '30 g' },
  { food: 'Curd', portion: '200 g', protein: '7 g' },
  { food: 'Paneer', portion: '100 g', protein: '18 g' },
  { food: 'Dal', portion: '1 cup', protein: '14 g' },
  { food: 'Milk', portion: '500 ml', protein: '17 g' },
];

export const PHASES = [
  { weeks: '1–2', focus: 'Technique and calibration', guidance: 'Use 3–4 RIR; learn squat and hip-hinge patterns.' },
  { weeks: '3–6', focus: 'Accumulation', guidance: 'Use 2–3 RIR; add reps, then load.' },
  { weeks: '7', focus: 'Deload', guidance: 'Reduce working sets by ~40–50%; keep movement quality high.' },
  { weeks: '8–11', focus: 'Build and consolidate', guidance: 'Resume gradual progression, generally 1–2 RIR on hard sets.' },
  { weeks: '12', focus: 'Easier week and review', guidance: 'Reduce fatigue; review measurements, technique and performance. Avoid maximal tests.' },
];

export const CARDIO_TARGETS = [
  { period: 'Weeks 1–2', steps: '6,000', zone2: '30 min' },
  { period: 'Weeks 3–4', steps: '7,000–7,500', zone2: '35 min' },
  { period: 'Weeks 5–8', steps: '8,000–8,500', zone2: '40 min' },
  { period: 'Weeks 9–12', steps: '9,000–10,000', zone2: '45 min (build only if recovery allows)' },
];

