const memberSinceFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  month: "short",
  year: "numeric",
});

export function formatMemberSince(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return `Member since ${memberSinceFormatter.format(date)}`;
}

export function validateChangePasswordInput(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): { ok: true; currentPassword: string; newPassword: string } | { ok: false; error: string } {
  if (!input.currentPassword || !input.newPassword || !input.confirmPassword) {
    return { ok: false, error: "Please fill in all password fields." };
  }
  if (input.newPassword.length < 6) {
    return { ok: false, error: "New password must be at least 6 characters." };
  }
  if (input.newPassword.length > 128) {
    return { ok: false, error: "New password must be 128 characters or fewer." };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, error: "New passwords do not match." };
  }
  if (input.newPassword === input.currentPassword) {
    return { ok: false, error: "New password must be different from your current password." };
  }
  return {
    ok: true,
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  };
}
