import { and, asc, desc, eq, gte, gt, lt, or, sql } from "drizzle-orm";
import { attempts, users, xpLedger } from "../db/schema";
import { levelFor } from "../engine/rules";
import { clock, shiftLocalDays, toDay } from "../lib/clock";
import { HttpError } from "../lib/http";
import { getUser, listTrophies, publicPlayer, type Tx } from "./player";
import { loadMap } from "./quest";

export type LeaderboardEntry = {
  rank: number;
  name: string;
  level: number;
  xp: number;
  dailyStreak: number;
  isGuest: boolean;
  isCurrentUser: boolean;
};

const LEADERBOARD_LIMIT = 20;

const leaderboardColumns = {
  id: users.id,
  name: users.name,
  isGuest: users.isGuest,
  xp: users.xp,
  dailyStreak: users.dailyStreak,
};

function formatLeaderboardName(user: { id: number; name: string; isGuest: boolean }): string {
  return user.isGuest ? `Guest #${user.id}` : user.name;
}

function toLeaderboardEntry(
  row: { id: number; name: string; isGuest: boolean; xp: number; dailyStreak: number },
  rank: number,
  currentUserId: number,
): LeaderboardEntry {
  return {
    rank,
    name: formatLeaderboardName(row),
    level: levelFor(row.xp),
    xp: row.xp,
    dailyStreak: row.dailyStreak,
    isGuest: row.isGuest,
    isCurrentUser: row.id === currentUserId,
  };
}

/** Top 20 students by XP descending, plus the logged-in student's rank and XP. */
export async function getLeaderboard(db: Tx, userId: number) {
  const [me] = await db.select(leaderboardColumns).from(users).where(eq(users.id, userId));
  if (!me) throw new HttpError(401, "Player not found. Please log in again.", "unauthenticated");

  const topRows = await db
    .select(leaderboardColumns)
    .from(users)
    .orderBy(desc(users.xp), asc(users.id))
    .limit(LEADERBOARD_LIMIT);

  const leaderboard = topRows.map((row, index) => toLeaderboardEntry(row, index + 1, userId));
  const inTopIdx = topRows.findIndex((row) => row.id === userId);

  let currentUser: LeaderboardEntry;
  if (inTopIdx >= 0) {
    currentUser = leaderboard[inTopIdx];
  } else {
    const [{ ahead }] = await db
      .select({ ahead: sql<number>`count(*)::int` })
      .from(users)
      .where(or(gt(users.xp, me.xp), and(eq(users.xp, me.xp), lt(users.id, me.id))));
    currentUser = toLeaderboardEntry(me, ahead + 1, userId);
  }

  return { leaderboard, currentUser };
}

export async function getProfile(db: Tx, userId: number) {
  const user = await getUser(db, userId);
  const [totals] = await db.select({
    answered: sql<number>`count(*)::int`,
    correct: sql<number>`count(*) filter (where ${attempts.correct})::int`,
  }).from(attempts).where(eq(attempts.userId, userId));

  const since = shiftLocalDays(clock.now(), -13);
  since.setHours(0, 0, 0, 0);
  const ledger = await db.select({ amount: xpLedger.amount, at: xpLedger.createdAt }).from(xpLedger)
    .where(and(eq(xpLedger.userId, userId), gte(xpLedger.createdAt, since)));
  const days: { day: string; xp: number }[] = [];
  for (let i = 13; i >= 0; i--) days.push({ day: toDay(shiftLocalDays(clock.now(), -i)), xp: 0 });
  for (const l of ledger) {
    const d = days.find((x) => x.day === toDay(l.at));
    if (d && l.amount > 0) d.xp += l.amount;
  }

  let topics: { id: number; name: string; world: string; state: string; accuracy: number | null; answered: number }[] = [];
  try {
    const map = await loadMap(db, userId);
    topics = map.worlds.flatMap((w) => w.topics.map((t) => ({
      id: t.id, name: t.name, world: w.name, state: t.state, accuracy: t.accuracy, answered: t.answered,
    })));
  } catch {
    // no quest yet: profile still works
  }

  return {
    player: publicPlayer(user),
    totals: { ...totals, accuracy: totals.answered ? totals.correct / totals.answered : null },
    xpByDay: days,
    topics,
    trophies: await listTrophies(db, userId),
  };
}
