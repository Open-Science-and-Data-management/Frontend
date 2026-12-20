import React from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, LogIn } from "lucide-react";
import { messageText, useT, type Message } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AuthField,
  AuthLayout,
  PasswordInput,
} from "@/components/auth/AuthLayout";
import {
  useAuthStore,
} from "@/store/authStore";

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const signIn = useAuthStore((s) => s.signIn);

  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  // The store's reason is a message, put into words as it shows.
  const [error, setError] = React.useState<Message>();
  const say = useT();
  const [submitting, setSubmitting] = React.useState(false);

  // Back to wherever the guard turned them away from.
  const from =
    (location.state as { from?: { pathname: string } } | null)?.from
      ?.pathname ?? "/";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError({ key: "auth.login.missing" });
      return;
    }
    setSubmitting(true);
    const result = await signIn(username, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setPassword("");
      return;
    }
    navigate(["/login", "/register"].includes(from) ? "/" : from, {
      replace: true,
    });
  };

  return (
    <>
      <Helmet>
        <title>{say("auth.login.pageTitle")}</title>
      </Helmet>

      <AuthLayout>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            {say("auth.login.heading")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {say("auth.login.welcome")}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-lg border bg-card p-6"
        >
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {messageText(error, say)}
            </p>
          )}

          <AuthField id="login-username" label={say("auth.username")}>
            {(field) => (
              <Input
                {...field}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(undefined);
                }}
              />
            )}
          </AuthField>

          <AuthField id="login-password" label={say("auth.password")}>
            {(field) => (
              <PasswordInput
                {...field}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(undefined);
                }}
              />
            )}
          </AuthField>

          <Button type="submit" className="w-full" isLoading={submitting}>
            {!submitting && <LogIn className="mr-2 h-4 w-4" />}
            {say("auth.login.submit")}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {say("auth.login.noAccount")}{" "}
          <Link
            to="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {say("auth.login.signUp")}
          </Link>
        </p>

        <p className="text-center text-xs">
          <Link
            to="/"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {say("auth.login.howItWorks")}
          </Link>
        </p>
      </AuthLayout>
    </>
  );
};
