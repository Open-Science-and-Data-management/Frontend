import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale, useLocaleStore, useT } from "@/i18n";

/** Switches between Thai and English; shows the language now in use. */
export function LanguageToggle() {
  const locale = useLocale();
  const setLocale = useLocaleStore((s) => s.setLocale);
  const tr = useT();
  const next = locale === "th" ? "en" : "th";

  return (
    <Button
      variant="ghost"
      size="sm"
      className="gap-1.5 px-2"
      aria-label={tr("nav.language")}
      title={tr("nav.language")}
      onClick={() => setLocale(next)}
    >
      <Languages className="h-4 w-4" aria-hidden="true" />
      <span className="text-xs font-semibold">{locale === "th" ? "ไทย" : "EN"}</span>
    </Button>
  );
}
