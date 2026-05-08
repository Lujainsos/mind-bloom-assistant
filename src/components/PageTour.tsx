import { ChatTour, type TourStep } from "@/components/ChatTour";
import { usePageTour } from "@/hooks/usePageTour";

/**
 * Mounts a one-time per-account spotlight tutorial for a page.
 * Completion is persisted server-side (profiles.tours_completed) so it stays
 * skipped across devices.
 */
export const PageTour = ({
  id,
  steps,
  delayMs,
  enabled,
}: {
  id: string;
  steps: TourStep[];
  delayMs?: number;
  enabled?: boolean;
}) => {
  const { open, finish } = usePageTour(id, { delayMs, enabled });
  return <ChatTour steps={steps} open={open} onFinish={finish} />;
};