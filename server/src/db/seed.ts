import type { VisualMode } from "@sq/shared";
import bcrypt from "bcryptjs";
import { and, eq, inArray } from "drizzle-orm";
import { pathToFileURL } from "node:url";
import { BIOLOGY_FINAL_QUEST, BIOLOGY_FINAL_SUBJECT } from "../ai/biologyFinal";
import { config } from "../config";
import { closeDb, initDb, type DB } from "./client";
import { cards, exams, topics, users, worlds } from "./schema";
import { clock, toDay } from "../lib/clock";
import { resolvePictures } from "../services/cards";
import { saveQuest } from "../services/quest";

export const DEMO_HERO_EMAIL = "demo@studyquest.app";
export const DEMO_HERO_PASSWORD = "studyquest-demo";

const defaultExamDate = () => toDay(new Date(clock.now().getTime() + 14 * 86_400_000));

function toVisualMode(visualType: typeof cards.$inferSelect.visualType): VisualMode | null {
  if (visualType === "svg" || visualType === "mermaid" || visualType === "image") return visualType;
  if (visualType === "diagram" || visualType === "photo") return "image";
  return null;
}

function toVisualContent(card: typeof cards.$inferSelect, mode: VisualMode | null): string | null {
  if (mode === "svg") return card.svg ?? null;
  if (mode === "mermaid") return card.mermaid ?? null;
  if (mode === "image") return card.visualQuery ?? null;
  return null;
}

/** Seed (or reuse) the pre-built "Biology Final" Boss Deck for a specific user. */
export async function seedBiologyFinalForUser(
  db: DB,
  userId: number,
  options: { examDate?: string; reset?: boolean; resolveImages?: boolean } = {},
) {
  const examDate = options.examDate ?? defaultExamDate();
  const existing = await db
    .select()
    .from(exams)
    .where(and(eq(exams.userId, userId), eq(exams.subject, BIOLOGY_FINAL_SUBJECT)));

  if (existing.length > 0 && options.reset) {
    await db.delete(exams).where(inArray(exams.id, existing.map((e) => e.id)));
  } else if (existing.length > 0) {
    const exam = existing[existing.length - 1];
    const ws = await db.select().from(worlds).where(eq(worlds.examId, exam.id));
    const ts = ws.length
      ? await db.select().from(topics).where(inArray(topics.worldId, ws.map((w) => w.id)))
      : [];
    ts.sort((a, b) => a.position - b.position);
    return { exam, firstTopicId: ts[0]?.id ?? null, created: false };
  }

  const exam = await saveQuest(db, userId, BIOLOGY_FINAL_SUBJECT, examDate, BIOLOGY_FINAL_QUEST);
  const ws = await db.select().from(worlds).where(eq(worlds.examId, exam.id));
  const ts = ws.length
    ? await db.select().from(topics).where(inArray(topics.worldId, ws.map((w) => w.id)))
    : [];
  ts.sort((a, b) => a.position - b.position);

  if (ts.length > 0) {
    const cardRows = await db.select().from(cards).where(inArray(cards.topicId, ts.map((t) => t.id)));
    if (options.resolveImages !== false && config.images.enabled) {
      await resolvePictures(db, cardRows);
    }
    await Promise.all(
      cardRows.map((card) => {
        const visualMode = toVisualMode(card.visualType);
        const visualContent = toVisualContent(card, visualMode);
        const cachedImageUrl = card.image?.url ?? null;
        return db
          .update(cards)
          .set({ visualMode, visualContent, cachedImageUrl })
          .where(eq(cards.id, card.id));
      }),
    );
  }

  return { exam, firstTopicId: ts[0]?.id ?? null, created: true };
}

/** Seed the database with the demo hero user and the "Biology Final" Boss Deck. */
export async function runSeed(options: { reset?: boolean } = {}) {
  const db = await initDb();
  let [user] = await db.select().from(users).where(eq(users.email, DEMO_HERO_EMAIL));
  if (!user) {
    [user] = await db
      .insert(users)
      .values({
        name: "Biology Hero",
        email: DEMO_HERO_EMAIL,
        passwordHash: await bcrypt.hash(DEMO_HERO_PASSWORD, 10),
        isGuest: false,
      })
      .returning();
  }

  const result = await seedBiologyFinalForUser(db, user.id, { reset: options.reset, resolveImages: true });
  return { user, ...result };
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const reset = process.argv.includes("--reset");
  runSeed({ reset })
    .then(({ user, exam, firstTopicId, created }) => {
      console.log(
        `Seeded "${exam.subject}" (exam #${exam.id}, firstTopicId=${firstTopicId}) for ${user.email} [${created ? "created" : "already exists"}].`,
      );
    })
    .finally(() => closeDb());
}
