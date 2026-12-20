import { formatDate } from "@/i18n/dates";
import { useLocale, useT } from "@/i18n";
import type { Timeline } from "@/config/dashboard";

/**
 * A plan's timeline in words, in the chosen language. The start day is
 * written as dates are in that language: in English as before
 * ("Sep 1, 2026"), in Thai the Thai way ("1 ก.ย. 2569").
 */
export const useTimelineText = () => {
  const say = useT();
  const locale = useLocale();
  return (timeline: Timeline): string => {
    switch (timeline.key) {
      case "dashboard.timeline.week":
        return say(timeline.key, timeline.vars);
      case "dashboard.timeline.starts":
        return say(timeline.key, {
          date: formatDate(timeline.date, "date", locale),
        });
      default:
        return say(timeline.key);
    }
  };
};
