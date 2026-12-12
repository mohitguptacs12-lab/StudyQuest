import { and, asc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { config } from "../config";
import type { DB } from "../db/client";
import { cards, users } from "../db/schema";
import { cardXp, levelProgress } from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";
import { resolveCardImageRecord } from "./images";
import { grantXp, type Tx } from "./player";
import { findTopic } from "./quest";

export async function listCards(db: Tx, userId: number, topicId: number) {
  const { topic } = await findTopic(db, userId, topicId);
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  const rows = await db.select().from(cards).where(eq(cards.topicId, topicId)).orderBy(asc(cards.id));
  await resolvePictures(db, rows);
  return { topic: { id: topic.id, name: topic.name, summary: topic.summary, state: topic.state }, cards: rows.map(publicCard) };
}

type CardRow = typeof cards.$inferSelect;

/** What the client gets: the card plus one ready-to-show visual (Mermaid, inline SVG, or cached image), or none. */
export function publicCard(c: CardRow) {
  const { svg, mermaid, image, visualType, visualQuery, imageCheckedAt, ...rest } = c;
  const visual =
    mermaid && (visualType === "mermaid" || c.visualMode === "mermaid")
      ? { kind: "mermaid" as const, mermaid }
      : svg && (visualType === "svg" || c.visualMode === "svg" || (!image && !c.cachedImageUrl && !mermaid))
        ? { kind: "svg" as const, svg }
        : image
          ? { kind: "image" as const, ...image }
          : c.cachedImageUrl
            ? { kind: "image" as const, url: c.cachedImageUrl, source: "wikimedia" as const, link: c.cachedImageUrl }
            : null;
  return { ...rest, visual };
}

/**
 * Look up pictures for cards that haven't had one tried yet, and save what's found.
 * Runs once per card: the first time its topic's deck is opened. Lookups that fail on the
 * network are left untried so they run again next time; the deck never waits more than one timeout.
 */
export async function resolvePictures(db: Tx, rows: CardRow[]) {
  if (!config.images.enabled) return;
  const todo = rows.filter(
    (c) =>
      !c.cachedImageUrl &&
      !c.imageCheckedAt &&
      !(c.visualType === "svg" && c.svg) &&
      !(c.visualType === "mermaid" && c.mermaid) &&
      c.visualMode !== "svg" &&
      c.visualMode !== "mermaid",
  );
  await Promise.all(todo.map(async (c) => {
    const kind = c.visualType === "photo" ? "photo" : c.visualType === "diagram" ? "diagram" : "image";
    const query = c.visualQuery || (c.visualMode === "image" ? c.visualContent : null) || c.front;
    const { card } = await resolveCardImageRecord(db, c.id, query, { kind, allowOtherProviders: true });
    if (card) Object.assign(c, card);
  }));
}

async function findCard(db: Tx, userId: number, cardId: number) {
  const [c] = await db.select().from(cards).where(eq(cards.id, cardId));
  if (!c) throw new HttpError(404, "Card not found", "not_found");
  const { topic } = await findTopic(db, userId, c.topicId); // ownership + lock check
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  return c;
}

/** First time a card is reviewed: +2 XP, up to 20 XP per topic. */
export async function markSeen(db: DB, userId: number, cardId: number) {
  return db.transaction(async (tx) => {
    // Serialize per player so rapid multi-card flips cannot race past the per-topic XP cap.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const c = await findCard(tx, userId, cardId);
    if (c.seenAt) return { card: publicCard(c), xpGained: 0, levelUp: null };
    const updated = await tx.update(cards).set({ seenAt: clock.now() })
      .where(and(eq(cards.id, cardId), isNull(cards.seenAt)))
      .returning();
    if (updated.length === 0) {
      const [latest] = await tx.select().from(cards).where(eq(cards.id, cardId));
      return { card: publicCard(latest ?? c), xpGained: 0, levelUp: null };
    }
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(cards)
      .where(and(eq(cards.topicId, c.topicId), isNotNull(cards.seenAt), ne(cards.id, cardId)));
    const xp = cardXp(n * 2);
    const res = await grantXp(tx, userId, xp, "flashcard", `card:${cardId}`);
    const levelUp = res.levelAfter > res.levelBefore
      ? { from: res.levelBefore, to: res.levelAfter, rank: levelProgress(res.xp).rank }
      : null;
    return { card: publicCard(updated[0]), xpGained: xp, xp: res.xp, levelUp };
  });
}

export async function setTough(db: Tx, userId: number, cardId: number, tough: boolean) {
  await findCard(db, userId, cardId);
  const [card] = await db.update(cards).set({ tough }).where(eq(cards.id, cardId)).returning();
  return { card: publicCard(card) };
}

/** Resolve (or return cached) Wikimedia image URL for a single card owned by the player. */
export async function getCardImage(db: Tx, userId: number, cardId: number, query?: string) {
  const c = await findCard(db, userId, cardId);
  const searchQuery = (query ?? c.visualQuery ?? c.visualContent ?? c.front).trim();
  const { url, card } = await resolveCardImageRecord(db, c.id, searchQuery);
  return { cardId: c.id, cachedImageUrl: url, card: publicCard(card ?? c) };
}
