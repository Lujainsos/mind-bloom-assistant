import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const STUDENT_DOMAIN_RE = /\.(edu|ac)\.[a-z]{2,3}$|\.edu$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Admin client (service role) — used to update the profile.
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    // Client bound to the caller's JWT — used to identify which user is verifying.
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    // Isolated client used to send/verify OTPs for the student email
    // WITHOUT touching the caller's auth session.
    const otpClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { data: userData } = await userClient.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { action, email: rawEmail, code } = await req.json();
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : rawEmail;

    if (action === "send") {
      if (!email || typeof email !== "string" || !STUDENT_DOMAIN_RE.test(email)) {
        return new Response(JSON.stringify({ error: "Please use a valid student email (.edu, .ac.uk, .edu.tr, etc.)" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Use Supabase Auth's built-in OTP email (no custom domain required).
      // shouldCreateUser:true ensures it works for emails that aren't existing users.
      const { error: otpErr } = await otpClient.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (otpErr) {
        console.error("[student-verify] signInWithOtp error", otpErr);
        const msg = /rate|seconds/i.test(otpErr.message)
          ? "Please wait a moment before requesting another code."
          : "Could not send verification email. Please try again.";
        return new Response(JSON.stringify({ error: msg }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      console.log(`[student-verify] OTP sent to ${email} for user ${userId}`);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "confirm") {
      if (!email || !code) {
        return new Response(JSON.stringify({ error: "Email and code required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Verify the OTP against Supabase Auth on the isolated client (does not affect caller's session).
      const { data: verifyData, error: verifyErr } = await otpClient.auth.verifyOtp({
        email,
        token: String(code).trim(),
        type: "email",
      });
      if (verifyErr || !verifyData?.user) {
        console.error("[student-verify] verifyOtp failed", verifyErr);
        const msg = /expired/i.test(verifyErr?.message || "")
          ? "Code expired. Please request a new one."
          : "Incorrect or expired code. Please check the 6 digits.";
        return new Response(JSON.stringify({ error: msg }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Mark the caller's profile as verified.
      const { error: updErr } = await admin.from("profiles")
        .update({ student_verified_email: email })
        .eq("user_id", userId);
      if (updErr) console.error("[student-verify] profile update failed", updErr);

      // Clean up the throwaway auth user created by the OTP flow so it doesn't
      // collide with future verifications for the same student email.
      try {
        await admin.auth.admin.deleteUser(verifyData.user.id);
      } catch (e) {
        console.warn("[student-verify] cleanup deleteUser failed (non-fatal)", e);
      }

      // Sign out the isolated OTP client so its session is discarded.
      try { await otpClient.auth.signOut(); } catch (_) { /* noop */ }

      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("verify-student-email error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
