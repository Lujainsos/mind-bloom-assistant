export const journalPrompts: string[] = [
  "What's on your mind right now? Write freely without judgment.",
  "Describe a small moment today that brought you comfort.",
  "What's something you're proud of from this week?",
  "If your feelings could speak, what would they say?",
  "What do you need more of in your life right now?",
  "Write a kind letter to yourself.",
  "What boundaries would help you feel safer this week?",
  "Name three things you're grateful for, and why.",
  "What's draining your energy lately? What can you let go of?",
  "Describe how your body feels right now, head to toe.",
  "What's a worry you're carrying? Try writing it as a story.",
  "Who or what makes you feel most like yourself?",
  "What does rest look like for you today?",
  "Recall a time you handled something difficult. What strengths did you use?",
  "If today had a color or weather, what would it be?",
  "What's one tiny step you could take toward feeling better?",
  "Write about a person you appreciate — and why.",
  "What thought keeps repeating? Examine it gently.",
  "What would you do today if no one was watching?",
  "Describe your safe place — real or imagined.",
];

export function getDailyPrompt(seed?: string): string {
  const key = (seed || "") + new Date().toDateString();
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return journalPrompts[h % journalPrompts.length];
}