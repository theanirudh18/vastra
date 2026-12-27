import { ApiError, fetchBinsRequest, fetchMeRequest } from "@/services/api";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetchOnce(impl: typeof fetch) {
  globalThis.fetch = impl;
}

describe("API client", () => {
  it("attaches Bearer token and validates /user/me with Zod", async () => {
    let seenAuth = "";
    mockFetchOnce(async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      seenAuth = headers.Authorization;
      return new Response(
        JSON.stringify({
          success: true,
          profile: { id: 1, name: "Alice", email: "a@b.com", points: 20, donations: 2 },
          totalKg: 3.5,
          familiesHelped: 1,
          history: [],
          badges: [],
        }),
        { status: 200 }
      );
    });

    const data = await fetchMeRequest("abc.def.ghi");
    expect(seenAuth).toBe("Bearer abc.def.ghi");
    expect(data.profile.name).toBe("Alice");
    expect(data.totalKg).toBe(3.5);
  });

  it("preserves HTTP 401 so AuthContext knows to clear the stored token", async () => {
    mockFetchOnce(
      async () =>
        new Response(JSON.stringify({ error: "Invalid or expired token" }), { status: 401 })
    );

    await expect(fetchMeRequest("expired")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      isUnreachable: false,
    });
  });

  it("maps AbortError timeouts to a clear can't-reach-server ApiError", async () => {
    mockFetchOnce(async () => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    });

    await expect(fetchBinsRequest()).rejects.toMatchObject({
      name: "ApiError",
      isUnreachable: true,
      message: expect.stringContaining("Can't reach server"),
    });
  });

  it("throws a clear ApiError when response JSON fails Zod validation", async () => {
    mockFetchOnce(async () => new Response(JSON.stringify([{ bad: "shape" }]), { status: 200 }));

    let caught: unknown;
    try {
      await fetchBinsRequest();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).message).toContain("Unexpected response");
  });
});
