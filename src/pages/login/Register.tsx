import React from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { Building2, CheckCircle2, User, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AuthField,
  AuthLayout,
  PasswordInput,
} from "@/components/auth/AuthLayout";
import { registrationSchema } from "@/schemas/user";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";
import { authApi } from "@/api/authApi";
import {
  messages,
  useLocaleStore,
  useT,
  type Message,
  type MessageKey,
} from "@/i18n";

type AccountType = "institutional" | "citizen";

const ACCOUNT_TYPES: {
  value: AccountType;
  icon: typeof Building2;
  title: MessageKey;
  /** Its Thai name, under the English one; in Thai the title says it. */
  thai: string;
  description: MessageKey;
}[] = [
  {
    value: "institutional",
    icon: Building2,
    title: "auth.register.institutional",
    thai: "มีสังกัด",
    description: "auth.register.institutionalNote",
  },
  {
    value: "citizen",
    icon: User,
    title: "auth.register.citizen",
    thai: "ไม่มีสังกัด",
    description: "auth.register.citizenNote",
  },
];

/** Titles: the value sent is the same in every language; only its words change. */
const TITLES: { value: string; label: MessageKey }[] = [
  { value: "Mr.", label: "auth.register.title.mr" },
  { value: "Ms.", label: "auth.register.title.ms" },
  { value: "Mrs.", label: "auth.register.title.mrs" },
  { value: "Dr.", label: "auth.register.title.dr" },
  { value: "Asst. Prof.", label: "auth.register.title.asstProf" },
  { value: "Assoc. Prof.", label: "auth.register.title.assocProf" },
  { value: "Prof.", label: "auth.register.title.prof" },
];

/**
 * A sign-up check's message: the schema names it by key, put into words as
 * it shows; anything else (a check the app has no words for) as it is.
 */
const checkMessage = (message: string): Message =>
  Object.prototype.hasOwnProperty.call(messages, message)
    ? { key: message as MessageKey }
    : message;

const EMPTY = {
  title: "",
  name: "",
  surname: "",
  email: "",
  phone: "",
  orcid: "",
  organization: "",
  department: "",
  position: "",
  address: "",
  username: "",
  password: "",
  confirm_password: "",
};
type TextField = keyof typeof EMPTY;

