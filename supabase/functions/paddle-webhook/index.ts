import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, paddle-signature",
};

// SECURITY: verify Paddle's HMAC-SHA256 signature so attackers can't forge
// subscription.activated events and grant themselves a paid plan for free.
// Docs: https://developer.paddle.com/webhooks/signature-verification
async function verifyPaddleSignature(rawBody: string, signatureHeader: string | null, secret: string) {
  if (!signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(";").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;
  // Reject events older than 5 minutes (replay protection)
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}:${rawBody}`));
  const expected = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  // constant-time compare
  if (expected.length !== h1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ h1.charCodeAt(i);
  return diff === 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const rawBody = await req.text();

    const webhookSecret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
    if (!webhookSecret) {
      console.error("PADDLE_WEBHOOK_SECRET not configured — refusing to process webhook");
      return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const sigHeader = req.headers.get("paddle-signature");
    const valid = await verifyPaddleSignature(rawBody, sigHeader, webhookSecret);
    if (!valid) {
      console.warn("Invalid Paddle signature — rejecting webhook");
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(rawBody);
    const eventType = body?.event_type;

    console.log("Paddle webhook received:", eventType);

    if (!eventType) {
      return new Response(JSON.stringify({ error: "No event_type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const customData = body?.data?.custom_data;
    const userId = customData?.user_id;
    const customPlan = customData?.plan as string | undefined;

    // Map Paddle price IDs to plan tiers (fallback if custom_data.plan is missing)
    const PRICE_TO_PLAN: Record<string, "student" | "premium" | "pro"> = {
      "pri_01ks68qffjzy00pgzvd73y79x4": "student",
      "pri_01kp3bv5h50ycp181q3te4bz7m": "premium",
      "pri_01ks68twaz563e65wjc1rakner": "pro",
    };
    const items = body?.data?.items ?? [];
    const firstPriceId = items?.[0]?.price?.id ?? items?.[0]?.price_id;
    const resolvedPlan = customPlan ?? PRICE_TO_PLAN[firstPriceId] ?? "premium";

    if (!userId) {
      console.log("No user_id in custom_data, skipping");
      return new Response(JSON.stringify({ ok: true, skipped: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const subscriptionId = body?.data?.id;
    const customerId = body?.data?.customer_id;

    if (
      eventType === "subscription.activated" ||
      eventType === "subscription.updated" ||
      eventType === "subscription.resumed"
    ) {
      const status = body?.data?.status;
      const plan = status === "active" || status === "trialing" ? resolvedPlan : "free";

      console.log(`Updating user ${userId} to plan: ${plan}`);

      const { error } = await supabaseAdmin
        .from("profiles")
        .update({
          plan,
          paddle_subscription_id: subscriptionId,
          paddle_customer_id: customerId,
        })
        .eq("user_id", userId);

      if (error) {
        console.error("Error updating profile:", error);
        return new Response(JSON.stringify({ error: "Failed to update profile" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (
      eventType === "subscription.canceled" ||
      eventType === "subscription.paused"
    ) {
      console.log(`Downgrading user ${userId} to free`);

      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ plan: "free" })
        .eq("user_id", userId);

      if (error) {
        console.error("Error downgrading profile:", error);
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
