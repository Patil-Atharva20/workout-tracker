import { randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import multer from 'multer';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 5000);
const SESSION_COOKIE = 'workout_session';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const MAX_UPLOAD_FILE_SIZE = 8_000_000;
const MAX_UPLOAD_REQUEST_SIZE = MAX_UPLOAD_FILE_SIZE;
const MAX_CONCURRENT_UPLOADS = 2;
const WORKOUT_DAYS = [
  'Monday Upper A',
  'Tuesday Lower A',
  'Wednesday Recovery',
  'Thursday Upper B',
  'Friday Lower B',
  'Saturday Conditioning',
  'Other',
];
const REVIEW_STATUSES = ['Normal', 'Technique Issue', 'Pain — Review', 'Needs Follow-up'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const MONGODB_URI = requiredEnv('MONGODB_URI');
const AUTH_PASSWORD = requiredEnv('AUTH_PASSWORD');
const SESSION_SECRET = requiredEnv('SESSION_SECRET');
const S3_BUCKET = requiredEnv('S3_BUCKET');
const S3_REGION = requiredEnv('S3_REGION');
const configuredOrigins = process.env.CLIENT_ORIGIN || (isProduction ? process.env.RENDER_EXTERNAL_URL : '');
if (isProduction && !configuredOrigins) {
  throw new Error('Set CLIENT_ORIGIN to the exact public frontend origin in production.');
}
const CLIENT_ORIGINS = (configuredOrigins || 'http://localhost:5173')
  .split(',')
  .map((origin) => {
    const parsed = new URL(origin.trim());
    if (!['http:', 'https:'].includes(parsed.protocol) || (isProduction && parsed.protocol !== 'https:')) {
      throw new Error('CLIENT_ORIGIN entries must be HTTP origins, and HTTPS in production.');
    }
    return parsed.origin;
  });
const COOKIE_SAME_SITE = (process.env.COOKIE_SAME_SITE || 'strict').toLowerCase();

if (AUTH_PASSWORD.length < 12) {
  throw new Error('AUTH_PASSWORD must be at least 12 characters long.');
}
if (Buffer.byteLength(SESSION_SECRET, 'utf8') < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 bytes.');
}
if (!['strict', 'lax', 'none'].includes(COOKIE_SAME_SITE)) {
  throw new Error('COOKIE_SAME_SITE must be strict, lax, or none.');
}
if (COOKIE_SAME_SITE === 'none' && !isProduction) {
  throw new Error('COOKIE_SAME_SITE=none requires production HTTPS.');
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', isProduction ? 1 : false);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || CLIENT_ORIGINS.includes(origin)) return callback(null, origin || false);
      return callback(new Error('Origin is not allowed.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    maxAge: 600,
  }),
);
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  return next();
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again later.' },
});
const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many analysis requests. Try again later.' },
});
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many uploads. Try again later.' },
});
app.use('/api', apiLimiter);

app.use('/api', (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!CLIENT_ORIGINS.includes(req.get('origin')) || req.get('X-Requested-With') !== 'WorkoutTracker') {
    return res.status(403).json({ error: 'Request origin could not be verified.' });
  }
  return next();
});

const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const dateSchema = z.string().regex(DATE_PATTERN).refine((value) => {
  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
});
const workoutSetInputSchema = z
  .object({
    entry: z.string().trim().min(1).max(250),
    date: dateSchema,
    weekNumber: z.number().int().min(1).max(12).default(1),
    workoutDay: z.enum(WORKOUT_DAYS),
    exercise: z.string().trim().min(1).max(150),
    setNumber: z.number().int().min(1).max(100),
    weightKg: z.number().finite().min(0).max(1000),
    reps: z.number().int().min(0).max(1000),
    targetReps: z.string().max(50).default(''),
    rir: z.number().finite().min(0).max(10).default(2),
    reviewStatus: z.enum(REVIEW_STATUSES).default('Normal'),
    formMistakes: z.string().max(2000).default(''),
    painDiscomfort: z.string().max(2000).default(''),
    painLevel: z.number().int().min(0).max(10).default(0),
    notes: z.string().max(4000).default(''),
  })
  .strict();
