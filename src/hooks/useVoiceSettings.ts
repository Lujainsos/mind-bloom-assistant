import { useEffect, useState, useCallback } from "react";

export type AutoSendMode = "off" | "delay" | "confirm";

export type VoiceSettings = {
  lang: string;
  autoSend: AutoSendMode;
  delayMs: number;
  memoryOptIn: boolean;
};

const KEY = "mindease_voice_settings_v1";

const DEFAULTS: VoiceSettings = {
  lang: typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US",
  autoSend: "delay",
  delayMs: 1500,
  memoryOptIn: true,
};

export const SUPPORTED_LANGS: { code: string; label: string }[] = [
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
  { code: "tr-TR", label: "Türkçe" },
  { code: "es-ES", label: "Español" },
  { code: "fr-FR", label: "Français" },
  { code: "de-DE", label: "Deutsch" },
  { code: "it-IT", label: "Italiano" },
  { code: "pt-BR", label: "Português (BR)" },
  { code: "ar-SA", label: "العربية" },
  { code: "ru-RU", label: "Русский" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "ja-JP", label: "日本語" },
  { code: "ko-KR", label: "한국어" },
  { code: "zh-CN", label: "中文 (简体)" },
];

function load(): VoiceSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

// Module-level pub/sub so updates from one component (e.g., ChatSettings)
// are picked up by other hook instances in the SAME tab. The native
// "storage" event only fires across tabs, so we need our own channel.
const listeners = new Set<(s: VoiceSettings) => void>();
const EVENT = "mindease:voice-settings-changed";

export function useVoiceSettings() {
  const [settings, setSettings] = useState<VoiceSettings>(() => load());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setSettings(load());
    };
    const onLocal = () => setSettings(load());
    listeners.add(setSettings);
    window.addEventListener(EVENT, onLocal);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(setSettings);
      window.removeEventListener(EVENT, onLocal);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((patch: Partial<VoiceSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* noop */ }
      // Notify other hook instances in this tab.
      listeners.forEach(fn => { if (fn !== setSettings) fn(next); });
      try { window.dispatchEvent(new Event(EVENT)); } catch { /* noop */ }
      return next;
    });
  }, []);

  return { settings, update };
}