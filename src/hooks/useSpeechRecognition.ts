import { useState, useRef, useCallback } from "react";

type SpeechRecognitionEvent = Event & {
  results: SpeechRecognitionResultList;
  resultIndex: number;
};

type Options = {
  onFinal?: (text: string) => void;
  onInterim?: (text: string) => void;
  onError?: (error: string, event?: Event) => void;
  continuous?: boolean;
  lang?: string;
};

export function useSpeechRecognition(
  onResultOrOptions: ((text: string) => void) | Options,
  maybeOptions?: Options,
) {
  const opts: Options =
    typeof onResultOrOptions === "function"
      ? { onFinal: onResultOrOptions, ...(maybeOptions || {}) }
      : onResultOrOptions;

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const isSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const start = useCallback(() => {
    if (!isSupported || isListening) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    const recognition = new SpeechRecognition();
    recognition.lang = opts.lang || "en-US";
    recognition.interimResults = !!opts.onInterim;
    recognition.continuous = !!opts.continuous;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const t = res[0]?.transcript || "";
        if (res.isFinal) finalText += t;
        else interimText += t;
      }
      if (finalText && opts.onFinal) opts.onFinal(finalText.trim());
      if (interimText && opts.onInterim) opts.onInterim(interimText.trim());
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event: Event & { error?: string }) => {
      setIsListening(false);
      opts.onError?.(event.error || "speech-recognition-error", event);
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch (error) {
      setIsListening(false);
      opts.onError?.(error instanceof Error ? error.message : "speech-recognition-start-failed");
    }
  }, [isSupported, isListening, opts]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  return { isListening, isSupported, start, stop, toggle: isListening ? stop : start };
}
