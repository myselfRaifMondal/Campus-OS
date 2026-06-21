# Campus OS — Production Web App

Campus OS is an AI-native, India-first student SaaS that turns a syllabus, an exam date and real availability into an adaptive daily academic operating system.

## What is built

- **Secure accounts:** Supabase email/password and Google sign-in, onboarding and private account area.
- **Syllabus Intelligence:** private PDF, DOCX, image, text, CSV and XLSX ingestion; Gemini structured extraction; editable persisted topic maps; raw upload auto-deletion after seven days.
- **Adaptive planning:** learning, practice, spaced revision, final recall, mock-test time, personal availability, and missed-task recovery.
- **Learning Lab:** AI simple explanations, saved active-recall flashcards, and saved MCQ quizzes.
- **Execution:** dashboard, daily task queue, topic completion, progress views and automatic recovery-task creation.
- **Monetisation:** seven-day no-card Pro trial, ₹99/month Razorpay subscription checkout and signature-verified webhooks.
- **Integrations:** Google OAuth foundation with Calendar/Drive scopes, web push, email, WhatsApp and MSG91 SMS provider adapters, export endpoint and PWA manifest.
- **Privacy and operations:** Supabase RLS migration, owner-only metadata console, account export, real account deletion, audit logging, seven-day storage cleanup, trial/entitlement jobs.

## ₹99/month entitlement policy

| Entitlement | Free | Pro / trial |
|---|---:|---:|
| Active exams | 1 | 5 |
| Syllabus imports per month | 1 | 3 |
| AI Study Credits per month | 12 | **120** |
| WhatsApp reminders per month | 0 | 20 |
| SMS reminders per month | 0 | 5 |
| Email and browser reminders | Yes | Yes |
| Google Calendar | Yes | Yes |

**AI Study Credit costs:** syllabus extraction `12`, plan generation `3`, explanation `1`, flashcard deck `2`, quiz set `3`.

This gives a Pro student, for example, three full syllabus extractions (36 credits), twelve plan rebuilds (36 credits), and sixteen explanations (16 credits), leaving 32 credits for additional quizzes or flashcards. It is high-value without pretending that paid AI and paid message delivery are unlimited at ₹99/month.

## Project structure

```text
app/                    Next.js routes, server pages and APIs
components/             Student-facing UI
lib/                    Supabase, Gemini, planner, billing, integrations and security
supabase/migrations/    Production database schema, RLS and triggers
tests/                  Planner test coverage
docs/                   Launch checklist
```

## Local setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

Before the first run, execute `supabase/migrations/0001_campus_os.sql` in the **Supabase SQL Editor**. Then configure Email and Google providers in Supabase Auth.

The landing, pricing and authentication pages can render without credentials, but signing in and all private app routes require `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Find both in your Supabase project's API settings, add them to `.env.local`, and restart `npm run dev` after changing environment variables.

## Validation commands

```bash
npm run typecheck
npm run test:planner
npm run build
```

## Required production configuration

1. Create a Supabase project and run the included migration.
2. Create a paid Google AI / Gemini project and set `GOOGLE_AI_API_KEY`.
3. Create a Razorpay recurring ₹99 subscription plan, set `RAZORPAY_PRO_PLAN_ID`, then register `/api/webhooks/razorpay` with its signing secret.
4. Create a Google OAuth client with the callback URL in `GOOGLE_OAUTH_REDIRECT_URI`.
5. Configure Vercel environment variables for preview, staging and production.
6. Configure optional delivery providers: Resend, Meta WhatsApp Cloud API, MSG91 and VAPID keys.
7. Set `INTERNAL_ADMIN_EMAILS` to only the owner/developer email.
8. Add legal pages and final content: Privacy Policy, Terms, Refund/Cancellation policy, AI disclosure and support contact.

No credentials, API keys or personal data are included in this repository.

## Deliberate production boundaries

- Google Calendar OAuth and encrypted token storage are wired. Before charging customers, complete a staging OAuth verification and test Calendar event creation against a real Google account.
- WhatsApp and SMS require approved templates, consent/opt-in flows and real provider credentials. The provider adapters are included; messages are not hard-coded or sent from the browser.
- Razorpay access changes only after webhook verification. Do not grant Pro access based on a checkout redirect.
- The owner panel is metadata-only by design and never exposes raw student upload content.
