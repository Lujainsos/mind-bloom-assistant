import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PADDLE_API_KEY = Deno.env.get("PADDLE_API_KEY");
const PADDLE_API_URL = "https://sandbox-api.paddle.com";

const PRICE_TO_PLAN: Record<string, "student" | "premium" | "pro"> = {
  "pri_01ks68qffjzy00pgzvd73y79x4": "student",
  "pri_01kp3bv5h50ycp181q3te4bz7m": "premium",
  "pri_01ks68twaz563e65wjc1rakner": "pro",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!PADDLE_API_KEY) {
      return new Response(JSON.stringify({ error: "PADDLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // SECURITY: derive user identity from the JWT, NEVER from the request body.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { price_id } = await req.json();
    if (!price_id || typeof price_id !== "string") {
      return new Response(JSON.stringify({ error: "price_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // SECURITY: only allow known price IDs (prevents using arbitrary cheaper prices).
    const plan = PRICE_TO_PLAN[price_id];
    if (!plan) {
      return new Response(JSON.stringify({ error: "Unknown price_id" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // SECURITY: student plan requires verified student email server-side.
    if (plan === "student") {
      const { data: prof } = await admin.from("profiles")
        .select("student_verified_email").eq("user_id", user.id).maybeSingle();
      if (!prof?.student_verified_email) {
        return new Response(JSON.stringify({ error: "Student verification required" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const user_id = user.id;
    const email = user.email;

    // Create a Paddle transaction to get a checkout URL
    const response = await fetch(`${PADDLE_API_URL}/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${PADDLE_API_KEY}`,
      },
      body: JSON.stringify({
        items: [{ price_id, quantity: 1 }],
        custom_data: { user_id, plan },
        ...(email ? { customer: { email } } : {}),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Paddle API error:", JSON.stringify(data));
      return new Response(JSON.stringify({ error: "Failed to create checkout", details: data }), {
        status: response.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const checkoutUrl = data?.data?.checkout?.url;

    return new Response(JSON.stringify({ checkout_url: checkoutUrl, transaction_id: data?.data?.id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
