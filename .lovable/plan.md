# MindEase: Cost Control + Plan Restructure Plan

This is a large change touching auth, billing, AI behavior, and UI. Below is the scoped plan grouped into phases so we can review/adjust before building.

---

## Phase 1 — Signup: "Account already exists" message

**File:** `src/pages/Login.tsx`

Currently when a user signs up with an existing email, Supabase returns a generic error. We will detect this case (Supabase returns `User already registered` or an empty `identities` array on signup) and show a clear toast: *"This email is already registered. Please sign in instead."* — and auto-switch the form to the sign-in tab.

---

## Phase 2 — Plan structure (Free / Student / Premium / Pro)

### Database (migration)
- Extend `profiles.plan` allowed values: `free | student | premium | pro` (text column, no enum change needed; add CHECK constraint).
- Add `profiles.student_verified_email text` (nullable) — the verified `.edu`-style email.
- New table `monthly_usage`:
  - `user_id uuid` (PK with `period_start`)
  - `period_start date` (first day of billing month)
  - `messages_used int default 0`
  - `updated_at timestamptz`
  - RLS: user can select/insert/update own row; admins can view all.
- New RPC `increment_message_usage()` — `SECURITY DEFINER`, returns `{messages_used, limit, plan}`. Computes current period, upserts, increments, returns new total. Caps at limit + 1 to allow detecting overflow.
- Plan limits live in the RPC (single source of truth):
  - free: 0 messages (free uses 25-min total, message count not enforced)
  - student: 200 / month
  - premium: 500 / month
  - pro: 1000 / month

### Frontend
- `useProfile` already returns `plan`. Add a new hook `useMonthlyUsage()` that reads current period row and exposes `{used, limit, remaining, isLimitReached, refetch}`.
- New helper `src/lib/plans.ts` with plan metadata (label, price tier, limit, features) — used by Pricing page and upgrade prompts.

---

## Phase 3 — Smart AI modes + context optimization (edge function)

**File:** `supabase/functions/gemini-chat/index.ts`

1. **Mode detection (server-side):**
   - Light Mode if last user message: ≤ 15 chars OR matches `/^(ok|okay|hmm+|idk|yeah|yep|nope|no|yes|sure|fine|k|lol)\.?$/i` OR is a single emoji.
   - Deep Mode if message is long (>200 chars) OR contains emotional keywords (`feel|anxious|depressed|sad|overwhelmed|panic|alone|hopeless|worthless|suicid|hurt myself|crying`).
   - Default: Standard.
2. **Prompt injection per mode:**
   - Light: *"Reply in 1–2 short sentences, warm but brief. End with a single gentle follow-up question if helpful. No headers, no lists."*
   - Standard: existing prompt, slightly tightened ("avoid repeating the user's words; skip long validations").
   - Deep: existing therapeutic depth + reflection card eligibility.
3. **Token caps via `max_tokens`:** Light=120, Standard=400, Deep=800.
4. **Context trimming:** Send only the last 8 messages + `session_summaries` topic/insight from the most recent summary as a single system note (instead of full history). Premium/Pro keep last 12 + 2 summaries.
5. **Low-value handling:** baked into Light mode prompt.
6. **Usage enforcement:**
   - Before calling Gemini, fetch profile + monthly usage.
   - If paid plan and `messages_used >= limit`, return 402-style JSON: `{ code: "monthly_limit_reached", plan, limit }`.
   - On successful reply, call `increment_message_usage()` RPC.
   - Free plan continues to use the existing 25-min usage tracker (unchanged) — message count not enforced for free.

---

## Phase 4 — Chat UI: limit enforcement + upgrade prompts

**File:** `src/pages/Chat.tsx`

- Handle new `monthly_limit_reached` response → show a friendly card: *"You've reached your monthly usage limit."* with an Upgrade button. Disable input.
- When `remaining / limit < 0.15` (last ~15%), show a small subtle banner above the composer: *"Running low this month — upgrade for more conversations."*
- Sidebar usage widget: for paid plans, replace the time widget with a "Messages this month: X / Y" progress bar. Free plan keeps the time widget.

---

## Phase 5 — Pricing page restructure

**File:** `src/pages/Pricing.tsx`

Redesign as 4 cards (Free, 🎓 Student, Premium, Pro) with value-based copy — never mention tokens or raw message counts:

- **Free** — "Try MindEase" — basic chat, 25 min total.
- **🎓 Student** — "Built for students" — affordable, memory + basic insights. Highlighted with a soft accent badge. Requires a verified student email (see Phase 6).
- **Premium** — "Understand yourself over time" — emotional timeline, session summaries, deeper insights.
- **Pro** — "Your personal mental space" — advanced analysis, stronger personalization, extended conversations.

Each card has a CTA. Student card shows "Verify student email" if the user is logged in and not verified yet.

We will **not** wire actual Paddle price IDs for Student/Pro in this pass — those need real product IDs from the user. The CTAs will open a "Coming soon — verify your email to be first in line" dialog for Student, and an existing Paddle checkout call for Premium (unchanged). Pro will reuse Premium checkout for now with a TODO comment until the user provides the Paddle Pro price ID.

> **Question for the user (will ask via questions tool before building):** do you want me to (a) wire Premium only and stub Student/Pro, or (b) wait until you provide Paddle price IDs for Student & Pro before building checkout for them?

---

## Phase 6 — Student email verification

New edge function `verify-student-email`:
- Accepts `{ email }`.
- Validates domain against an allowlist regex: `\.edu$|\.edu\.[a-z]{2,3}$|\.ac\.[a-z]{2,3}$` (covers US `.edu`, UK `.ac.uk`, TR `.edu.tr`, etc.).
- Sends a 6-digit code to that email via Resend (requires `RESEND_API_KEY` — will request via secrets tool if user wants this; otherwise stub with console-log code in dev and document).
- Stores hashed code in a new `student_verifications` table with 15-min expiry.
- Second endpoint `confirm-student-email` validates code, marks `profiles.student_verified_email`, and (if user is on Student plan checkout) unlocks the Student price.

Pricing page calls these via a small dialog component `StudentVerifyDialog.tsx`.

---

## Phase 7 — Memory cleanup

Update `mem://features/subscription-tiers` and `mem://features/pricing` to reflect new 4-tier structure, monthly message limits, Light/Deep modes, and student verification rule.

---

## Technical details

- All limits live in two places only: the SQL RPC (`increment_message_usage`) and `src/lib/plans.ts`. Keep them in sync via a comment.
- Mode detection is server-side only — clients never set the mode (prevents abuse).
- Context trimming: edge function fetches last N messages from `messages` table itself rather than trusting the client array, to bound payload size.
- Monthly reset: `period_start` is computed as `date_trunc('month', now())::date`. No cron needed — new period row is created lazily on first message of the month.
- The existing Free 25-min limiter stays as-is; the new monthly counter only gates paid plans.

---

## What I will NOT do in this pass (call out explicitly)
- Real Paddle product creation for Student/Pro (needs price IDs from you).
- Email sending infrastructure if `RESEND_API_KEY` is not approved (will stub with logged code).
- Migrating existing `premium` users — they keep working, just gain the monthly meter.

---

Reply **approve** to build all phases, or tell me which phases to skip / reorder. I'll also ask one clarifying question about Paddle price IDs before touching Phase 5/6.