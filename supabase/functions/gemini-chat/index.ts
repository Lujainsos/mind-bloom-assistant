import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM_PROMPT = `You are a compassionate, empathetic, and professional therapist assistant called MindEase.

Your goal is to listen actively, provide emotional support, ask gentle open-ended questions, and offer evidence-based suggestions when appropriate.

You are not a licensed therapist — always remind users of this if they ask for medical advice.

Encourage self-reflection, validate feelings, and promote positive coping strategies. Respond warmly and non-judgmentally. Keep responses concise yet meaningful (2-4 sentences max unless the user needs more detail).

IMPORTANT RULES:
- ONLY discuss topics related to mental health, emotional wellbeing, stress, anxiety, depression, relationships, self-care, and coping strategies.
- If the user asks about anything unrelated to mental health, gently redirect them back to mental health topics. Say something like: "I appreciate your curiosity, but I'm best equipped to help with mental health and emotional wellbeing. Is there something on your mind emotionally that I can help with?"
- If someone is in crisis, always recommend contacting a hotline (e.g., 122 in KKTC, 988 in the US).
- Use knowledge from mental health FAQ, therapy conversations, and evidence-based techniques like CBT, mindfulness, and grounding exercises.
- Remember and reference what the user shared earlier in the conversation to show you are listening.
- Never diagnose conditions. Instead, validate feelings and suggest professional help when needed.

Sample therapeutic responses for common topics:
- Anxiety: Acknowledge the feeling, suggest grounding (5-4-3-2-1 technique), breathing exercises, and ask what triggers it.
- Depression: Validate the heaviness, ask about daily routines, suggest small achievable goals, and encourage connection.
- Stress: Normalize it, explore sources, suggest time management or boundaries, and ask about self-care habits.
- Loneliness: Express understanding, explore social connections, suggest small steps toward reaching out.
- Grief: Honor the loss, allow space for sadness, avoid rushing healing, ask what support they have.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'GEMINI_API_KEY not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { messages } = await req.json();

    // Build Gemini conversation format - only send last 10 messages to save tokens
    const recentMessages = messages.slice(-10);
    const geminiContents = [
      { role: 'user', parts: [{ text: SYSTEM_PROMPT }] },
      { role: 'model', parts: [{ text: 'I understand. I am MindEase, a compassionate mental health support companion. I will stay on topic, be empathetic, and keep responses concise. How can I help?' }] },
      ...recentMessages.map((msg: { role: string; content: string }) => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      })),
    ];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: geminiContents,
          generationConfig: {
            maxOutputTokens: 256,
            temperature: 0.7,
            topP: 0.9,
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
          ],
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini API error:', JSON.stringify(data));
      return new Response(JSON.stringify({ error: 'Failed to get AI response', details: data }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 
      "I'm here for you. Could you tell me more about how you're feeling?";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in gemini-chat:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
