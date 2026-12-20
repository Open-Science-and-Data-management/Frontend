import React from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { FaqList, HowItWorksSteps } from "@/components/onboarding/HowItWorks";
import { useT } from "@/i18n";

export const HelpGuide: React.FC = () => {
  const say = useT();
  return (
    <>
      <Helmet>
        <title>{say("help.pageTitle")}</title>
      </Helmet>

      <div className="mx-auto max-w-2xl space-y-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {say("nav.help")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {say("help.newHere")}{" "}
            <Link
              to="/welcome"
              className="text-primary underline-offset-4 hover:underline"
            >
              {say("help.welcomeLink")}
            </Link>{" "}
            {say("help.forOverview")}
          </p>
        </div>

        <section>
          <h2 className="mb-3 font-semibold">{say("landing.howItWorks")}</h2>
          <HowItWorksSteps compact />
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">{say("landing.faq")}</h2>
          <FaqList />
        </section>
      </div>
    </>
  );
};
