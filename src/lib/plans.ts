// Single source of truth for plan metadata. Keep limits in sync with
// the increment_message_usage() database RPC.

export type PlanId = "free" | "student" | "premium" | "pro";

export const PLAN_LIMITS: Record<PlanId, number> = {
  free: 0, // free is gated by 25-min timer, not message count
  student: 200,
  premium: 500,
  pro: 1000,
};

export const PLAN_META: Record<PlanId, { label: string; tagline: string; price: string; features: string[]; highlight?: boolean; emoji?: string }> = {
  free: {
    label: "Free",
    tagline: "Try MindEase",
    price: "$0",
    features: ["Basic chat support", "25 minutes of conversation total", "Mood tracking"],
  },
  student: {
    label: "Student",
    emoji: "🎓",
    tagline: "Built for students",
    price: "$2.99/mo",
    highlight: true,
    features: [
      "Affordable mental support",
      "Up to 200 messages per month",
      "Memory across sessions",
      "Basic emotional insights",
      "Requires verified student email",
    ],
  },
  premium: {
    label: "Premium",
    tagline: "Understand yourself over time",
    price: "$9.99/mo",
    features: [
      "Everything in Student",
      "Up to 500 messages per month",
      "Emotional timeline",
      "Session summaries",
      "Deeper insights",
    ],
  },
  pro: {
    label: "Pro",
    tagline: "Your personal mental space",
    price: "$19.99/mo",
    features: [
      "Everything in Premium",
      "Up to 1000 messages per month",
      "Advanced pattern analysis",
      "Stronger personalization",
      "Extended conversations",
    ],
  },
};
