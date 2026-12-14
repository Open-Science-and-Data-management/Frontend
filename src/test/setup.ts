import { beforeEach } from "vitest";
import { useLocaleStore } from "@/i18n";

// The app opens in Thai, but its tests read English text. A test about the
// Thai side sets the language itself.
beforeEach(() => useLocaleStore.setState({ locale: "en" }));
