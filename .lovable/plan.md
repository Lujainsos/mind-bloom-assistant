## Goal
After student email verification, immediately proceed to Paddle checkout. Persist verification so users never re-verify. Validate student email domain before sending the code (client + server) and show a clear error if invalid.

## Changes

### 1. `src/components/StudentVerifyDialog.tsx`
- Add a shared `STUDENT_DOMAIN_RE` (matches `.edu`, `.ac.<cc>`, `.edu.<cc>`) and validate the email before calling the edge function. If invalid, show a toast: *"Please use a valid student email (.edu, .ac.uk, .edu.tr, etc.)"* and don't send.
- Disable "Send code" button when the email doesn't match the pattern.

### 2. `src/pages/Pricing.tsx`
- Refetch profile after verification (use `refetch` from `useProfile`) so `student_verified_email` is fresh.
- After `onVerified`, automatically call `handleCheckout("student")` so the Paddle checkout opens immediately — no extra click.
- Since `student_verified_email` is persisted in the DB, an already-verified user clicking "Choose Student" skips the dialog and goes straight to checkout (already the case once profile refetches).

### 3. `src/hooks/useProfile.ts`
- Already exposes `refetch` — no change needed beyond ensuring Pricing calls it on verification.

### 4. Server validation
- `supabase/functions/verify-student-email/index.ts` already validates the domain on the `send` action with the same regex and returns a 400 error — no change needed. Client-side check is added as a faster UX guard.

## Behavior after changes
1. User clicks "Verify student email" → dialog opens.
2. Enters non-student email → inline error, code not sent.
3. Enters valid student email → code sent → enters code → verified.
4. Dialog closes, profile refetches, Paddle checkout opens automatically for the Student plan.
5. If they close checkout without paying, the button now reads "Choose Student" (verification persisted) and clicking it goes straight to checkout — no re-verification required.