const setPayloadSchema = z.union([
  workoutSetInputSchema,
  z.array(workoutSetInputSchema).min(1).max(100),
]);
const analysisSetSchema = workoutSetInputSchema
  .partial()
  .passthrough();
const analyzeBodySchema = z
  .object({
    workoutDay: z.enum(WORKOUT_DAYS).optional(),
    date: dateSchema.optional(),
    weekNumber: z.number().int().min(1).max(12).optional(),
    sets: z.array(analysisSetSchema).max(200).default([]),
    saveToDb: z.boolean().default(false),
  })
  .strict();

const workoutSetSchema = new mongoose.Schema(
  {
    entry: { type: String, required: true, maxlength: 250 },
    date: { type: String, required: true },
    weekNumber: { type: Number, min: 1, max: 12, default: 1 },
    workoutDay: { type: String, enum: WORKOUT_DAYS, required: true },
    exercise: { type: String, required: true, maxlength: 150 },
    setNumber: { type: Number, required: true, min: 1, max: 100 },
    weightKg: { type: Number, required: true, min: 0, max: 1000 },
    reps: { type: Number, required: true, min: 0, max: 1000 },
    targetReps: { type: String, maxlength: 50, default: '' },
    rir: { type: Number, min: 0, max: 10, default: 2 },
    reviewStatus: { type: String, enum: REVIEW_STATUSES, default: 'Normal' },
    formMistakes: { type: String, maxlength: 2000, default: '' },
    painDiscomfort: { type: String, maxlength: 2000, default: '' },
    painLevel: { type: Number, min: 0, max: 10, default: 0 },
    notes: { type: String, maxlength: 4000, default: '' },
  },
  { timestamps: true },
);

const weeklyReviewSchema = new mongoose.Schema(
  {
    weekNumber: { type: Number, required: true, min: 1, max: 12 },
    date: { type: String, required: true },
    workoutDay: { type: String, default: 'Weekly Summary' },
    aiFeedback: { type: String, required: true },
    setsCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const attachmentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, maxlength: 255 },
    storageKey: { type: String, required: true, unique: true },
    contentType: { type: String, required: true, maxlength: 150 },
    size: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

const WorkoutSet = mongoose.model('WorkoutSet', workoutSetSchema);
const WeeklyReview = mongoose.model('WeeklyReview', weeklyReviewSchema);
const Attachment = mongoose.model('Attachment', attachmentSchema);

const s3 = new S3Client({
  region: S3_REGION,
  ...(process.env.S3_ENDPOINT
    ? { endpoint: process.env.S3_ENDPOINT, forcePathStyle: true }
    : {}),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_FILE_SIZE,
    files: 1,
    fields: 0,
    parts: 1,
    headerPairs: 10,
  },
});

let activeUploads = 0;

function limitDeclaredUploadLength(req, res, next) {
  const contentLength = req.get('content-length');
  if (contentLength === undefined) return next();

  const bytes = Number(contentLength);
  if (!Number.isSafeInteger(bytes) || bytes < 0) {
    return res.status(400).json({ error: 'Invalid Content-Length header.' });
  }
  if (bytes > MAX_UPLOAD_REQUEST_SIZE) {
    return res.status(413).json({ error: 'Attachments must be 8 MB or smaller.' });
  }
  return next();
}

function limitConcurrentUploads(req, res, next) {
  if (activeUploads >= MAX_CONCURRENT_UPLOADS) {
    return res.status(429).json({ error: 'Uploads are busy. Try again shortly.' });
  }

  activeUploads += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeUploads -= 1;
  };
  res.once('finish', release);
  res.once('close', release);
  return next();
}

function parseBody(schema, req, res) {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const field = result.error.issues[0]?.path.join('.') || 'body';
    res.status(400).json({ error: `Invalid request: ${field}.` });
    return null;
  }
  return result.data;
}

function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database is temporarily unavailable.' });
  }
  return next();
}

