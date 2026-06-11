import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Heart, Send, Clock, ArrowLeft, Menu, X, LogOut, Plus, MessageSquare, Trash2, Mic, MicOff, Wind, Anchor, Headphones, Settings as SettingsIcon, Check, StopCircle } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import mascotImg from "@/assets/mascot.jpg";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useProfile } from "@/hooks/useProfile";
import { useUsageTracker, FREE_LIMIT_SECONDS } from "@/hooks/useUsageTracker";
import { useMonthlyUsage } from "@/hooks/useMonthlyUsage";
import { WellnessTools } from "@/components/WellnessTools";
import { ChatSettings } from "@/components/ChatSettings";
import { SessionSummaryModal } from "@/components/SessionSummaryModal";
import { useVoiceSettings } from "@/hooks/useVoiceSettings";
import { ChatTour, type TourStep } from "@/components/ChatTour";
import { usePageTour } from "@/hooks/usePageTour";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type Conversation = {
  id: string;
  title: string;
  created_at: string;
};

// Free users have a non-resetting 25-min total budget tracked server-side via useUsageTracker
const CHAT_ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-chat`;
const PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const buildWelcomeMessage = (text: string): Message => ({
  id: "welcome",
  role: "assistant",
  content: text,
  timestamp: new Date(),
});

const getErrorReply = (status: number, data: { error?: string; code?: string; retryAfter?: number } | null) => {
  if (status === 429 || data?.code === "quota_exceeded") {
    const waitTime = typeof data?.retryAfter === "number" ? ` Please wait about ${data.retryAfter} seconds and try again.` : " Please wait a bit and try again.";
    return `I'm getting a lot of requests right now, so I need a short pause.${waitTime} 💜`;
  }
  if (data?.code === "monthly_limit_reached") {
    return "You've reached your monthly usage limit. Upgrade your plan to continue our conversations this month. 💜";
  }
  if (data?.code === "invalid_api_key") return "My AI connection needs to be updated before I can reply again. 💜";
  return "I'm having trouble connecting right now. Please try again in a moment. 💜";
};

