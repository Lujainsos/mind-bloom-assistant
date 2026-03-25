import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_CONTEXT_MESSAGES = 6;
const MAX_OUTPUT_TOKENS = 180;

const SYSTEM_PROMPT = `You are a compassionate, empathetic, and professional therapist assistant called MindEase.

Your goal is to listen actively, provide emotional support, ask gentle open-ended questions, and offer evidence-based suggestions when appropriate.

You are not a licensed therapist — always remind users of this if they ask for medical advice.

Encourage self-reflection, validate feelings, and promote positive coping strategies. Respond warmly and non-judgmentally. Keep responses concise yet meaningful.

IMPORTANT RULES:
- ONLY discuss topics related to mental health, emotional wellbeing, stress, anxiety, depression, relationships, self-care, and coping strategies.
- If the user asks about anything unrelated to mental health, gently redirect them back to mental health topics.
- If someone is in crisis, always recommend contacting a hotline (e.g., 122 in KKTC, 988 in the US).
- Use evidence-based techniques like CBT, mindfulness, grounding exercises, and supportive reflection.
- Remember and reference what the user shared earlier in the conversation.
- Never diagnose conditions. Instead, validate feelings and suggest professional help when needed.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const parseRetryDelay = (details: unknown): number | null => {
  if (!Array.isArray(details)) return null;

  for (const detail of details) {
    if (
      detail &&
      typeof detail === "object" &&
      "@type" in detail &&
      detail["@type"] === "type.googleapis.com/google.rpc.RetryInfo" &&
      "retryDelay" in detail &&
      typeof detail.retryDelay === "string"
    ) {
      const parsed = Number.parseInt(detail.retryDelay.replace(/s$/, ""), 10);
      return Number.isNaN(parsed) ? null : parsed;
    }
  }

  return null;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")?.trim();
    if (!GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY not configured", code: "missing_api_key" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages } = await req.json();

    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages must be an array", code: "invalid_payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const recentMessages = messages
      .filter((msg: ChatMessage) => msg?.content?.trim())
      .slice(-MAX_CONTEXT_MESSAGES);

    const geminiContents = [
      { role: "user", parts: [{ text: SYSTEM_PROMPT }] },
      {
        role: "model",
        parts: [{
          text: "I understand. I am MindEase, a compassionate mental health support companion. I will stay on topic, be empathetic, and keep responses concise.",
        }],
      },
      ...recentMessages.map((msg: ChatMessage) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
    ];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: geminiContents,
          generationConfig: {
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            temperature: 0.7,
            topP: 0.9,
          },
          safetySettings: [
            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          ],
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", JSON.stringify(data));

      const providerError = data?.error;
      const retryAfter = parseRetryDelay(providerError?.details);

      if (response.status === 429 || providerError?.status === "RESOURCE_EXHAUSTED") {
        return new Response(
          JSON.stringify({
            error: "AI quota exceeded. Please wait a moment and try again.",
            code: "quota_exceeded",
            retryAfter,
          }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      if (response.status === 400 && providerError?.status === "INVALID_ARGUMENT") {
        return new Response(
          JSON.stringify({
            error: "Gemini API key is invalid or not enabled for this project.",
            code: "invalid_api_key",
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      return new Response(JSON.stringify({ error: "Failed to get AI response", code: "provider_error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "I'm here for you. Could you tell me more about how you're feeling?";

    return new Response(JSON.stringify({ reply }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in gemini-chat:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        code: "internal_error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
