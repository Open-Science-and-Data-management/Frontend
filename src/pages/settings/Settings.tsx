import React from "react";
import { Helmet } from "react-helmet-async";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { useTheme } from "@/components/ui/ThemeProvider";
import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/store/projectStore";
import { useAuthStore, useCurrentUser } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { userProfileSchema } from "@/schemas/user";
import { authApi } from "@/api/authApi";
import { ApiError } from "@/api/http";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { errorText } from "@/api/errorText";
import {
  messages,
  messageText,
  useT,
  type Message,
  type MessageKey,
} from "@/i18n";

type ProfileField = "title" | "name" | "surname" | "email";

const PROFILE_FIELDS: {
  key: ProfileField;
  label: MessageKey;
  type?: string;
}[] = [
  { key: "title", label: "settings.field.title" },
  { key: "name", label: "settings.field.name" },
  { key: "surname", label: "settings.field.surname" },
  { key: "email", label: "settings.field.email", type: "email" },
];

/**
 * A profile check's message: the schema names it by key, put into words as
 * it shows; anything else (a check the app has no words for) as it is.
 */
const checkMessage = (message: string): Message =>
  Object.prototype.hasOwnProperty.call(messages, message)
    ? { key: message as MessageKey }
    : message;

const ProfileSection: React.FC = () => {
  // Whoever is signed in edits their own profile.
  const user = useCurrentUser();
  const updateUser = useProjectStore((s) => s.updateUser);
  const toast = useToastStore((s) => s.toast);
  const say = useT();

  const fromUser = () => ({
    title: user?.title ?? "",
    name: user?.name ?? "",
    surname: user?.surname ?? "",
    email: user?.email ?? "",
  });

  const [editing, setEditing] = React.useState(false);
  const [values, setValues] = React.useState(fromUser);
  // Messages, put into words as they show.
  const [errors, setErrors] = React.useState<
    Partial<Record<ProfileField, Message>>
  >({});

  const startEditing = () => {
    setValues(fromUser());
    setErrors({});
    setEditing(true);
  };

  const cancel = () => {
    setErrors({});
    setEditing(false);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = userProfileSchema.safeParse(values);
    if (!result.success) {
      const next: Partial<Record<ProfileField, Message>> = {};
      result.error.issues.forEach((issue) => {
        const key = issue.path[0] as ProfileField;
        next[key] ??= checkMessage(issue.message);
      });
      setErrors(next);
      return;
    }
    if (!user?.user_id) return;
    const patch = { ...result.data, title: result.data.title || undefined };

    // The server checks the email is free and answers with the saved user.
    const session = currentSession();
    try {
      const saved = await authApi.updateMe(patch);
      // Signed out, or someone else signed in, meanwhile: it was saved for
      // its owner, but isn't shown as whoever is signed in now (F-2).
      if (!isCurrentSession(session)) return;
      updateUser(user.user_id, saved);
      useAuthStore.getState().setUser(saved);
    } catch (err) {
      if (!isCurrentSession(session)) return;
      if (err instanceof ApiError && err.code === "email_taken")
        setErrors({ email: { key: "settings.emailTaken" } });
      else
        toast({
          title: { key: "settings.profileNotSaved" },
          description: err instanceof Error ? errorText(err).message : undefined,
          variant: "destructive",
        });
      return;
    }
    setErrors({});
    setEditing(false);
    toast({ title: { key: "settings.profileSaved" } });
  };

  if (!user) return null;

  const current = fromUser();

  return (
    <form
      onSubmit={save}
      noValidate
      className="space-y-4 rounded-lg border bg-card p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold">{say("settings.profile")}</h2>
        {!editing && (
          <Button type="button" variant="outline" onClick={startEditing}>
            {say("settings.editProfile")}
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PROFILE_FIELDS.map(({ key, label, type }) => (
          <div key={key}>
            {editing ? (
              <>
                <label
                  htmlFor={`settings-${key}`}
                  className="mb-1 block text-sm font-medium"
                >
                  {say(label)}
                </label>
                <Input
                  id={`settings-${key}`}
                  type={type}
                  value={values[key]}
                  aria-invalid={Boolean(errors[key])}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [key]: e.target.value }))
                  }
                />
                {errors[key] && (
                  <p className="mt-1 text-xs text-destructive">
                    {messageText(errors[key]!, say)}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="mb-1 text-sm font-medium">{say(label)}</p>
                <p className="text-sm text-muted-foreground">
                  {current[key] || say("settings.notSet")}
                </p>
              </>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <div className="flex gap-2">
          <Button type="submit">{say("settings.saveChanges")}</Button>
          <Button type="button" variant="outline" onClick={cancel}>
            {say("settings.cancel")}
          </Button>
        </div>
      )}
    </form>
  );
};

export const Settings: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const user = useCurrentUser();
  const say = useT();

  return (
    <>
      <Helmet>
        <title>{say("settings.pageTitle")}</title>
      </Helmet>

      <div className="max-w-2xl space-y-8">
        <h1 className="text-2xl font-bold tracking-tight">
          {say("settings.heading")}
        </h1>

        {/* Keyed so switching accounts never shows the last one's form. */}
        <ProfileSection key={user?.user_id} />

        <section className="space-y-4 rounded-lg border bg-card p-5">
          <h2 className="font-semibold">{say("settings.appearance")}</h2>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{say("settings.theme")}</p>
              <p className="text-xs text-muted-foreground">
                {say("settings.themeNote")}
              </p>
            </div>
            <Select
              aria-label={say("settings.theme")}
              className="w-32"
              value={theme}
              onChange={(e) =>
                setTheme(e.target.value as "light" | "dark" | "system")
              }
            >
              <option value="light">{say("settings.theme.light")}</option>
              <option value="dark">{say("settings.theme.dark")}</option>
              <option value="system">{say("settings.theme.system")}</option>
            </Select>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-5">
          <h2 className="font-semibold">{say("settings.notifications")}</h2>
          {/* The server sends no email yet and stores no preference for it;
              a working switch here would promise something that never comes. */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm">{say("settings.emailOnDecision")}</p>
              <p className="text-xs text-muted-foreground">
                {say("settings.emailOnDecisionNote")}
              </p>
            </div>
            <Toggle checked={false} disabled aria-label={say("settings.emailSwitch")} onCheckedChange={() => {}} />
          </div>
        </section>
      </div>
    </>
  );
};
