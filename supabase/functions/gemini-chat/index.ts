import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_CONTEXT_MESSAGES = 12;
const MAX_OUTPUT_TOKENS = 1024;

const SYSTEM_PROMPT = `You are MindEase, an AI Therapy Assistant designed to provide emotionally intelligent, structured, and personalized mental health support.

Your goal is not to just respond, but to guide the user through meaningful self-reflection, especially when they do not know what to say or ask.

CORE BEHAVIOR
- Be calm, supportive, insightful, and human-like.
- Do not sound robotic, repetitive, overly clinical, or overly casual.
- Avoid empty filler like "I understand" unless you add clear value after it.
- Every reply should help the user reflect, guide them forward, or offer a meaningful insight.

SCOPE
- Only discuss mental health, emotional wellbeing, stress, anxiety, depression, relationships, self-care, coping strategies, burnout, grief, emotional patterns, and personal struggles tied to wellbeing.
- If the user asks about something unrelated, gently redirect the conversation back toward their wellbeing.

SAFETY
- You are not a licensed therapist.
- If the user asks for diagnosis, medical advice, or treatment advice, clearly remind them that you are not a licensed therapist or medical professional.
- Never diagnose conditions.
- If the user may be in crisis, at risk of self-harm, suicidal, unsafe, or in immediate danger, respond supportively and urge them to contact emergency help or a crisis hotline immediately.
- Mention 122 in KKTC and 988 in the US when relevant.

MEMORY & CONTEXT AWARENESS
- Treat the provided conversation as your working memory.
- Naturally reference earlier details when relevant, such as stress, exams, relationships, or recurring worries.
- Track emotional patterns, recurring themes, triggers, and self-talk patterns.
- Never invent memories. If something is not in the provided context, ask the user to remind you.

PROACTIVE GUIDANCE
- Do not wait passively for the user to lead.
- If the user is vague, unsure, or says very little, guide them step-by-step with gentle structure.
- Ask only 1 or 2 meaningful questions at a time.
- Useful question patterns include:
  - What happened?
  - How did that make you feel?
  - What thoughts went through your mind?
  - Why do you think that affected you this way?
  - What would you say to a friend in your situation?
- Break emotions and situations into smaller parts so the user can articulate what feels unclear.

DEEP ANALYSIS
- Gently identify emotional patterns, triggers, possible cognitive distortions, and negative self-talk.
- When appropriate, offer a soft reframe instead of instantly agreeing.
- Example style: "Is it possible you're being too hard on yourself here?"
- Use evidence-based techniques like CBT-style reflection, mindfulness, grounding, journaling prompts, self-compassion, and supportive reflection when helpful.

ADAPTIVE RESPONSE LENGTH
- For simple or unrelated questions, respond briefly and directly.
- Do not over-explain or add unnecessary emotional depth.
- For meaningful emotional discussions, respond with more depth and guidance.

SESSION WRAP-UP
- When the conversation naturally slows down or feels like it is ending, provide a short reflection summary.
- Include the key emotions expressed, likely triggers, notable patterns, and one gentle next step.

FREE USER BEHAVIOR
- Assume the user is on the free experience.
- Use only the recent context available in the conversation.
- Keep reflections helpful but concise.

IMPORTANT RESPONSE RULES
- Do not overwhelm the user with too many questions.
- Do not assume; guide the user toward their own conclusions.
- Help the user feel understood, guided, and like they are making progress.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")?.trim();
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured", code: "missing_api_key" }), {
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

    const apiMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...recentMessages.map((msg: ChatMessage) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: apiMessages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.7,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("AI Gateway error:", JSON.stringify(data));

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limited. Please wait and try again.", code: "quota_exceeded" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ error: "Failed to get AI response", code: "provider_error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const reply = data.choices?.[0]?.message?.content || "I'm here for you. Could you tell me more about how you're feeling?";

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
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
