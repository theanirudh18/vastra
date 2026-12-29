import { validateApiBaseUrl } from "@/config/env";

describe("validateApiBaseUrl", () => {
  it("accepts local HTTP URLs when requireHttps is false", () => {
    expect(validateApiBaseUrl("http://192.168.1.3:5001/api/")).toEqual({
      ok: true,
      url: "http://192.168.1.3:5001/api",
    });
  });

  it("rejects missing, placeholder, HTTP, and local URLs when requireHttps is true", () => {
    expect(validateApiBaseUrl("", { requireHttps: true }).ok).toBe(false);
    expect(
      validateApiBaseUrl("https://YOUR-RENDER-SERVICE.onrender.com/api", { requireHttps: true }).ok
    ).toBe(false);
    expect(
      validateApiBaseUrl("http://vastra-api.onrender.com/api", { requireHttps: true }).ok
    ).toBe(false);
    expect(validateApiBaseUrl("https://localhost:5001/api", { requireHttps: true }).ok).toBe(false);
    expect(validateApiBaseUrl("https://192.168.1.5:5001/api", { requireHttps: true }).ok).toBe(
      false
    );
  });

  it("accepts a valid deployed HTTPS URL when requireHttps is true", () => {
    expect(
      validateApiBaseUrl("https://vastra-api.onrender.com/api/", { requireHttps: true })
    ).toEqual({
      ok: true,
      url: "https://vastra-api.onrender.com/api",
    });
  });
});