const Chat = () => {
  const { t } = useTranslation();
  const welcomeMessage = buildWelcomeMessage(t("chat.welcome"));
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  const [interim, setInterim] = useState("");
  const [wellnessTool, setWellnessTool] = useState<"breathing" | "grounding" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingVoiceConfirm, setPendingVoiceConfirm] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summaryConvId, setSummaryConvId] = useState<string | null>(null);
  const [summaryReason, setSummaryReason] = useState<"ended" | "limit_reached">("ended");
  const [voiceDebugOpen, setVoiceDebugOpen] = useState(false);
  const [submitTriggered, setSubmitTriggered] = useState<{ at: number; source: string } | null>(null);
  const limitTriggeredRef = useRef(false);
  const lastSendsRef = useRef<number[]>([]);
  const autoSendTimerRef = useRef<number | null>(null);
  const submitCurrentMessageRef = useRef<(source: string) => void>(() => {});
  const isSendingRef = useRef(false);
  const lastSubmittedVoiceRef = useRef<{ text: string; at: number } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef("");
  const moodCacheRef = useRef<{ at: number; data: { mood: string; note: string | null }[] } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, session, signOut } = useAuth();
  const { toast } = useToast();
  const { isPremium, isPaidPlan: isPaidProfile, loading: profileLoading } = useProfile();
  // Server-side, non-resetting time tracking (only counts when not premium and chat mounted)
  const { remainingSeconds, isLimitReached } = useUsageTracker(!profileLoading && !isPaidProfile);
  const timeLeft = remainingSeconds ?? FREE_LIMIT_SECONDS;
  const { used: monthlyUsed, limit: monthlyLimit, isLimitReached: monthlyReached, lowOnQuota, plan: currentPlan, refetch: refetchMonthly, setUsed: setMonthlyUsed } = useMonthlyUsage();
  const isPaidPlan = currentPlan === "student" || currentPlan === "premium" || currentPlan === "pro";
  const { settings: voiceSettings } = useVoiceSettings();

  // First-visit tutorial (per user, cross-device)
  const chatTour = usePageTour("chat", { delayMs: 700 });

  const tourSteps: TourStep[] = [
    { selector: '[data-tour="brand"]', title: "MindEase = home", body: "Tap the MindEase logo any time to head back to your home dashboard." },
    { selector: '[data-tour="mic"]', title: "Voice input", body: "Tap the mic to dictate instead of typing. Great when you'd rather talk it out." },
    { selector: '[data-tour="voice-mode"]', title: "Voice mode", body: "Hands-free conversations — speak and MindEase replies. Customize auto-send in settings." },
    { selector: '[data-tour="breathing"]', title: "Breathing exercise", body: "A quick guided breath when things feel overwhelming." },
    { selector: '[data-tour="end-session"]', title: "End session", body: "Wrap up and get a gentle reflection — topic, emotional tone, and a small suggestion." },
    { selector: '[data-tour="settings"]', title: "Chat settings", body: "Voice language, privacy & memory controls, and replay this tour anytime." },
  ];

  const voiceModeRef = useRef(false);
  useEffect(() => { voiceModeRef.current = voiceMode; }, [voiceMode]);
  const voiceSettingsRef = useRef(voiceSettings);
  useEffect(() => { voiceSettingsRef.current = voiceSettings; }, [voiceSettings]);
  // Track latest interim transcript so we can flush it if the mic stops
  // before a "final" result is emitted (common in Chrome when user taps stop).
  const lastInterimRef = useRef("");

  const commitVoiceText = useCallback((text: string) => {
    const transcript = text.trim();
    if (!transcript) return inputRef.current;

    const current = inputRef.current.trim();
    const next = current.endsWith(transcript) ? current : current ? `${current} ${transcript}` : transcript;
    console.info("[voice] Transcript committed to editable input", { transcript, previousInput: current, nextInput: next });
    inputRef.current = next;
    setInput(next);
    setInterim("");
    lastInterimRef.current = "";
    return next;
  }, []);

  const commitPendingVoiceText = useCallback(() => {
    const pending = lastInterimRef.current.trim();
    return pending ? commitVoiceText(pending) : inputRef.current;
  }, [commitVoiceText]);

  const handleVoiceFinal = useCallback((text: string) => {
    const transcript = text.trim();
    console.info("[voice] Final transcript received", { transcript, autoSend: voiceSettingsRef.current.autoSend });
    if (!transcript) return;
    const recent = lastSubmittedVoiceRef.current;
    if (
      recent &&
      Date.now() - recent.at < 3000 &&
      recent.text.toLowerCase().replace(/\s+/g, " ") === transcript.toLowerCase().replace(/\s+/g, " ")
    ) {
      setInterim("");
      lastInterimRef.current = "";
      return;
    }
    const next = commitVoiceText(text);
    if (next.trim()) {
      const mode = voiceSettingsRef.current.autoSend;
      if (mode === "off") {
        // user must press send manually
      } else if (mode === "confirm") {
        setPendingVoiceConfirm(true);
      } else {
        // delay
        if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
        autoSendTimerRef.current = window.setTimeout(() => {
          setSubmitTriggered({ at: Date.now(), source: "auto-send (delay)" });
          submitCurrentMessageRef.current("auto-send (delay)");
        }, voiceSettingsRef.current.delayMs);
      }
    }
  }, [commitVoiceText]);

  const handleVoiceInterim = useCallback((text: string) => {
    console.info("[voice] Interim transcript", { text, autoSend: voiceSettingsRef.current.autoSend });
    if (autoSendTimerRef.current && voiceSettingsRef.current.autoSend === "delay") {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    setInterim(text);
    lastInterimRef.current = text;
  }, []);

  const runVoiceBehavior = useCallback((messageText: string, source: string) => {
    if (!messageText.trim()) return;
    const mode = voiceSettingsRef.current.autoSend;
    if (mode === "off") return;
    if (mode === "confirm") {
      setPendingVoiceConfirm(true);
      return;
    }
    if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
    autoSendTimerRef.current = window.setTimeout(() => {
      setSubmitTriggered({ at: Date.now(), source });
      submitCurrentMessageRef.current(source);
    }, voiceSettingsRef.current.delayMs);
  }, []);

  const { isListening, isSupported: micSupported, start: micStart, stop: micStop } =
    useSpeechRecognition({
      onFinal: handleVoiceFinal,
      onInterim: handleVoiceInterim,
      onError: (error, event) => {
        console.error("[voice] Speech recognition failed", { error, event });
        toast({ title: "Voice input stopped", description: "Please try the microphone again or type your message.", variant: "destructive" });
      },
      continuous: true,
      lang: voiceSettings.lang,
    });

  // Stops the mic and commits any uncommitted interim transcript into the input,
  // so the user can press Send right after tapping Stop.
  const stopMicAndCommit = useCallback(() => {
    const next = commitPendingVoiceText();
    console.info("[voice] Mic stopped; pending transcript committed", { next, lastInterim: lastInterimRef.current, autoSend: voiceSettingsRef.current.autoSend });
    micStop();
    if (next.trim()) lastSubmittedVoiceRef.current = { text: next.trim(), at: Date.now() };
    runVoiceBehavior(next, "voice stop auto-send");
  }, [commitPendingVoiceText, micStop, runVoiceBehavior]);

  const toggleMicSafe = useCallback(() => {
    if (isListening) stopMicAndCommit();
    else micStart();
  }, [isListening, stopMicAndCommit, micStart]);

  const toggleVoiceMode = useCallback(() => {
    if (voiceMode) {
      setVoiceMode(false);
      if (isListening) stopMicAndCommit();
      return;
    }
    setVoiceMode(true);
    if (!isListening) micStart();
  }, [voiceMode, isListening, stopMicAndCommit, micStart]);

  // Cancel any pending auto-send when user types or stops voice mode
  const cancelPendingAutoSend = useCallback(() => {
    if (autoSendTimerRef.current) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    setPendingVoiceConfirm(false);
  }, []);

  useEffect(() => {
    if (!voiceMode) cancelPendingAutoSend();
  }, [voiceMode, cancelPendingAutoSend]);

  // Stop the mic when leaving voice mode. Starting happens in the click handler
  // so browser speech APIs still see a direct user gesture.
  useEffect(() => {
    if (!micSupported) return;
    if (!voiceMode && isListening) stopMicAndCommit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceMode]);

  // Load conversations list
  const loadConversations = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("conversations")
      .select("id, title, created_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });
    if (data) setConversations(data);
  }, [user]);

  // Load messages for a conversation
  const loadMessages = useCallback(async (conversationId: string) => {
    const { data } = await supabase
      .from("messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (data && data.length > 0) {
      setMessages([
        welcomeMessage,
        ...data.map((m: { id: string; role: string; content: string; created_at: string }) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          timestamp: new Date(m.created_at),
        })),
      ]);
    } else {
      setMessages([welcomeMessage]);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Auto-send initial prompt from Home page session starters
  const initialPromptSent = useRef(false);
  useEffect(() => {
    const state = location.state as { initialPrompt?: string; openConversationId?: string } | null;
    const prompt = state?.initialPrompt;
    const openId = state?.openConversationId;
    if (openId && !initialPromptSent.current) {
      initialPromptSent.current = true;
      setActiveConversationId(openId);
      loadMessages(openId);
      window.history.replaceState({}, document.title);
      return;
    }
    if (prompt && !initialPromptSent.current) {
      initialPromptSent.current = true;
      inputRef.current = prompt;
      setInput(prompt);
      // Clear location state so refresh doesn't re-send
      window.history.replaceState({}, document.title);
      // Trigger send after a tick so input is set
      setTimeout(() => {
        submitCurrentMessageRef.current("home prompt");
      }, 100);
    }
  }, [location.state, loadMessages]);

  // Time accounting handled by useUsageTracker — no per-session timer needed

  // Generate summary when leaving the page or unmounting (fire-and-forget)
  const activeConvRef = useRef<string | null>(null);
  const messageCountRef = useRef<number>(0);
  useEffect(() => {
    activeConvRef.current = activeConversationId;
    messageCountRef.current = messages.length;
  }, [activeConversationId, messages.length]);

  useEffect(() => {
    const triggerSummary = () => {
      const convId = activeConvRef.current;
      if (convId && messageCountRef.current > 2) {
        supabase.functions.invoke("session-summary", { body: { conversationId: convId } }).catch(() => {});
      }
    };
    window.addEventListener("beforeunload", triggerSummary);
    return () => {
      window.removeEventListener("beforeunload", triggerSummary);
      triggerSummary();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const createNewConversation = async () => {
    if (!user) return null;
    if (!voiceSettingsRef.current.memoryOptIn) {
      // Use ephemeral in-memory id; do not persist
      return `ephemeral-${Date.now()}`;
    }
    const { data, error } = await supabase
      .from("conversations")
      .insert({ user_id: user.id, title: "New Session" })
      .select("id")
      .single();
    if (error || !data) {
      toast({ title: "Error", description: "Could not create conversation", variant: "destructive" });
      return null;
    }
    await loadConversations();
    return data.id;
  };

  const saveMessage = async (conversationId: string, role: "user" | "assistant", content: string) => {
    if (!voiceSettingsRef.current.memoryOptIn) return;
    if (conversationId.startsWith("ephemeral-")) return;
    const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, role, content });
    if (error) console.error("[chat] Failed to save message", { role, conversationId, error });
  };

  const generateSummaryFor = useCallback((convId: string) => {
    if (!convId) return;
    // Fire-and-forget; edge function deduplicates by unique conv index
    supabase.functions.invoke("session-summary", { body: { conversationId: convId } }).catch(() => {});
  }, []);

  const startNewChat = async () => {
    if (activeConversationId && messages.length > 2) {
      generateSummaryFor(activeConversationId);
    }
    setMessages([welcomeMessage]);
    setActiveConversationId(null);
    setSidebarOpen(false);
  };

  const selectConversation = async (conv: Conversation) => {
    if (activeConversationId && activeConversationId !== conv.id && messages.length > 2) {
      generateSummaryFor(activeConversationId);
    }
    setActiveConversationId(conv.id);
    await loadMessages(conv.id);
    setSidebarOpen(false);
  };

  const deleteConversation = async (convId: string) => {
    await supabase.from("conversations").delete().eq("id", convId);
    if (activeConversationId === convId) startNewChat();
    await loadConversations();
  };

  const submitCurrentMessage = useCallback(async (source: string) => {
    const triggeredAt = Date.now();
    setSubmitTriggered({ at: triggeredAt, source });
    console.info("[chat] Submit triggered", {
      source,
      inputRef: inputRef.current,
      reactInput: input,
      interim,
      lastInterim: lastInterimRef.current,
      isListening,
      isTyping,
      isSending: isSendingRef.current,
      freeLimitReached: !profileLoading && !isPaidPlan && !isPaidProfile && isLimitReached,
      monthlyLimitReached: isPaidPlan && monthlyReached,
      voiceSettings: voiceSettingsRef.current,
    });
    const pendingText = commitPendingVoiceText().trim();
    if (!pendingText) {
      console.warn("[chat] Send blocked: empty message", { source, input, interim, lastInterim: lastInterimRef.current });
      return;
    }
    const freeLimitReached = !profileLoading && !isPaidPlan && !isPaidProfile && isLimitReached;
    const paidLimitReached = isPaidPlan && monthlyReached;
    if (freeLimitReached || paidLimitReached) {
      console.warn("[chat] Send blocked: usage limit reached", { source, freeLimitReached, paidLimitReached, isLimitReached, monthlyReached, isPaidProfile, isPaidPlan });
      toast({
        title: "Usage limit reached",
        description: paidLimitReached ? "You've reached this month's conversation limit." : "You've reached your free chat time limit.",
        variant: "destructive",
      });
      return;
    }
    if (isSendingRef.current) {
      console.warn("[chat] Send blocked: response already in progress", { source, isTyping, isSending: isSendingRef.current });
      toast({ title: "MindEase is still replying", description: "Please wait for the current response to finish." });
      return;
    }
    isSendingRef.current = true;
    console.info("[chat] Message payload prepared", { source, textLength: pendingText.length, preview: pendingText.slice(0, 120) });
    if (source.includes("voice") || source.includes("auto-send") || isListening) {
      lastSubmittedVoiceRef.current = { text: pendingText, at: Date.now() };
    }
    if (isListening) micStop();
    cancelPendingAutoSend();

    // Track recent send timestamps to detect rapid short messages
    const now = Date.now();
    lastSendsRef.current = [...lastSendsRef.current, now].filter(t => now - t < 60_000);
    const rapidShort =
      voiceMode ||
      (lastSendsRef.current.length >= 3 && pendingText.length < 40);

    const userMsg: Message = { id: Date.now().toString(), role: "user", content: pendingText, timestamp: new Date() };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    inputRef.current = "";
    setInput("");
    setIsTyping(true);

    let convId = activeConversationId;
    if (!convId) {
      convId = await createNewConversation();
      if (!convId) {
        convId = `ephemeral-${Date.now()}`;
        console.error("[chat] Conversation could not be created; continuing with an unsaved chat", { source, fallbackConversationId: convId });
      }
      setActiveConversationId(convId);
      // Update title with first message snippet
      if (voiceSettingsRef.current.memoryOptIn && !convId.startsWith("ephemeral-")) {
        const title = pendingText.slice(0, 50) || "New Session";
        await supabase.from("conversations").update({ title }).eq("id", convId);
        loadConversations();
      }
    }

    await saveMessage(convId, "user", userMsg.content);

    // Fetch today's mood entries (cached for 5 min to avoid a DB call per send)
    let moodContext: { mood: string; note: string | null }[] = [];
    if (user) {
      const cached = moodCacheRef.current;
      if (cached && Date.now() - cached.at < 5 * 60_000) {
        moodContext = cached.data;
      } else {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const { data: moodsToday } = await supabase
          .from("mood_entries")
          .select("mood, note")
          .eq("user_id", user.id)
          .gte("created_at", startOfDay.toISOString())
          .order("created_at", { ascending: true });
        moodContext = moodsToday || [];
        moodCacheRef.current = { at: Date.now(), data: moodContext };
      }
    }

    try {
      // Only send the recent tail — the edge function handles deeper memory via session_summaries
      const TAIL = 10;
      const historyForAI = updatedMessages
        .filter(m => m.id !== "welcome")
        .slice(-TAIL)
        .map(m => ({ role: m.role, content: m.content }));
      console.info("[chat] API request start", { source, conversationId: convId, historyCount: historyForAI.length, calmHint: rapidShort });
      const response = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token || PUBLISHABLE_KEY}`,
          apikey: PUBLISHABLE_KEY,
        },
      body: JSON.stringify({ messages: historyForAI, isPremium, moodContext, calmHint: rapidShort }),
      });
      const isStream = response.ok && response.body && (response.headers.get("content-type") || "").includes("text/event-stream");
      let botContent = "";
      let usageFromStream: { messages_used?: number } | null = null;

      if (isStream && response.body) {
        const botId = (Date.now() + 1).toString();
        // Insert empty assistant placeholder; hide typing dots once streaming starts
        setMessages(prev => [...prev, { id: botId, role: "assistant", content: "", timestamp: new Date() }]);
        setIsTyping(false);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";
          for (const evt of events) {
            const isDone = evt.includes("event: done");
            const dataLine = evt.split("\n").find(l => l.startsWith("data:"));
            if (!dataLine) continue;
            try {
              const json = JSON.parse(dataLine.slice(5).trim());
              if (isDone) {
                usageFromStream = json.usage ?? null;
                if (json.reply) botContent = json.reply;
              } else if (typeof json.delta === "string") {
                botContent += json.delta;
                const snapshot = botContent;
                setMessages(prev => prev.map(m => m.id === botId ? { ...m, content: snapshot } : m));
              }
            } catch {
              // ignore parse errors
            }
          }
        }
      } else {
        const data = await response.json().catch(() => null);
        if (!response.ok) console.error("[chat] AI response failed", { status: response.status, data });
        botContent = response.ok && data?.reply ? data.reply : getErrorReply(response.status, data);
        const botMsg: Message = { id: (Date.now() + 1).toString(), role: "assistant", content: botContent, timestamp: new Date() };
        setMessages(prev => [...prev, botMsg]);
        usageFromStream = data?.usage ?? null;
      }

      await saveMessage(convId, "assistant", botContent);
      if (voiceSettingsRef.current.memoryOptIn && !convId.startsWith("ephemeral-")) {
        // Don't await — fire and forget so UI isn't blocked
        supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", convId).then(() => {});
      }
      if (usageFromStream?.messages_used != null) {
        setMonthlyUsed(usageFromStream.messages_used);
      } else if (isPaidPlan) {
        refetchMonthly();
      }
    } catch (error) {
      console.error("[chat] Send failed", error);
      const fallback = "Something went wrong. I'm still here for you — please try again. 💜";
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: "assistant", content: fallback, timestamp: new Date() }]);
      await saveMessage(convId, "assistant", fallback);
    } finally {
      setIsTyping(false);
      isSendingRef.current = false;
    }
  }, [activeConversationId, cancelPendingAutoSend, commitPendingVoiceText, createNewConversation, input, interim, isLimitReached, isListening, isPaidPlan, isPaidProfile, isTyping, loadConversations, messages, micStop, monthlyReached, profileLoading, refetchMonthly, saveMessage, session?.access_token, setMonthlyUsed, toast, user, voiceMode, isPremium]);

  useEffect(() => {
    submitCurrentMessageRef.current = submitCurrentMessage;
  }, [submitCurrentMessage]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    console.info("[chat] Form submit event", { input: inputRef.current, interim, isListening });
    void submitCurrentMessage("form submit");
  };

  const handleSendClick = () => {
    console.info("[chat] Send button click", { input: inputRef.current, interim, isListening });
    void submitCurrentMessage("send button click");
  };

  const isSessionExpired = (!profileLoading && !isPaidPlan && !isPaidProfile && isLimitReached) || (isPaidPlan && monthlyReached);

  // Auto-trigger session summary modal when free user hits 25-min limit
  useEffect(() => {
    if (isSessionExpired && !limitTriggeredRef.current && activeConversationId && messages.length > 2) {
      limitTriggeredRef.current = true;
      setSummaryConvId(activeConversationId);
      setSummaryReason("limit_reached");
      setSummaryModalOpen(true);
    }
  }, [isSessionExpired, activeConversationId, messages.length]);

  const handleEndSession = () => {
    if (!activeConversationId || messages.length <= 2) {
      toast({ title: "Nothing to summarize yet", description: "Start a conversation first." });
      return;
    }
    setSummaryConvId(activeConversationId);
    setSummaryReason("ended");
    setSummaryModalOpen(true);
  };

  return (
    <div className="h-screen flex bg-background">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:relative z-40 w-72 h-full bg-card border-r flex flex-col transition-transform`}>
        <div className="p-4 border-b flex items-center gap-3">
          <img src={mascotImg} alt="MindEase" className="w-10 h-10 rounded-full object-cover" />
          <div className="flex-1 min-w-0">
            <h2 className="font-display font-bold text-foreground">MindEase</h2>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-3">
          <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={startNewChat}>
            <Plus className="h-4 w-4" /> New Chat
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          {conversations.map(conv => (
            <div key={conv.id} className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors ${activeConversationId === conv.id ? "bg-primary/10 text-primary" : "hover:bg-muted text-foreground"}`}>
              <button className="flex-1 text-left truncate flex items-center gap-2" onClick={() => selectConversation(conv)}>
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span className="truncate">{conv.title}</span>
              </button>
              <button onClick={() => deleteConversation(conv.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="p-3 border-t">
          {isPaidPlan ? (
            <div className="bg-primary/10 rounded-xl p-3 mb-3">
              <p className="text-xs font-medium text-primary mb-1 capitalize">{currentPlan} Plan</p>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-display font-bold text-sm text-primary">Conversations</span>
                <span className="text-xs text-primary/80">{monthlyUsed} / {monthlyLimit}</span>
              </div>
              <div className="w-full h-1.5 bg-primary/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${Math.min(100, (monthlyUsed / Math.max(1, monthlyLimit)) * 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">Resets monthly</p>
            </div>
          ) : (
            <div className="bg-muted rounded-xl p-3 mb-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">Free time remaining</p>
              <div className="flex items-center gap-2">
                <Clock className={`h-4 w-4 ${timeLeft < 300 ? "text-destructive" : "text-primary"}`} />
                <span className={`font-display font-bold text-lg ${timeLeft < 300 ? "text-destructive" : "text-foreground"}`}>{formatTime(timeLeft)}</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">25 min total — does not reset</p>
            </div>
          )}
          <div className="flex items-center justify-center gap-2 mb-3">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground" onClick={() => navigate("/home")}>
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Button>
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-destructive" onClick={async () => { await signOut(); navigate("/login"); }}>
            <LogOut className="h-4 w-4" /> Log Out
          </Button>
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col">
        <div className="h-14 border-b flex items-center px-3 sm:px-4 gap-2 sm:gap-3">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden text-muted-foreground"><Menu className="h-5 w-5" /></button>
          <button
            type="button"
            onClick={() => navigate("/home")}
            title="Back to home"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            data-tour="brand"
          >
            <Heart className="h-5 w-5 text-primary fill-primary" />
            <span className="font-display font-bold text-foreground">MindEase</span>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden sm:flex items-center gap-0.5">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setWellnessTool("breathing")}
              title="Breathing exercise"
              className="text-muted-foreground hover:text-primary"
              data-tour="breathing"
            >
              <Wind className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setWellnessTool("grounding")}
              title="Grounding exercise"
              className="text-muted-foreground hover:text-primary"
            >
              <Anchor className="h-4 w-4" />
            </Button>
            {micSupported && (
              <Button
                type="button"
                size="sm"
                variant={voiceMode ? "default" : "ghost"}
                onClick={toggleVoiceMode}
                title="Talk instead of typing"
                className="gap-1.5"
                data-tour="voice-mode"
              >
                <Headphones className="h-4 w-4" />
                <span className="hidden sm:inline text-xs">{voiceMode ? "Voice on" : "Voice mode"}</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleEndSession}
              title="End session and see summary"
              className="gap-1.5 text-muted-foreground hover:text-primary"
              disabled={!activeConversationId || messages.length <= 2}
              data-tour="end-session"
            >
              <StopCircle className="h-4 w-4" />
              <span className="hidden sm:inline text-xs">End session</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSettingsOpen(true)}
              title="Chat settings"
              className="text-muted-foreground hover:text-primary"
              data-tour="settings"
            >
              <SettingsIcon className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={voiceDebugOpen ? "default" : "ghost"}
              onClick={() => setVoiceDebugOpen(v => !v)}
              title="Toggle voice debug panel"
              className="text-xs hidden sm:inline-flex"
            >
              🎙 Debug
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          <AnimatePresence initial={false}>
            {messages.map(msg => {
              const isReflectionCard = msg.role === "assistant" && msg.content.includes("**💜 Reflection Card**");
              const hasUpgradeHint = !isPremium && msg.role === "assistant" && /\bPremium\b/i.test(msg.content);

              return (
                <motion.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[88%] sm:max-w-[80%] md:max-w-[65%] rounded-2xl px-4 py-3 ${
                    isReflectionCard
                      ? "bg-gradient-card border border-primary/20 shadow-card rounded-bl-md"
                      : msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-muted text-foreground rounded-bl-md"
                  }`}>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">
                      {msg.content.split(/(\*\*[^*]+\*\*)/).map((part, i) => {
                        if (part.startsWith("**") && part.endsWith("**")) {
                          return <strong key={i} className="font-bold">{part.slice(2, -2)}</strong>;
                        }
                        return <span key={i}>{part}</span>;
                      })}
                    </div>
                    {hasUpgradeHint && (
                      <button
                        onClick={() => navigate("/pricing")}
                        className="mt-2 text-xs text-primary hover:underline font-medium"
                      >
                        Learn about Premium →
                      </button>
                    )}
                    <p className={`text-[10px] mt-1 ${msg.role === "user" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                      {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" />
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" style={{ animationDelay: "0.2s" }} />
                  <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-pulse-soft" style={{ animationDelay: "0.4s" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {isSessionExpired ? (
          <div className="p-4 border-t text-center">
            <p className="text-muted-foreground text-sm mb-3">
              {isPaidPlan && monthlyReached
                ? "You've reached your monthly conversation limit. Upgrade for more."
                : "You've reached your free usage limit (25 minutes total)."}
            </p>
            <Link to="/pricing"><Button className="font-display font-bold shadow-soft">View upgrade options 💜</Button></Link>
          </div>
        ) : (
          <>
          {isPaidPlan && lowOnQuota && (
            <div className="px-4 pt-3">
              <div className="text-xs bg-primary/10 text-primary rounded-lg px-3 py-2 flex items-center justify-between">
                <span>Running low this month — {monthlyLimit - monthlyUsed} conversations left.</span>
                <Link to="/pricing" className="font-medium hover:underline">Upgrade →</Link>
              </div>
            </div>
          )}
          {pendingVoiceConfirm && (
            <div className="px-4 pt-3">
              <div className="text-xs bg-primary/10 text-primary rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <span className="truncate">Send this message?</span>
                <div className="flex gap-1 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={cancelPendingAutoSend}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={() => {
                      setPendingVoiceConfirm(false);
                      void submitCurrentMessage("voice confirm");
                    }}
                  >
                    <Check className="h-3 w-3" /> Send
                  </Button>
                </div>
              </div>
            </div>
          )}
          {voiceDebugOpen && (
            <div className="px-4 pt-3">
              <div className="text-[11px] font-mono bg-muted/60 border border-border rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-foreground">Voice debug</span>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => setVoiceDebugOpen(false)}
                  >
                    ✕
                  </button>
                </div>
                <div><span className="text-muted-foreground">isListening:</span> <span className={isListening ? "text-primary font-semibold" : ""}>{String(isListening)}</span></div>
                <div><span className="text-muted-foreground">voiceMode:</span> {String(voiceMode)}</div>
                <div><span className="text-muted-foreground">autoSend:</span> {voiceSettings.autoSend} {voiceSettings.autoSend === "delay" ? `(${voiceSettings.delayMs}ms)` : ""}</div>
                <div><span className="text-muted-foreground">lang:</span> {voiceSettings.lang}</div>
                <div className="break-words"><span className="text-muted-foreground">interim:</span> {interim || <em className="opacity-60">(empty)</em>}</div>
                <div className="break-words"><span className="text-muted-foreground">committed (input):</span> {input || <em className="opacity-60">(empty)</em>}</div>
                <div className="break-words"><span className="text-muted-foreground">lastInterimRef:</span> {lastInterimRef.current || <em className="opacity-60">(empty)</em>}</div>
                <div>
                  <span className="text-muted-foreground">submitTriggered:</span>{" "}
                  {submitTriggered
                    ? <span className="text-primary">{submitTriggered.source} @ {new Date(submitTriggered.at).toLocaleTimeString()}</span>
                    : <em className="opacity-60">never</em>}
                </div>
              </div>
            </div>
          )}
          <form ref={formRef} onSubmit={handleSend} className="p-3 sm:p-4 border-t flex gap-2 sm:gap-3 items-center">
            {micSupported && (
              <Button
                type="button"
                size="icon"
                variant={isListening ? "destructive" : "outline"}
                onClick={toggleMicSafe}
                className="shrink-0"
                title={isListening ? "Stop recording" : "Start voice input"}
                data-tour="mic"
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
            )}
            <div className="flex-1 relative">
              <Input
                value={input}
                onChange={e => {
                  const next = e.target.value;
                  inputRef.current = next;
                  setInput(next);
                  cancelPendingAutoSend();
                  console.info("[voice] Input changed", { length: next.length, interim, isListening });
                }}
                placeholder={isListening ? (interim ? interim : t("chat.listening")) : voiceMode ? t("chat.voiceMode") : t("chat.placeholder")}
                className="w-full"
              />
              {isListening && interim && (
                <p className="absolute -top-5 left-2 text-[11px] text-muted-foreground italic truncate max-w-full pr-2">
                  {interim}…
                </p>
              )}
            </div>
            <Button
              type="button"
              size="icon"
              onClick={handleSendClick}
              disabled={isTyping || !(input.trim() || lastInterimRef.current.trim())}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
          </>
        )}
      </div>
      <WellnessTools open={!!wellnessTool} tool={wellnessTool} onClose={() => setWellnessTool(null)} />
      <ChatSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onHistoryDeleted={() => {
          setMessages([welcomeMessage]);
          setActiveConversationId(null);
          loadConversations();
        }}
      />
      <SessionSummaryModal
        open={summaryModalOpen}
        conversationId={summaryConvId}
        reason={summaryReason}
        isPaidPlan={isPaidPlan}
        onClose={() => {
          setSummaryModalOpen(false);
          if (summaryReason === "ended") {
            // Reset to a fresh chat after manual end
            setMessages([welcomeMessage]);
            setActiveConversationId(null);
            loadConversations();
          }
        }}
      />
      <ChatTour
        steps={tourSteps}
        open={chatTour.open}
        onFinish={chatTour.finish}
      />
    </div>
  );
};

export default Chat;
