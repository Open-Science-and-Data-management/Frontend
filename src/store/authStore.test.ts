import { afterEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/store/authStore";
import { storageKey } from "@/store/persist";
import type { User } from "@/types/user";

const somchai = {
  user_id: "u-1",
  username: "somchai",
  title: "Dr.",
  name: "Somchai",
  surname: "Jaidee",
  role: "researcher",
  account_type: "institutional",
  email: "somchai@example.ac.th",
  phone: "+66 81 234 5678",
  orcid: "0000-0002-1825-0097",
  affiliation: { organization: "Example University" },
  address: "Bangkok",
  ai_token_limit: 100000,
  ai_token_used: 10,
} as unknown as User;

const stored = () =>
  JSON.parse(localStorage.getItem(storageKey("auth")) ?? "null")?.state;

afterEach(() => useAuthStore.setState({ userId: null, user: null }));

describe("what the browser keeps about the signed-in person (F13)", () => {
  it("keeps only what draws the header, never contact details or quota", () => {
    useAuthStore.setState({ userId: "u-1", user: somchai });
    const user = stored().user;
    expect(user).toMatchObject({ user_id: "u-1", name: "Somchai", role: "researcher" });
    for (const key of ["email", "phone", "orcid", "affiliation", "address", "ai_token_limit", "ai_token_used"])
      expect(user).not.toHaveProperty(key);
    // The live copy in memory is still whole.
    expect(useAuthStore.getState().user?.email).toBe("somchai@example.ac.th");
  });

  it("forgets the person on sign-out", () => {
    useAuthStore.setState({ userId: "u-1", user: somchai });
    useAuthStore.setState({ userId: null, user: null });
    expect(stored()).toEqual({ userId: null, user: null });
  });
});
