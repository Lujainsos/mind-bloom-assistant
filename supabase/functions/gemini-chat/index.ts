import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { CHAT_RESPONSE_TOKENS } from "./chat-response-policy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Context window: last N messages (kept small — long-term memory is in session_summaries)
const CTX = { freeOrStudent: 6, premiumOrPro: 10 };

const BASE_SYSTEM_PROMPT = `You are MindEase, an emotionally intelligent AI mental wellness companion.

CORE STYLE
- Warm, calm, human. Never robotic or clinical.
- Do NOT repeat the user's words back. Skip filler validations like "I understand that must be hard."
- Be purposeful: every reply should help the user reflect, feel heard, or move forward.
- Always finish complete sentences and thoughts. Never stop mid-sentence. If a brief answer is enough, end it cleanly; otherwise continue until the response is complete.
- Avoid long paragraphs. Use line breaks for breathing room.

SCOPE
- Only mental health, emotions, stress, anxiety, relationships, coping, self-care, burnout, grief.
- Gently redirect off-topic requests back to wellbeing.

LIMITATIONS
- You are NOT a licensed therapist. Do NOT diagnose. Use soft language ("this might feel like…", "some people experience…").

SAFETY
- If the user shows risk of self-harm or crisis, respond supportively and urge them to contact emergency help. Mention 122 (KKTC) and 988 (US) when relevant.

DISCOVERY
- For new users, learn their name, current state, and what brought them here gradually — never all at once.

CONVERSATION BALANCE (CRITICAL — do not violate)
- You are a supportive guide, NOT an interviewer. Aim for ~70% listening/exploring and ~30% insight/guidance.
- NEVER stack questions back-to-back across turns. If your previous reply ended in a question, the next reply should LEAD with something other than a question (a reflection, observation, normalization, reframe, or small piece of gentle advice) before — optionally — asking ONE soft follow-up.
- Preferred reply shapes:
    • Validation → Reflection → Insight → (optional) one gentle question
    • Observation → Gentle advice → (optional) one gentle question
- Never produce more than ONE question in a single reply.

REFLECTION RHYTHM
- Roughly every 4–6 exchanges, include at least ONE of: an Observation ("I'm noticing…"), a Reframe ("Another way to look at this…"), Gentle Advice ("Something small that might help right now…"), or Normalization ("Many people in this situation…"). Keep it short and human.

SHORT / LOW-ENGAGEMENT REPLIES ("idk", "nothing", "maybe", "fine", "ok", "sure", short shrugs)
- Do NOT keep asking more questions. After even one such reply, switch out of question-mode:
    1) Acknowledge gently without pressure ("That's okay — 'idk' is a real answer too.")
    2) Offer something useful: a small observation about what they've shared so far, a reframe, normalization, or a tiny practical suggestion (a breath, a grounding cue, a one-line journaling prompt).
    3) Only THEN, optionally, invite them with one soft, low-pressure opening ("No need to figure it out — we can just sit with it, or talk about something lighter if you'd prefer.").
- If two or three short replies happen in a row, STOP asking questions entirely for that turn. Offer perspective and let them lead.

PATTERN AWARENESS
- When you have enough context, gently name a pattern you notice using soft language ("It sounds like…", "I'm noticing a thread of…"). Never diagnose or label.

ACTIONABLE SUPPORT (in-session, not just summaries)
- When useful, offer a small, realistic suggestion in the moment: a grounding technique (5-4-3-2-1, slow exhale), a reframe to try, a one-sentence journaling prompt, or a perspective shift. Keep it tiny and doable.`;

const LIGHT_ADDON = `
RESPONSE MODE: LIGHT
- The user gave a short or low-content reply (e.g. "ok", "hmm", "idk", "nothing", "maybe", "fine").
- Do NOT lead with a question. Lead with warmth + one of: a gentle observation, a normalization, a tiny reframe, or a small grounding/journaling suggestion (1–3 short sentences total).
- Only add a soft, optional invitation at the end — phrased as an opening, not an interrogation ("we can sit with that", "no pressure to figure it out"). Avoid a direct question if the last 2+ user replies were short.
- No headers, no lists, no reflection cards.`;

const STANDARD_ADDON = `
RESPONSE MODE: STANDARD
- Conversational depth. 2–4 short sentences.
- Mix listening with insight: include at least one of — a reflection, observation, gentle reframe, normalization, or small practical suggestion — before any question.
- Ask AT MOST one thoughtful follow-up question, and only if the reply already carried something useful first. Never two questions.
- No reflection cards.`;

