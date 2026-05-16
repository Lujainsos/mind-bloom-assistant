import { useEffect, useState } from "react";
import { FlaskConical, X, ExternalLink } from "lucide-react";

const FEEDBACK_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdTM4gv_1HmZQuhrZu9GWqvhYhFmNNbjqgwba9Kl4QvCuQbqQ/viewform?usp=preview";
const STORAGE_KEY = "betaNoticeDismissed_v1";

const BetaNotice = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  return (
    <div className="relative glass-card border border-primary/30 bg-primary/5 rounded-xl p-4 mb-6 flex items-start gap-3">
      <FlaskConical className="h-5 w-5 text-primary mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground">Beta Testing Notice</p>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          This system is currently in the testing and evaluation phase as part of our graduation project.
          We welcome suggestions, bug reports, and feedback to improve performance and usability.
        </p>
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 mt-2 text-xs font-semibold text-primary hover:underline"
        >
          Share feedback <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default BetaNotice;