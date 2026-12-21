# Deploy: R2 storage

This page lists what to set on Vercel before you deploy the R2 file upload flow.

## Environment variables on Vercel

Set these in the Vercel project settings under Environment Variables.

### Neon (database)

| Variable | Meaning |
|----------|---------|
| DATABASE_URL | Connection string for the Neon Postgres database |

### NextAuth (sign-in)

| Variable | Meaning |
|----------|---------|
| NEXTAUTH_SECRET | Secret key used to sign session cookies |
| NEXTAUTH_URL | Public URL of the deployed app, e.g. https://your-app.vercel.app |

### Cloudflare R2 (file storage)

| Variable | Meaning |
|----------|---------|
| R2_BUCKET | Name of the R2 bucket, e.g. ai-assistant |
| AWS_ACCESS_KEY_ID | R2 access key ID |
| AWS_SECRET_ACCESS_KEY | R2 secret access key |
| AWS_ENDPOINT_URL_S3 | R2 S3 endpoint URL, e.g. https://<account-id>.r2.cloudflarestorage.com |
| AWS_REGION | R2 region, use `auto` |

## Create the R2 bucket

1. Open the Cloudflare dashboard.
2. Go to R2 Object Storage.
3. Create a bucket named `ai-assistant` (or the value you set in `R2_BUCKET`).
4. Keep the bucket private. The app uses presigned URLs to read objects.
5. Create an API token or service account with Object Read and Write access.
6. Copy the access key ID, secret access key, and endpoint URL into Vercel.

## Set up the Neon tables

Run these SQL statements against your Neon database before the first deploy:

```sql
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE,
  image TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS user_materials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  bucket TEXT NOT NULL,
  file_name TEXT,
  content_type TEXT,
  size_bytes BIGINT DEFAULT 0,
  target_language TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name TEXT,
  language TEXT DEFAULT 'en'
);

CREATE TABLE IF NOT EXISTS user_progress (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  material_id TEXT NOT NULL,
  progress REAL DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## After deploy

1. Open the app URL.
2. Sign in or continue as guest.
3. Upload a PDF.
4. Check that the upload returns a `fileUrl` and that the URL opens the file.

## Local development

Copy `.env.example` to `.env.local` and fill in the same values. Run `npm run dev` to test locally.
