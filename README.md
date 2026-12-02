# Private Workout Tracker

The React workout plan and log run behind a single-user password sign-in. The Express API stores workouts, reviews, and attachment metadata in MongoDB; files stay in a private S3-compatible bucket. Gemini and storage credentials are used only by the server.

## Local development

Requirements: Node.js 20 or newer, a reachable MongoDB database, and a private S3-compatible bucket.

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, a unique `AUTH_PASSWORD` (at least 12 characters), a random `SESSION_SECRET` of 32 bytes or more, `GEMINI_API_KEY`, and the bucket credentials. Keep `.env` out of source control.
2. In PowerShell, install and start the API:

   ```powershell
   cd server
   npm ci
   npm run dev
   ```

3. In a second terminal, start the existing React client:

   ```powershell
   cd client
   npm ci
   npm run dev
   ```

The API allows the local Vite origin `http://localhost:5173` by default. To generate a session secret locally, run `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` and place the output in `SESSION_SECRET`.

## Deployment (Render)

`render.yaml` builds the existing Vite client and serves it from the API service, so the default deployment uses one origin and strict, HTTP-only cookies. No cloud services or credentials are provisioned by this repository.

1. Provision an Atlas database and a private S3-compatible bucket yourself. Block public access to the bucket; grant the server identity only `GetObject`, `PutObject`, and `DeleteObject` for that bucket's objects. Configure Atlas network access for the chosen host.
2. Connect this repository to Render and deploy its Blueprint using `render.yaml`. The blueprint builds the client and starts the API; Render supplies `RENDER_EXTERNAL_URL`, which is used as the exact allowed browser origin. Set the prompted secret values: `MONGODB_URI`, a strong `AUTH_PASSWORD`, `GEMINI_API_KEY`, `S3_BUCKET`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`. Render generates `SESSION_SECRET`.
3. For an S3-compatible provider that is not AWS, set `S3_ENDPOINT` in the service environment as well. Keep the bucket private and use HTTPS.
4. Wait for `/api/health` to report `mongoConnected: true`, then open the service URL and sign in with `AUTH_PASSWORD`.

For a frontend hosted separately, set `CLIENT_ORIGIN` on the API to the exact frontend origin (comma-separated exact origins are supported), set the client build variable `VITE_API_URL` to the API base URL, and use `COOKIE_SAME_SITE=none` only when the two sites are cross-site. Production cookies always require HTTPS. The API also requires the expected origin and `X-Requested-With` header on state-changing requests.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB/Atlas connection string; startup fails if the database cannot connect. |
| `AUTH_PASSWORD` | Yes | The single user's password; minimum 12 characters. |
| `SESSION_SECRET` | Yes | Signs 7-day HttpOnly session cookies; minimum 32 bytes. |
| `GEMINI_API_KEY` | For AI reviews | Server-side Gemini credential; never sent by the client. |
| `S3_BUCKET`, `S3_REGION` | Yes | Private attachment object-storage bucket. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Usually | Server-side storage credentials; omit when the host supplies an IAM role. |
| `S3_ENDPOINT` | No | Endpoint for S3-compatible storage such as R2. |
| `CLIENT_ORIGIN` | Production unless Render | Exact allowed frontend origin(s); defaults to Vite localhost in development. |
| `COOKIE_SAME_SITE` | No | `strict` by default; set to `none` only for cross-site HTTPS frontends. |
| `PORT` | No | HTTP listener port; defaults to `5000`. |
| `VITE_API_URL` | No | Client build-time API base URL; leave unset for same-origin deployment. |

Attachments are limited to 20 MB each, stored with random object keys, served only through authenticated API routes as downloads, and listed from MongoDB metadata. MongoDB and object storage errors are returned rather than silently switching to volatile storage.
