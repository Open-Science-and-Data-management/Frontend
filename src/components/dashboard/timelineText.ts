import { format } from "date-fns";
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
          date:
            locale === "th"
              ? new Intl.DateTimeFormat("th-TH", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }).format(timeline.date)
              : format(timeline.date, "MMM d, yyyy"),
        });
      default:
        return say(timeline.key);
    }
  };
};