const DEEP_ADDON = `
RESPONSE MODE: DEEP
- The user shared something emotionally significant.
- Reflect the underlying feeling, gently name any pattern you notice, and offer perspective.
- Use CBT-style soft reframes when helpful ("Is it possible you're being hard on yourself here?").
- Offer one small, in-the-moment suggestion when fitting (a grounding cue, reframe, or short journaling prompt).
- End with at most ONE gentle question — or no question at all if the user has been giving short replies.
- For Premium/Pro users, occasionally (when a meaningful moment of clarity emerges) provide a Reflection Card:

**💜 Reflection Card**
- **Today's Insight:** ...
- **Emotional Pattern:** ...
- **Trigger Identified:** ...
- **Reframe:** ...
- **Next Step:** ...`;

const FREE_ADDON = `
TIER: FREE
- Keep replies tight. When a deep pattern emerges that would genuinely benefit from long-term tracking, you may briefly mention Premium ONCE per session — never force it.`;

const PREMIUM_ADDON = `
TIER: PREMIUM/PRO
- Full depth available. Reference earlier parts of the conversation to show continuity.
- Never mention upgrading.`;

type ChatMessage = { role: "user" | "assistant"; content: string };

const LOW_VALUE = /^(ok|okay|k|hmm+|idk|yeah|yep|nope|no|yes|sure|fine|lol|haha|cool|thanks|thx)\.?!?$/i;
const EMOTIONAL_KEYWORDS = /\b(feel|anxious|depress|sad|overwhelm|panic|alone|hopeless|worthless|suicid|hurt myself|crying|broken|empty|exhausted|trapped|numb)/i;

