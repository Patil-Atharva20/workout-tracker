import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// MongoDB Connection
let isMongoConnected = false;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/workout_tracker';

mongoose
  .connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    isMongoConnected = true;
    console.log('Connected to MongoDB');
  })
  .catch((err) => {
    console.warn('MongoDB connection warning (running with in-memory fallback):', err.message);
  });

// Schemas
const workoutSetSchema = new mongoose.Schema(
  {
    entry: { type: String, required: true },
    date: { type: String, required: true },
    weekNumber: { type: Number, default: 1 },
    workoutDay: {
      type: String,
      enum: [
        'Monday Upper A',
        'Tuesday Lower A',
        'Wednesday Recovery',
        'Thursday Upper B',
        'Friday Lower B',
        'Saturday Conditioning',
        'Other',
      ],
      required: true,
    },
    exercise: { type: String, required: true },
    setNumber: { type: Number, required: true },
    weightKg: { type: Number, required: true },
    reps: { type: Number, required: true },
    targetReps: { type: String, default: '' },
    rir: { type: Number, default: 2 },
    reviewStatus: {
      type: String,
      enum: ['Normal', 'Technique Issue', 'Pain — Review', 'Needs Follow-up'],
      default: 'Normal',
    },
    formMistakes: { type: String, default: '' },
    painDiscomfort: { type: String, default: '' },
    painLevel: { type: Number, min: 0, max: 10, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const weeklyReviewSchema = new mongoose.Schema(
  {
    weekNumber: { type: Number, required: true },
    date: { type: String, required: true },
    workoutDay: { type: String, default: 'Weekly Summary' },
    aiFeedback: { type: String, required: true },
    setsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const WorkoutSet = mongoose.model('WorkoutSet', workoutSetSchema);
const WeeklyReview = mongoose.model('WeeklyReview', weeklyReviewSchema);

// In-memory fallback if MongoDB is not running locally
const memorySets = [];
const memoryReviews = [];

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    mongoConnected: isMongoConnected,
  });
});

// Save one or multiple sets
app.post('/api/sets', async (req, res) => {
  try {
    const payload = Array.isArray(req.body) ? req.body : [req.body];
    if (isMongoConnected) {
      const saved = await WorkoutSet.insertMany(payload);
      return res.status(201).json({ saved, storage: 'mongodb' });
    } else {
      const saved = payload.map((item) => ({
        ...item,
        _id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      }));
      memorySets.unshift(...saved);
      return res.status(201).json({ saved, storage: 'memory' });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get sets with optional filters
app.get('/api/sets', async (req, res) => {
  try {
    const { workoutDay, date, needsAttention, weekNumber } = req.query;
    if (isMongoConnected) {
      const filter = {};
      if (workoutDay && workoutDay !== 'All') filter.workoutDay = workoutDay;
      if (date) filter.date = date;
      if (weekNumber) filter.weekNumber = Number(weekNumber);
      if (needsAttention === 'true') {
        filter.reviewStatus = { $in: ['Technique Issue', 'Pain — Review', 'Needs Follow-up'] };
      }
      const sets = await WorkoutSet.find(filter).sort({ date: -1, createdAt: -1 }).limit(200);
      return res.json({ sets, storage: 'mongodb' });
    } else {
      let sets = [...memorySets];
      if (workoutDay && workoutDay !== 'All') sets = sets.filter((s) => s.workoutDay === workoutDay);
      if (date) sets = sets.filter((s) => s.date === date);
      if (weekNumber) sets = sets.filter((s) => s.weekNumber === Number(weekNumber));
      if (needsAttention === 'true') {
        sets = sets.filter((s) =>
          ['Technique Issue', 'Pain — Review', 'Needs Follow-up'].includes(s.reviewStatus)
        );
      }
      return res.json({ sets, storage: 'memory' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Analyze workout sets with Gemini API & optionally save weekly review
app.post('/api/analyze', async (req, res) => {
  try {
    const { apiKey, workoutDay, date, weekNumber, sets, saveToDb } = req.body;
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) {
      return res.status(400).json({ error: 'Gemini API key is required.' });
    }

    const ai = new GoogleGenAI({ apiKey: key });
    const prompt = `You are a strength and conditioning coach reviewing a 22-year-old male's 12-week strength, fat-loss & conditioning plan (target: ~2200 kcal/day, 140-155g protein, double progression, RIR 1-3).
Review the following logged sets for Week ${weekNumber || 1} (${workoutDay || 'Session'} on ${date || 'today'}):

${JSON.stringify(sets, null, 2)}

Provide a concise, actionable coaching review covering:
1. Progressive overload & RIR assessment (should weight or reps increase next session?)
2. Any technique issues or pain flags (painLevel > 0 or reviewStatus != Normal)
3. Practical cue or recovery recommendation for the next session.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const aiFeedback = response.text || 'No feedback generated.';

    let savedReview = null;
    if (saveToDb) {
      const reviewDoc = {
        weekNumber: Number(weekNumber) || 1,
        date: date || new Date().toISOString().slice(0, 10),
        workoutDay: workoutDay || 'Weekly Summary',
        aiFeedback,
        setsCount: Array.isArray(sets) ? sets.length : 0,
      };
      if (isMongoConnected) {
        savedReview = await WeeklyReview.create(reviewDoc);
      } else {
        savedReview = { ...reviewDoc, _id: `${Date.now()}` };
        memoryReviews.unshift(savedReview);
      }
    }

    res.json({ aiFeedback, savedReview, storage: isMongoConnected ? 'mongodb' : 'memory' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to analyze with Gemini.' });
  }
});

app.listen(PORT, () => {
  console.log(`Workout Tracker API running on http://localhost:${PORT}`);
});

