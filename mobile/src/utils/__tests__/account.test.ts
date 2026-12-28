import { formatMemberSince, validateChangePasswordInput } from "@/utils/account";

describe("account helpers", () => {
  it("formats member since date in Asia/Kolkata", () => {
    expect(formatMemberSince("2026-11-30T18:30:00.000Z")).toBe("Member since Dec 2026");
    expect(formatMemberSince("2026-11-30T18:29:59.000Z")).toBe("Member since Nov 2026");
    expect(formatMemberSince("")).toBeNull();
    expect(formatMemberSince("invalid")).toBeNull();
    expect(formatMemberSince(undefined)).toBeNull();
  });

  it("validates change password input", () => {
    expect(
      validateChangePasswordInput({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!",
        confirmPassword: "NewPassword2!",
      })
    ).toEqual({
      ok: true,
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword2!",
    });

    expect(
      validateChangePasswordInput({
        currentPassword: "",
        newPassword: "NewPassword2!",
        confirmPassword: "NewPassword2!",
      }).ok
    ).toBe(false);

    expect(
      validateChangePasswordInput({
        currentPassword: "OldPassword1!",
        newPassword: "short",
        confirmPassword: "short",
      }).ok
    ).toBe(false);

    expect(
      validateChangePasswordInput({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!",
        confirmPassword: "DifferentPassword!",
      }).ok
    ).toBe(false);

    expect(
      validateChangePasswordInput({
        currentPassword: "SamePassword1!",
        newPassword: "SamePassword1!",
        confirmPassword: "SamePassword1!",
      }).ok
    ).toBe(false);
  });
});
