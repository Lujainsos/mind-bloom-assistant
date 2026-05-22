import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendLovableEmail } from "npm:@lovable.dev/email-js@0.0.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const STUDENT_DOMAIN_RE = /\.(edu|ac)\.[a-z]{2,3}$|\.edu$/i;
const CODE_TTL_MINUTES = 15;
const RESEND_COOLDOWN_SECONDS = 60;

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const createCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");

const hashCode = async (userId: string, email: string, code: string) => {
  const data = new TextEncoder().encode(`${userId}:${email}:${code}:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
};

const codeEmailHtml = (code: string) => `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#ffffff;padding:28px;color:#2b2440;">
    <div style="max-width:480px;margin:0 auto;border:1px solid #eee7ff;border-radius:16px;padding:28px;">
      <h1 style="font-size:22px;margin:0 0 10px;">Your MindEase student verification code</h1>
      <p style="font-size:14px;line-height:1.5;color:#6b6480;margin:0 0 22px;">Enter this code in MindEase to verify your student email. It expires in ${CODE_TTL_MINUTES} minutes.</p>
      <div style="font-size:38px;font-weight:800;letter-spacing:10px;text-align:center;background:#f3edff;color:#5b3fb5;padding:20px;border-radius:12px;">${code}</div>
      <p style="font-size:12px;color:#9c95b3;margin:22px 0 0;text-align:center;">If you didn't request this, you can safely ignore this email.</p>
    </div>
  </div>`;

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