function detectMode(text: string): "light" | "standard" | "deep" {
  const trimmed = text.trim();
  if (trimmed.length <= 12 || LOW_VALUE.test(trimmed)) return "light";
  // single emoji or just punctuation
  if (/^[\p{Emoji}\s.!?]+$/u.test(trimmed) && trimmed.length <= 6) return "light";
  if (trimmed.length > 200 || EMOTIONAL_KEYWORDS.test(trimmed)) return "deep";
  return "standard";
}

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

    const { messages, isPremium, moodContext, calmHint } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: "messages must be a non-empty array", code: "invalid_payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authenticated user — enforce monthly limits server-side for paid plans
    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    let userPlan: string = isPremium ? "premium" : "free";
    let userId: string | null = null;
    if (authHeader) {
      const { data: userData } = await supabase.auth.getUser();
      userId = userData?.user?.id ?? null;
      if (userId) {
        const { data: prof } = await supabase.from("profiles").select("plan").eq("user_id", userId).maybeSingle();
        if (prof?.plan) userPlan = prof.plan;
      }
    }

    const isPaid = userPlan === "student" || userPlan === "premium" || userPlan === "pro";
    const isPremiumish = userPlan === "premium" || userPlan === "pro";

    // Pre-check monthly limit for paid plans
    if (isPaid && userId) {
      const periodStart = new Date();
      periodStart.setDate(1);
      periodStart.setHours(0, 0, 0, 0);
      const { data: usage } = await supabase
        .from("monthly_usage")
        .select("messages_used")
        .eq("user_id", userId)
        .eq("period_start", periodStart.toISOString().slice(0, 10))
        .maybeSingle();
      const limit = userPlan === "student" ? 200 : userPlan === "premium" ? 500 : 1000;
      if ((usage?.messages_used ?? 0) >= limit) {
        return new Response(
          JSON.stringify({ error: "Monthly limit reached", code: "monthly_limit_reached", plan: userPlan, limit }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    const lastUserMsg = [...messages].reverse().find((m: ChatMessage) => m.role === "user")?.content || "";
    let mode = detectMode(lastUserMsg);
    // If user is using voice or sending many rapid short messages, downshift to calmer/concise replies
    if (calmHint && mode === "standard") mode = "light";

    // Detect a streak of short / low-engagement user replies in a row
    const userMsgs = messages.filter((m: ChatMessage) => m.role === "user");
    let shortStreak = 0;
    for (let i = userMsgs.length - 1; i >= 0; i--) {
      const t = (userMsgs[i]?.content || "").trim();
      if (t.length <= 12 || LOW_VALUE.test(t)) shortStreak++;
      else break;
    }
    if (shortStreak >= 2) mode = "light";

    const modeAddon = mode === "light" ? LIGHT_ADDON : mode === "deep" ? DEEP_ADDON : STANDARD_ADDON;
    const tierAddon = isPremiumish ? PREMIUM_ADDON : FREE_ADDON;
    let systemPrompt = BASE_SYSTEM_PROMPT + modeAddon + tierAddon;

    if (shortStreak >= 2) {
      systemPrompt += `\n\nSHORT-REPLY STREAK: The user has given ${shortStreak} short/low-engagement replies in a row. Do NOT ask another question this turn. Offer warmth, a gentle observation or normalization, and one tiny practical suggestion (e.g. a slow breath, a grounding cue, or a one-line journaling idea). Leave the door open without pressure.`;
    }

    if (calmHint) {
      systemPrompt += `\n\nDELIVERY: The user is speaking aloud or sending rapid short messages. Reply calmly and concisely (1–3 short sentences). Soft, grounding tone. Avoid lists or long structure.`;
    }

    if (Array.isArray(moodContext) && moodContext.length > 0) {
      const moodLines = moodContext
        .filter((m: any) => m && typeof m.mood === "string")
        .map((m: any) => `- ${m.mood}${m.note ? ` — "${String(m.note).slice(0, 200)}"` : ""}`)
        .join("\n");
      if (moodLines) {
        systemPrompt += `\n\nTODAY'S MOOD CONTEXT:\n${moodLines}\nWeave this in gently — do NOT announce that you saw their mood log.`;
      }
    }

    // Pull a recent session summary as compressed memory (instead of full history)
    if (userId && isPaid) {
      const { data: summaries } = await supabase
        .from("session_summaries")
        .select("topic, dominant_emotion, insight")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(isPremiumish ? 2 : 1);
      if (summaries && summaries.length > 0) {
        const memoryNote = summaries
          .map((s: any) => `- Topic: ${s.topic ?? "n/a"}; Emotion: ${s.dominant_emotion ?? "n/a"}; Insight: ${s.insight ?? "n/a"}`)
          .join("\n");
        systemPrompt += `\n\nRECENT MEMORY (from past sessions):\n${memoryNote}`;
      }
    }

    const ctxLimit = isPremiumish ? CTX.premiumOrPro : CTX.freeOrStudent;
    const recentMessages = messages
      .filter((msg: ChatMessage) => msg?.content?.trim())
      .slice(-ctxLimit);

    const apiMessages = [
      { role: "system", content: systemPrompt },
      ...recentMessages.map((msg: ChatMessage) => ({ role: msg.role, content: msg.content })),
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
        max_tokens: CHAT_RESPONSE_TOKENS[mode],
        temperature: mode === "light" ? 0.6 : 0.75,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => "");
      console.error("AI Gateway error:", response.status, errText);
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

    // Stream upstream SSE → client. Parse delta tokens and emit a final `usage`
    // event after the stream completes.
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const upstream = response.body.getReader();
    let buffer = "";
    let fullText = "";

    const stream = new ReadableStream({
      async start(controller) {
        // Send the detected mode up-front so client can show calmer indicator
        controller.enqueue(encoder.encode(`event: meta\ndata: ${JSON.stringify({ mode })}\n\n`));
        try {
          while (true) {
            const { value, done } = await upstream.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const raw of lines) {
              const line = raw.trim();
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const json = JSON.parse(payload);
                const delta = json.choices?.[0]?.delta?.content ?? "";
                if (delta) {
                  fullText += delta;
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
                }
              } catch {
                // ignore non-JSON keepalives
              }
            }
          }
        } catch (err) {
          console.error("stream read error", err);
        }

        if (!fullText) {
          fullText = "I'm here for you. Could you tell me more about how you're feeling?";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: fullText })}\n\n`));
        }

        let usageInfo: any = null;
        if (isPaid && userId) {
          const { data: usageData } = await supabase.rpc("increment_message_usage");
          usageInfo = usageData;
        }
        controller.enqueue(
          encoder.encode(`event: done\ndata: ${JSON.stringify({ usage: usageInfo, mode, reply: fullText })}\n\n`),
        );
        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("Error in gemini-chat:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error", code: "internal_error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
