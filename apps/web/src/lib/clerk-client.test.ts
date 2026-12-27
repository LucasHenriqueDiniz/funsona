import { expect, test } from "vitest";
import { clerkErrorMessage } from "./clerk-client";

const said = (code: string, paramName?: string) =>
  clerkErrorMessage({ errors: [{ code, message: "is invalid", longMessage: "This is not a valid parameter.", meta: { paramName } }] }, "Tente de novo.");

test("says what is wrong with the email, the password and the code", () => {
  expect(said("form_identifier_exists", "email_address")).toContain("Já existe uma conta com esse email");
  expect(said("form_param_format_invalid", "email_address")).toContain("Esse email não parece certo");
  expect(said("form_password_pwned", "password")).toContain("vazamentos");
  expect(said("form_password_not_strong_enough", "password")).toContain("fácil de adivinhar");
  expect(said("form_code_incorrect", "code")).toContain("Código incorreto");
  expect(said("verification_expired", "code")).toContain("venceu");
});

test("never shows Clerk's own text, which is in English", () => {
  expect(said("form_param_unknown", "username")).toBe("Tente de novo.");
  expect(said("form_param_format_invalid", "first_name")).toBe("Tente de novo.");
  expect(clerkErrorMessage(new Error("Failed to fetch"), "Tente de novo.")).toBe("Tente de novo.");
  expect(clerkErrorMessage({ errors: [] }, "Tente de novo.")).toBe("Tente de novo.");
});
