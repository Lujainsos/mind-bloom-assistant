import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const STUDENT_DOMAIN_RE = /\.(edu|ac)\.[a-z]{2,3}$|\.edu$/i;

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData } = await userClient.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { action, email, code } = await req.json();

    if (action === "send") {
      if (!email || typeof email !== "string" || !STUDENT_DOMAIN_RE.test(email)) {
        return new Response(JSON.stringify({ error: "Please use a valid student email (.edu, .ac.uk, .edu.tr, etc.)" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const generated = String(Math.floor(100000 + Math.random() * 900000));
      const codeHash = await sha256(generated);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      // Invalidate any prior pending codes for this user/email
      // SECURITY: 60s cooldown between code requests to prevent spamming / brute force prep.
      const { data: recent } = await supabase.from("student_verifications")
        .select("created_at").eq("user_id", userId)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (recent?.created_at && (Date.now() - new Date(recent.created_at).getTime()) < 60_000) {
        return new Response(JSON.stringify({ error: "Please wait a minute before requesting another code." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabase.from("student_verifications").update({ consumed_at: new Date().toISOString() })
        .eq("user_id", userId).eq("email", email).is("consumed_at", null);

      await supabase.from("student_verifications").insert({
        user_id: userId, email, code_hash: codeHash, expires_at: expiresAt,
      });

      // Send the verification code via Lovable Emails (transactional).
      const { error: sendError } = await supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "student-verification-code",
          recipientEmail: email,
          idempotencyKey: `student-verify-${userId}-${Date.now()}`,
          templateData: { code: generated },
        },
        headers: { Authorization: authHeader },
      });
      if (sendError) {
        console.error("[student-verify] failed to enqueue email", sendError);
        return new Response(JSON.stringify({ error: "Could not send code. Please try again." }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "confirm") {
      if (!email || !code) {
        return new Response(JSON.stringify({ error: "Email and code required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const codeHash = await sha256(code);
      const { data: row } = await supabase.from("student_verifications")
        .select("id, expires_at, consumed_at")
        .eq("user_id", userId)
        .eq("email", email)
        .eq("code_hash", codeHash)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!row) return new Response(JSON.stringify({ error: "Invalid code" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (row.consumed_at) return new Response(JSON.stringify({ error: "Code already used" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (new Date(row.expires_at).getTime() < Date.now()) {
        return new Response(JSON.stringify({ error: "Code expired" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      await supabase.from("student_verifications").update({ consumed_at: new Date().toISOString() }).eq("id", row.id);
      await supabase.from("profiles").update({ student_verified_email: email }).eq("user_id", userId);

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
