import { validateForgotPasswordEmail, validateResetPasswordInput } from "@/utils/passwordReset";

describe("passwordReset validation helpers", () => {
  it("normalizes and validates emails", () => {
    expect(validateForgotPasswordEmail("  User@Example.COM ")).toEqual({
      ok: true,
      email: "user@example.com",
    });
    expect(validateForgotPasswordEmail("").ok).toBe(false);
    expect(validateForgotPasswordEmail("not-an-email").ok).toBe(false);
  });

  it("validates 6-digit reset code and matching password", () => {
    expect(
      validateResetPasswordInput({
        email: "user@example.com",
        code: "123456",
        newPassword: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      })
    ).toEqual({
      ok: true,
      email: "user@example.com",
      code: "123456",
      newPassword: "NewPassword1!",
    });

    expect(
      validateResetPasswordInput({
        email: "user@example.com",
        code: "12345",
        newPassword: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }).ok
    ).toBe(false);

    expect(
      validateResetPasswordInput({
        email: "user@example.com",
        code: "12345a",
        newPassword: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }).ok
    ).toBe(false);

    expect(
      validateResetPasswordInput({
        email: "user@example.com",
        code: "123456",
        newPassword: "short",
        confirmPassword: "short",
      }).ok
    ).toBe(false);

    expect(
      validateResetPasswordInput({
        email: "user@example.com",
        code: "123456",
        newPassword: "Password1!",
        confirmPassword: "Password2!",
      }).ok
    ).toBe(false);
  });
});
