import {
  ApiError,
  fetchBinsRequest,
  fetchImpactRequest,
  fetchLeaderboardRequest,
  fetchMeRequest,
  submitScanRequest,
  updateProfileRequest,
} from "@/services/api";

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

  it("submits /scan with Bearer token and validates newBadges", async () => {
    let seenAuth = "";
    let seenBody = "";
    mockFetchOnce(async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      seenAuth = headers.Authorization;
      seenBody = String(init?.body ?? "");
      return new Response(
        JSON.stringify({
          success: true,
          awardedPoints: 30,
          totalKg: 5.5,
          newBadges: [
            {
              key: "helper",
              name: "Helper",
              description: "Donated at least 5 kg of clothes",
              icon: "🔵",
              min_kg: 5,
            },
          ],
        }),
        { status: 200 }
      );
    });

    const res = await submitScanRequest("tok-123", { binCode: "BIN01", items: 3, kg: 2.5 });
    expect(seenAuth).toBe("Bearer tok-123");
    expect(JSON.parse(seenBody)).toEqual({ binCode: "BIN01", items: 3, kg: 2.5 });
    expect(res.awardedPoints).toBe(30);
    expect(res.newBadges[0].key).toBe("helper");
  });

  it("surfaces cooldown reason and retryAfterSeconds on HTTP 429", async () => {
    mockFetchOnce(
      async () =>
        new Response(
          JSON.stringify({
            error: "Cooldown active for this bin.",
            reason: "cooldown",
            retryAfterSeconds: 1800,
          }),
          { status: 429, headers: { "Retry-After": "1800" } }
        )
    );

    await expect(
      submitScanRequest("tok-123", { binCode: "BIN01", items: 1, kg: 1 })
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 429,
      reason: "cooldown",
      retryAfterSeconds: 1800,
    });
  });

  it("updates profile with Bearer token and surfaces 409 duplicate email", async () => {
    mockFetchOnce(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            profile: {
              id: 1,
              name: "New Name",
              email: "new@example.com",
              points: 10,
              donations: 1,
            },
          }),
          { status: 200 }
        )
    );
    const updated = await updateProfileRequest("tok-123", {
      name: "New Name",
      email: "new@example.com",
    });
    expect(updated.profile.name).toBe("New Name");

    mockFetchOnce(
      async () =>
        new Response(JSON.stringify({ error: "Email already registered" }), { status: 409 })
    );
    await expect(
      updateProfileRequest("tok-123", { name: "New Name", email: "dup@example.com" })
    ).rejects.toMatchObject({ status: 409 });
  });

  it("fetches leaderboard and global impact with Zod validation", async () => {
    mockFetchOnce(
      async () =>
        new Response(JSON.stringify([{ id: 1, name: "Alice", total_kg: "5.25" }]), { status: 200 })
    );
    const leaders = await fetchLeaderboardRequest();
    expect(leaders).toEqual([{ id: 1, name: "Alice", total_kg: 5.25 }]);

    mockFetchOnce(
      async () =>
        new Response(JSON.stringify({ kg: "12.50", families: 3, co2: "250.00", volunteers: 0 }), {
          status: 200,
        })
    );
    const impact = await fetchImpactRequest();
    expect(impact.co2).toBe(250);
  });
});
