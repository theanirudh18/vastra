const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_CODE_RE = /^\d{6}$/;

export const RESET_CODE_LENGTH = 6;
export const RESET_RESEND_COOLDOWN_SECONDS = 60;

export function validateForgotPasswordEmail(
  rawEmail: string
): { ok: true; email: string } | { ok: false; error: string } {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email) || email.length > 120) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  return { ok: true, email };
}

export function validateResetPasswordInput(input: {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}): { ok: true; email: string; code: string; newPassword: string } | { ok: false; error: string } {
  const emailCheck = validateForgotPasswordEmail(input.email);
  if (!emailCheck.ok) return emailCheck;

  const code = input.code.trim();
  if (!RESET_CODE_RE.test(code)) {
    return { ok: false, error: "Enter the 6-digit code from your email." };
  }

  if (input.newPassword.length < 6) {
    return { ok: false, error: "New password must be at least 6 characters." };
  }
  if (input.newPassword.length > 128) {
    return { ok: false, error: "New password must be 128 characters or fewer." };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, error: "Passwords do not match." };
  }

  return {
    ok: true,
    email: emailCheck.email,
    code,
    newPassword: input.newPassword,
  };
}