function authenticate(req, res, next) {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return res.status(401).json({ error: 'Sign-in required.' });
  try {
    const payload = jwt.verify(token, SESSION_SECRET, {
      algorithms: ['HS256'],
      issuer: 'workout-tracker',
      audience: 'workout-tracker',
    });
    if (typeof payload === 'string' || payload.sub !== 'owner') {
      throw new Error('Invalid session subject.');
    }
    return next();
  } catch {
    res.clearCookie(SESSION_COOKIE, cookieOptions());
    return res.status(401).json({ error: 'Session expired. Sign in again.' });
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: COOKIE_SAME_SITE,
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

app.get(
  '/api/health',
  (req, res) => {
    const mongoConnected = mongoose.connection.readyState === 1;
    res.status(mongoConnected ? 200 : 503).json({
      status: mongoConnected ? 'ok' : 'unavailable',
      mongoConnected,
    });
  },
);

app.post('/api/auth/login', loginLimiter, (req, res) => {
  const body = parseBody(z.object({ password: z.string().min(1).max(1024) }).strict(), req, res);
  if (!body) return;

  const supplied = createHash('sha256').update(body.password).digest();
  const expected = createHash('sha256').update(AUTH_PASSWORD).digest();
  if (!timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  const token = jwt.sign({ sub: 'owner' }, SESSION_SECRET, {
    algorithm: 'HS256',
    expiresIn: '7d',
    issuer: 'workout-tracker',
    audience: 'workout-tracker',
  });
  res.cookie(SESSION_COOKIE, token, cookieOptions());
  return res.json({ authenticated: true });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
  return res.status(204).end();
});

app.get('/api/auth/session', authenticate, (req, res) => {
  res.json({ authenticated: true });
});

app.use('/api/sets', authenticate, requireDatabase);

app.post(
  '/api/sets',
  asyncRoute(async (req, res) => {
    const payload = parseBody(setPayloadSchema, req, res);
    if (!payload) return;
    const saved = await WorkoutSet.insertMany(Array.isArray(payload) ? payload : [payload]);
    return res.status(201).json({ saved, storage: 'mongodb' });
  }),
);

app.get(
  '/api/sets',
  asyncRoute(async (req, res) => {
    const querySchema = z
      .object({
        workoutDay: z.enum([...WORKOUT_DAYS, 'All']).optional(),
        date: dateSchema.optional(),
        needsAttention: z.enum(['true', 'false']).optional(),
        weekNumber: z.coerce.number().int().min(1).max(12).optional(),
      })
      .strict();
    const parsedQuery = querySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      return res.status(400).json({ error: 'Invalid set filters.' });
    }

    const { workoutDay, date, needsAttention, weekNumber } = parsedQuery.data;
    const filter = {};
    if (workoutDay && workoutDay !== 'All') filter.workoutDay = workoutDay;
    if (date) filter.date = date;
    if (weekNumber) filter.weekNumber = weekNumber;
    if (needsAttention === 'true') {
      filter.reviewStatus = { $in: ['Technique Issue', 'Pain — Review', 'Needs Follow-up'] };
    }
    const sets = await WorkoutSet.find(filter).sort({ date: -1, createdAt: -1 }).limit(200);
    return res.json({ sets, storage: 'mongodb' });
  }),
);

app.post(
  '/api/analyze',
  authenticate,
  requireDatabase,
  analyzeLimiter,
  asyncRoute(async (req, res) => {
    const body = parseBody(analyzeBodySchema, req, res);
    if (!body) return;
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'Gemini analysis is not configured on the server.' });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: 300_000 } });
    const prompt = `You are a strength and conditioning coach reviewing a 22-year-old male's 12-week strength, fat-loss & conditioning plan (target: ~2200 kcal/day, 140-155g protein, double progression, RIR 1-3).
Review the following logged sets for Week ${body.weekNumber || 1} (${body.workoutDay || 'Session'} on ${body.date || 'today'}):

${JSON.stringify(body.sets, null, 2)}

Provide a concise, actionable coaching review covering:
1. Progressive overload & RIR assessment (should weight or reps increase next session?)
2. Any technique issues or pain flags (painLevel > 0 or reviewStatus != Normal)
3. Practical cue or recovery recommendation for the next session.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });
    const aiFeedback = response.text;
    if (!aiFeedback) throw new Error('Gemini returned an empty response.');

    let savedReview = null;
    if (body.saveToDb) {
      savedReview = await WeeklyReview.create({
        weekNumber: body.weekNumber || 1,
        date: body.date || new Date().toISOString().slice(0, 10),
        workoutDay: body.workoutDay || 'Weekly Summary',
        aiFeedback,
        setsCount: body.sets.length,
      });
    }

    return res.json({ aiFeedback, savedReview, storage: 'mongodb' });
  }),
);

app.get(
  '/api/reviews',
  authenticate,
  requireDatabase,
  async (req, res, next) => {
    try {
      const reviews = await WeeklyReview.find({}).sort({ createdAt: -1 }).limit(50);
      return res.json({ reviews, storage: 'mongodb' });
    } catch (err) {
      return next(err);
    }
  },
);

function safeFileName(name) {
  const baseName = path.basename(name.replace(/\\/g, '/'));
  const cleaned = baseName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 255);
  return cleaned || 'attachment';
}

function contentDisposition(fileName) {
  const fallback = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function attachmentJson(attachment) {
  return {
    _id: attachment._id,
    originalName: attachment.originalName,
    contentType: attachment.contentType,
    size: attachment.size,
    createdAt: attachment.createdAt,
  };
}

app.use('/api/attachments', authenticate, requireDatabase);

app.get(
  '/api/attachments',
  asyncRoute(async (req, res) => {
    const attachments = await Attachment.find()
      .sort({ createdAt: -1 })
      .select('originalName contentType size createdAt');
    return res.json({ attachments });
  }),
);

app.post(
  '/api/attachments',
  uploadLimiter,
  limitDeclaredUploadLength,
  limitConcurrentUploads,
  upload.single('file'),
  asyncRoute(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a file to upload.' });

    const storageKey = `attachments/${randomUUID()}`;
    let objectUploaded = false;
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: storageKey,
          Body: req.file.buffer,
          ContentLength: req.file.size,
          ContentType: 'application/octet-stream',
          ContentDisposition: contentDisposition(safeFileName(req.file.originalname)),
        }),
      );
      objectUploaded = true;
      const attachment = await Attachment.create({
        originalName: safeFileName(req.file.originalname),
        storageKey,
        contentType: req.file.mimetype.slice(0, 150) || 'application/octet-stream',
        size: req.file.size,
      });
      return res.status(201).json({ attachment: attachmentJson(attachment) });
    } catch (error) {
      if (objectUploaded) {
        try {
          await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: storageKey }));
        } catch (cleanupError) {
          console.error('Could not remove an object after failed attachment upload:', cleanupError);
        }
      }
      throw error;
    }
  }),
);

app.get(
  '/api/attachments/:id/download',
  asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attachment id.' });
    }
    const attachment = await Attachment.findById(req.params.id);
    if (!attachment) return res.status(404).json({ error: 'Attachment not found.' });

    const object = await s3.send(
      new GetObjectCommand({ Bucket: S3_BUCKET, Key: attachment.storageKey }),
    );
    if (!object.Body) throw new Error('Object storage returned an empty attachment.');
    const bytes = await object.Body.transformToByteArray();
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', bytes.byteLength);
    res.setHeader('Content-Disposition', contentDisposition(attachment.originalName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(Buffer.from(bytes));
  }),
);

app.delete(
  '/api/attachments/:id',
  asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attachment id.' });
    }
    const attachment = await Attachment.findById(req.params.id);
    if (!attachment) return res.status(404).json({ error: 'Attachment not found.' });

    await s3.send(
      new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: attachment.storageKey }),
    );
    await attachment.deleteOne();
    return res.status(204).end();
  }),
);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url));
if (existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { index: false, maxAge: isProduction ? '1h' : 0 }));
  app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    const status = ['LIMIT_FILE_SIZE', 'LIMIT_PART_COUNT', 'LIMIT_FIELD_COUNT'].includes(error.code)
      ? 413
      : 400;
    return res.status(status).json({
      error:
        status === 413
          ? 'Attachments must be 8 MB or smaller and contain only one file.'
          : 'Invalid upload.',
    });
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (error.message === 'Origin is not allowed.') {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  console.error('Request failed:', error);
  return res.status(500).json({ error: 'The request could not be completed.' });
});

async function startServer() {
  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    bufferCommands: false,
  });
  console.log('Connected to MongoDB');

  const server = app.listen(PORT, () => {
    console.log(`Workout Tracker API running on port ${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((error) => {
  console.error('Workout Tracker server could not start:', error.message);
  process.exitCode = 1;
});
