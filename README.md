# JLPT N2 Roadmap

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `MONGODB_URI` in `.env.local` to your MongoDB connection string. Keep this value private and never commit `.env.local`.
3. Generate a session secret with `openssl rand -base64 32` and set it as `SESSION_SECRET` in `.env.local`.
4. Optionally set `MONGODB_DB` to choose a database name (defaults to `jlpt_n2`).
5. Install packages with `npm install`, then start the app with `npm run dev`.
6. Create an account at [http://localhost:3000/login](http://localhost:3000/login), then open the daily checklist, [calendar](http://localhost:3000/calendar), or [study tools](http://localhost:3000/study).

## Study tools

- Email/password accounts (passwords are hashed; sessions are encrypted and stored in secure HTTP-only cookies).
- Account-specific daily checklists, calendar history, study streaks, and weekly summaries.
- Vocabulary and kanji lists with learning, review, and mastered states.
- Mock exam scores for language knowledge, reading, and listening.
- A mistake journal with review status.
- Editable daily goals and task durations.
- Optional browser reminders, delivered while the study tools page is open.

Study records are stored per account in MongoDB. Browser reminders require notification permission on the device. Configure a strong `SESSION_SECRET` before creating accounts.
