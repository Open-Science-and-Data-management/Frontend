import { z } from "zod";
import { AccountType } from "../shared/enums";
// The same ORCID format a plan contributor is held to.
import { ORCID } from "../contributor/contributor.schema";

const USERNAME = /^[a-z0-9._-]+$/;
const PHONE = /^\+?[\d\s-]{9,15}$/;

const optionalText = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .optional();

/**
 * What a new researcher fills in to sign up. Institutional researchers must
 * name their organisation (สังกัด) — that's what makes their plans the
 * committee's to approve. Citizen researchers have no affiliation to give.
 *
 * Each check's message is a message key (auth.check.*), not words: the
 * sign-up form puts it into words in the chosen language as it shows.
 */
export const registrationSchema = z
  .object({
    account_type: AccountType,
    title: optionalText,
    name: z.string().trim().min(1, "auth.check.nameRequired"),
    surname: z.string().trim().min(1, "auth.check.surnameRequired"),
    email: z.string().trim().email("auth.check.email"),
    phone: z
      .string()
      .trim()
      .refine((v) => !v || PHONE.test(v), "auth.check.phone")
      .transform((v) => v || undefined)
      .optional(),
    orcid: z
      .string()
      .trim()
      .refine((v) => !v || ORCID.test(v), "auth.check.orcid")
      .transform((v) => v || undefined)
      .optional(),

    organization: optionalText,
    department: optionalText,
    position: optionalText,
    address: optionalText,

    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "auth.check.usernameMin")
      .max(30, "auth.check.usernameMax")
      .regex(USERNAME, "auth.check.usernameChars"),
    password: z
      .string()
      .min(8, "auth.check.passwordMin")
      .regex(/[A-Za-z]/, "auth.check.passwordLetter")
      .regex(/\d/, "auth.check.passwordNumber"),
    confirm_password: z.string(),
  })
  .superRefine((form, ctx) => {
    if (form.password !== form.confirm_password)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirm_password"],
        message: "auth.check.passwordsDiffer",
      });

    if (form.account_type === "institutional") {
      if (!form.organization)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["organization"],
          message: "auth.check.organisationRequired",
        });
    }
  });

export type RegistrationInput = z.input<typeof registrationSchema>;
export type Registration = z.output<typeof registrationSchema>;