/** A heading for each part of the form, numbered like the steps they are. */
const Step: React.FC<{
  n: number;
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ n, title, description, children }) => (
  <section className="space-y-4 rounded-lg border bg-card p-6">
    <div className="flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
        {n}
      </span>
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
    </div>
    {children}
  </section>
);

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const register = useAuthStore((s) => s.register);
  const toast = useToastStore((s) => s.toast);
  const say = useT();
  const locale = useLocaleStore((s) => s.locale);

  const [accountType, setAccountType] =
    React.useState<AccountType>("institutional");
  const [values, setValues] = React.useState(EMPTY);
  // The form's own checks and the store's reason are both messages, which
  // the field puts into words as it shows.
  const [errors, setErrors] = React.useState<Partial<Record<string, Message>>>(
    {},
  );
  const [submitting, setSubmitting] = React.useState(false);

  const institutional = accountType === "institutional";

  /** Props for a text input bound to `key`, clearing its error as it changes. */
  const bind = (key: TextField) => ({
    value: values[key],
    invalid: Boolean(errors[key]),
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      setValues((v) => ({ ...v, [key]: e.target.value }));
      if (errors[key]) setErrors((err) => ({ ...err, [key]: undefined }));
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = registrationSchema.safeParse({
      ...values,
      account_type: accountType,
    });

    if (!parsed.success) {
      const next: Record<string, Message> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0]);
        next[key] ??= checkMessage(issue.message);
      });
      setErrors(next);
      // Take the person to the first thing that needs fixing.
      const first = Object.keys(next)[0];
      document.getElementById(`reg-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    const result = await register(parsed.data);
    setSubmitting(false);
    if (!result.ok) {
      setErrors({ [result.field ?? "username"]: result.error });
      document.getElementById(`reg-${result.field ?? "username"}`)?.focus();
      return;
    }

    toast({
      title: {
        key: "auth.register.welcomeTitle",
        vars: { name: parsed.data.name },
      },
      description: { key: "auth.register.welcomeBody" },
    });
    navigate("/", { replace: true });
  };

  return (
    <>
      <Helmet>
        <title>{say("auth.register.pageTitle")}</title>
      </Helmet>

      <AuthLayout width="lg">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            {say("auth.register.heading")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {say("auth.register.intro")}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Step
            n={1}
            title={say("auth.register.accountType")}
            description={say("auth.register.accountTypeNote")}
          >
            <div
              role="radiogroup"
              aria-label={say("auth.register.accountType")}
              className="grid gap-3 sm:grid-cols-2"
            >
              {ACCOUNT_TYPES.map((type) => {
                const selected = type.value === accountType;
                return (
                  <button
                    key={type.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setAccountType(type.value)}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary ring-1 ring-primary"
                        : "hover:border-primary/50",
                    )}
                  >
                    <type.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {say(type.title)}
                      </span>
                      {locale === "en" && (
                        <span className="block text-xs text-muted-foreground">
                          {type.thai}
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {say(type.description)}
                      </span>
                    </span>
                    {selected && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </Step>

          <Step n={2} title={say("auth.register.personal")}>
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
              <AuthField
                id="reg-title"
                label={say("auth.register.title")}
                optional
              >
                {(field) => (
                  <Select {...field} {...bind("title")}>
                    <option value="">{say("auth.register.noTitle")}</option>
                    {TITLES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {say(t.label)}
                      </option>
                    ))}
                  </Select>
                )}
              </AuthField>
              <AuthField
                id="reg-name"
                label={say("auth.register.firstName")}
                error={errors.name}
              >
                {(field) => (
                  <Input
                    {...field}
                    {...bind("name")}
                    autoComplete="given-name"
                  />
                )}
              </AuthField>
              <AuthField
                id="reg-surname"
                label={say("auth.register.lastName")}
                error={errors.surname}
              >
                {(field) => (
                  <Input
                    {...field}
                    {...bind("surname")}
                    autoComplete="family-name"
                  />
                )}
              </AuthField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <AuthField
                id="reg-email"
                label={say("auth.register.email")}
                error={errors.email}
              >
                {(field) => (
                  <Input
                    {...field}
                    {...bind("email")}
                    type="email"
                    autoComplete="email"
                  />
                )}
              </AuthField>
              <AuthField
                id="reg-phone"
                label={say("auth.register.phone")}
                optional
                error={errors.phone}
              >
                {(field) => (
                  <Input
                    {...field}
                    {...bind("phone")}
                    type="tel"
                    autoComplete="tel"
                    placeholder={say("auth.register.phoneExample")}
                  />
                )}
              </AuthField>
            </div>
            <AuthField
              id="reg-orcid"
              label={say("auth.register.orcid")}
              optional
              error={errors.orcid}
              hint={say("auth.register.orcidHint")}
            >
              {(field) => (
                <Input
                  {...field}
                  {...bind("orcid")}
                  placeholder="0000-0002-1825-0097"
                />
              )}
            </AuthField>
          </Step>

          {institutional ? (
            <Step
              n={3}
              title={say("auth.register.affiliation")}
              description={say("auth.register.affiliationNote")}
            >
              <AuthField
                id="reg-organization"
                label={say("auth.register.organisation")}
                error={errors.organization}
              >
                {(field) => (
                  <Input
                    {...field}
                    {...bind("organization")}
                    autoComplete="organization"
                    placeholder={say("auth.register.organisationExample")}
                  />
                )}
              </AuthField>
              <div className="grid gap-4 sm:grid-cols-2">
                <AuthField
                  id="reg-department"
                  label={say("auth.register.department")}
                  optional
                >
                  {(field) => (
                    <Input
                      {...field}
                      {...bind("department")}
                      placeholder={say("auth.register.departmentExample")}
                    />
                  )}
                </AuthField>
                <AuthField
                  id="reg-position"
                  label={say("auth.register.position")}
                  optional
                >
                  {(field) => (
                    <Input
                      {...field}
                      {...bind("position")}
                      autoComplete="organization-title"
                      placeholder={say("auth.register.positionExample")}
                    />
                  )}
                </AuthField>
              </div>
            </Step>
          ) : (
            <Step
              n={3}
              title={say("auth.register.address")}
              description={say("auth.register.addressNote")}
            >
              <AuthField
                id="reg-address"
                label={say("auth.register.addressField")}
                optional
                hint={say("auth.register.addressHint")}
              >
                {(field) => (
                  <Textarea
                    {...field}
                    {...bind("address")}
                    rows={2}
                    autoComplete="street-address"
                  />
                )}
              </AuthField>
            </Step>
          )}

          <Step n={4} title={say("auth.register.signIn")}>
            <AuthField
              id="reg-username"
              label={say("auth.username")}
              error={errors.username}
              hint={say("auth.register.usernameHint")}
            >
              {(field) => (
                <Input
                  {...field}
                  {...bind("username")}
                  autoComplete="username"
                  autoCapitalize="none"
                  onBlur={async () => {
                    const wanted = values.username.trim();
                    if (!wanted) return;
                    // A hint only; the server checks again on sign-up.
                    const available = await authApi
                      .isUsernameAvailable(wanted)
                      .catch(() => true);
                    if (!available)
                      setErrors((err) => ({
                        ...err,
                        username: { key: "auth.usernameTaken" },
                      }));
                  }}
                />
              )}
            </AuthField>
            <div className="grid gap-4 sm:grid-cols-2">
              <AuthField
                id="reg-password"
                label={say("auth.password")}
                error={errors.password}
                hint={say("auth.register.passwordHint")}
              >
                {(field) => (
                  <PasswordInput
                    {...field}
                    {...bind("password")}
                    autoComplete="new-password"
                  />
                )}
              </AuthField>
              <AuthField
                id="reg-confirm_password"
                label={say("auth.register.confirmPassword")}
                error={errors.confirm_password}
              >
                {(field) => (
                  <PasswordInput
                    {...field}
                    {...bind("confirm_password")}
                    autoComplete="new-password"
                  />
                )}
              </AuthField>
            </div>
          </Step>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            isLoading={submitting}
          >
            {!submitting && <UserPlus className="mr-2 h-4 w-4" />}
            {say("auth.register.submit")}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {say("auth.register.haveAccount")}{" "}
          <Link
            to="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {say("auth.register.signInLink")}
          </Link>
        </p>
      </AuthLayout>
    </>
  );
};
