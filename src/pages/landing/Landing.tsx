import React from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  FaqList,
  HowItWorksSteps,
  WhatToPrepare,
} from "@/components/onboarding/HowItWorks";
import { useCurrentUser } from "@/store/authStore";
import { homePathFor } from "@/config/roles";
import { Logo } from "@/components/ui/logo";
import { useT, type MessageKey } from "@/i18n";

/** Who the app is for — the two sides a visitor might be on. */
const AUDIENCES: {
  icon: typeof Users;
  title: MessageKey;
  description: MessageKey;
}[] = [
  {
    icon: Users,
    title: "landing.forResearchers",
    description: "landing.forResearchersBody",
  },
  {
    icon: ShieldCheck,
    title: "landing.forCommittee",
    description: "landing.forCommitteeBody",
  },
];

/**
 * The public front door: what DMP-Researcher is and how it works, for someone
 * who hasn't used it before. Shown at "/" when nobody is signed in, and at
 * "/welcome" for anyone.
 */
export const Landing: React.FC = () => {
  const user = useCurrentUser();
  const say = useT();
  // Already signed in (they came via /welcome): the button goes back in.
  const start = user
    ? { to: homePathFor(user.role), label: say("landing.toDashboard") }
    : { to: "/register", label: say("landing.createAccount") };

  return (
    <>
      <Helmet>
        <title>{say("landing.pageTitle")}</title>
      </Helmet>

      <div className="flex min-h-dvh flex-col bg-background">
        <header className="sticky top-0 z-40 border-b bg-background">
          <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
            <Link to="/" aria-label={say("landing.home")}>
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              {user ? (
                <Button size="sm" variant="outline" asChild>
                  <Link to={start.to}>{say("landing.openApp")}</Link>
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="ghost" asChild>
                    <Link to="/login">{say("landing.signIn")}</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/register">{say("landing.signUp")}</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 space-y-14 px-6 py-12">
          <section className="space-y-5 text-center">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {say("welcome.heading")}
            </h1>
            <p className="mx-auto max-w-xl text-muted-foreground">
              {say("welcome.body")}
            </p>
            <Button size="lg" asChild>
              <Link to={start.to}>
                {start.label}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </section>

          <section className="space-y-4">
            <h2 className="text-center text-lg font-semibold">
              {say("landing.howItWorks")}
            </h2>
            <HowItWorksSteps />
            <WhatToPrepare />
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            {AUDIENCES.map((audience) => (
              <div
                key={audience.title}
                className="rounded-lg border bg-card p-5"
              >
                <audience.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-3 font-semibold">{say(audience.title)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {say(audience.description)}
                </p>
              </div>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-center text-lg font-semibold">
              {say("landing.faq")}
            </h2>
            <FaqList />
          </section>
        </main>

        <footer className="border-t py-4">
          <p className="text-center text-sm text-muted-foreground">
            © {new Date().getFullYear()} DMP-Researcher ·{" "}
            {say("landing.license")}
          </p>
        </footer>
      </div>
    </>
  );
};
