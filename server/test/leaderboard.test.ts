import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { getDb } from "../src/db/client";
import { users } from "../src/db/schema";
import { setupApp } from "./helpers";

const t = setupApp();

describe("leaderboard", () => {
  it("requires authentication", async () => {
    const r = await t.req().get("/api/leaderboard");
    expect(r.status).toBe(401);
  });

  it("orders by XP descending, masks guest names, and never exposes emails or passwords", async () => {
    const db = getDb();

    const guestAgent = t.agent();
    const gRes = await guestAgent.post("/api/auth/guest").send({ name: "Secret Guest Name" });
    expect(gRes.status).toBe(201);
    const guestId = gRes.body.player.id as number;
    await db.update(users).set({ xp: 1200, dailyStreak: 4 }).where(eq(users.id, guestId));

    const aliceAgent = t.agent();
    const aRes = await aliceAgent.post("/api/auth/register").send({
      name: "Alice",
      email: "alice-lb@example.com",
      password: "super-secret-password",
    });
    expect(aRes.status).toBe(201);
    const aliceId = aRes.body.player.id as number;
    await db.update(users).set({ xp: 1550, dailyStreak: 7 }).where(eq(users.id, aliceId));

    const bobAgent = t.agent();
    const bRes = await bobAgent.post("/api/auth/register").send({
      name: "Bob",
      email: "bob-lb@example.com",
      password: "another-secret-password",
    });
    expect(bRes.status).toBe(201);
    const bobId = bRes.body.player.id as number;
    await db.update(users).set({ xp: 400, dailyStreak: 2 }).where(eq(users.id, bobId));

    const res = await aliceAgent.get("/api/leaderboard");
    expect(res.status).toBe(200);

    const { leaderboard, currentUser } = res.body;
    expect(leaderboard).toHaveLength(3);
    expect(leaderboard).toEqual([
      { rank: 1, name: "Alice", level: 4, xp: 1550, dailyStreak: 7, isGuest: false, isCurrentUser: true },
      { rank: 2, name: `Guest #${guestId}`, level: 3, xp: 1200, dailyStreak: 4, isGuest: true, isCurrentUser: false },
      { rank: 3, name: "Bob", level: 1, xp: 400, dailyStreak: 2, isGuest: false, isCurrentUser: false },
    ]);
    expect(currentUser).toEqual(leaderboard[0]);

    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("alice-lb@example.com");
    expect(raw).not.toContain("bob-lb@example.com");
    expect(raw).not.toContain("super-secret-password");
    expect(raw).not.toContain("Secret Guest Name");
    for (const entry of leaderboard) {
      expect(entry).not.toHaveProperty("email");
      expect(entry).not.toHaveProperty("password");
      expect(entry).not.toHaveProperty("passwordHash");
    }
  });

  it("caps at top 20 and still includes the logged-in student's rank and XP when outside top 20", async () => {
    const db = getDb();

    // Seed 22 additional students with higher XP than the current student
    const extraUsers = Array.from({ length: 22 }, (_, i) => ({
      name: `Scholar ${i + 1}`,
      xp: 3000 - i * 50,
      dailyStreak: i % 5,
      isGuest: false,
    }));
    await db.insert(users).values(extraUsers);

    // Current student with lower XP so they fall outside the top 20
    const meAgent = t.agent();
    const meRes = await meAgent.post("/api/auth/register").send({
      name: "OutsideTop20",
      email: "outside@example.com",
      password: "password123",
    });
    expect(meRes.status).toBe(201);
    const meId = meRes.body.player.id as number;
    await db.update(users).set({ xp: 125, dailyStreak: 1 }).where(eq(users.id, meId));

    const res = await meAgent.get("/api/leaderboard");
    expect(res.status).toBe(200);

    const { leaderboard, currentUser } = res.body;
    expect(leaderboard).toHaveLength(20);
    expect(leaderboard[0].rank).toBe(1);
    expect(leaderboard[0].xp).toBe(3000);
    expect(leaderboard[19].rank).toBe(20);
    expect(leaderboard.some((e: { name: string }) => e.name === "OutsideTop20")).toBe(false);

    // 3 earlier users (1550, 1200, 400) + 22 seeded users (3000..1950) = 25 users ahead -> rank 26
    expect(currentUser).toEqual({
      rank: 26,
      name: "OutsideTop20",
      level: 1,
      xp: 125,
      dailyStreak: 1,
      isGuest: false,
      isCurrentUser: true,
    });
  });
});
