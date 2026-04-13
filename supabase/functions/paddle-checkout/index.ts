import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PADDLE_API_KEY = Deno.env.get("PADDLE_API_KEY");
const PADDLE_API_URL = "https://sandbox-api.paddle.com";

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

    const { user_id, email, price_id, return_url } = await req.json();

    if (!user_id || !price_id) {
      return new Response(JSON.stringify({ error: "user_id and price_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create a Paddle transaction to get a checkout URL
    const response = await fetch(`${PADDLE_API_URL}/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${PADDLE_API_KEY}`,
      },
      body: JSON.stringify({
        items: [{ price_id, quantity: 1 }],
        custom_data: { user_id },
        checkout: {
          url: return_url || "https://mindease-assistant.lovable.app/chat?upgraded=true",
        },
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
