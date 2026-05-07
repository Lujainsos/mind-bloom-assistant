## Overview

Adding 8 features to MindEase. Given the scope, I'll group them into logical batches and build them with minimal complexity using existing stack (React + Lovable Cloud + shadcn).

## Features & Approach

### 1. Daily Journaling + Journal Page
- New `journal_entries` table (user_id, prompt, content, created_at, updated_at)
- New `/journal` page: list entries, view/edit/delete, "Today's prompt" card
- Curated prompt list rotated daily (no AI call needed → simple)
- Link from Home dashboard

### 2. Sleep & Energy Tracker
- Extend `mood_entries` with `sleep_hours` (numeric) and `energy_level` (1-10)
- Add sliders to existing mood entry UI on Home
- Display in EmotionalTimeline

### 3. Emotion Word Cloud
- Component on Home/Profile that scans user's journal + mood notes
- Simple frequency-based cloud using a tiny in-house renderer (no heavy lib): scaled font sizes
- Filters out stopwords

### 4. Exportable Monthly PDF Report
- Use `jspdf` + `jspdf-autotable` (lightweight, client-side)
- Button on Profile/Home: "Download Monthly Report"
- Includes: mood chart (rendered as canvas → image), sleep/energy stats, journal count, top emotion words, summary insights

### 5. Dark/Light Theme Toggle
- ThemeProvider using `localStorage` + `class="dark"` on `<html>`
- Toggle in Navbar
- Existing CSS already uses semantic tokens — just verify dark variants in `index.css`

### 6. Onboarding Tour
- Lightweight homemade tour (no `react-joyride`): a sequence of tooltip overlays on Home dashboard's key elements
- Triggered on first login (stored in `localStorage` flag), with "Skip" / "Next"

### 7. Multi-language UI (EN / TR)
- Install `react-i18next` + `i18next`
- Two locale files: `en.json`, `tr.json`
- Language switcher in Navbar
- Translate Navbar, Home, Pricing, Login key strings (not full app — feasible scope)

### 8. Therapist Resources Page
- New `/resources` page
- Country selector: Turkey, KKTC (North Cyprus), Sudan
- Static curated lists per country: emergency hotlines, public mental health clinics, online directories, recommended reading
- Link from Crisis page and Navbar

## Database Migration

```sql
-- Journal entries
CREATE TABLE public.journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  prompt text,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
-- RLS: users CRUD their own
-- Trigger for updated_at

-- Sleep & energy on mood_entries
ALTER TABLE public.mood_entries
  ADD COLUMN sleep_hours numeric,
  ADD COLUMN energy_level integer;
```

## Files to Create
- `supabase/migrations/<ts>_journal_and_wellness.sql`
- `src/pages/Journal.tsx`
- `src/pages/Resources.tsx`
- `src/components/ThemeToggle.tsx`
- `src/components/LanguageSwitcher.tsx`
- `src/components/OnboardingTour.tsx`
- `src/components/WordCloud.tsx`
- `src/components/MonthlyReportButton.tsx`
- `src/hooks/useTheme.ts`
- `src/hooks/useJournal.ts`
- `src/lib/journalPrompts.ts`
- `src/lib/i18n.ts`
- `src/locales/en.json`, `src/locales/tr.json`
- `src/lib/resources.ts` (country resource data)

## Files to Edit
- `src/App.tsx` — new routes, ThemeProvider, i18n init
- `src/components/Navbar.tsx` — theme toggle, language switcher, resources link
- `src/pages/Home.tsx` — journal card, sleep/energy sliders, word cloud, tour trigger, report button
- `src/components/EmotionalTimeline.tsx` — show sleep/energy
- `src/index.css` — verify dark mode tokens
- `package.json` — add `jspdf`, `react-i18next`, `i18next`

## Scope Note

This is a large set; I'll keep each feature simple/MVP-level and intentionally avoid heavy dependencies. Translations will cover main navigation + home; not every page string.
