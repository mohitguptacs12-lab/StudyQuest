import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config";
import { getDb } from "../src/db/client";
import { cards, imageCache } from "../src/db/schema";
import { runSeed, seedBiologyFinalForUser } from "../src/db/seed";
import { _test, resolveCardImageUrl } from "../src/services/images";
import { setupApp } from "./helpers";

const t = setupApp();

describe("Biology Final Boss Deck & PostgreSQL image caching", () => {
  afterEach(() => {
    config.images.enabled = false;
    config.images.pexelsKey = undefined;
    _test.memo.clear();
    vi.unstubAllGlobals();
  });

  it("one-click demo seeds Biology Final with svg occlusion, mermaid, and image cards", async () => {
    const a = t.agent();
    const res = await a.post("/api/demo/biology-final");
    expect(res.status).toBe(201);
    expect(res.body.player.isGuest).toBe(true);
    expect(res.body.map.exam.subject).toBe("Biology Final");
    expect(res.body.firstTopicId).toBeGreaterThan(0);

    const deck = await a.get(`/api/topics/${res.body.firstTopicId}/cards`);
    expect(deck.status).toBe(200);
    const visuals = deck.body.cards.map((c: { visual: { kind: string } | null }) => c.visual?.kind);
    expect(visuals).toContain("svg");
    expect(visuals).toContain("mermaid");

    const svgCard = deck.body.cards.find((c: { visual: { kind: string; svg?: string } | null }) => c.visual?.kind === "svg");
    expect(svgCard.visual.svg).toContain('class="occlusion-label"');
  });

  it("caches fetched Wikimedia / Pexels image URLs in PostgreSQL across users", async () => {
    config.images.enabled = true;
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify({
      query: {
        pages: [{
          index: 1,
          title: `File:${new URL(url).searchParams.get("gsrsearch")}-en.svg`,
          imageinfo: [{
            mime: "image/svg+xml",
            url: "https://upload.wikimedia.org/full.svg",
            thumburl: "https://upload.wikimedia.org/thumb.png",
            descriptionurl: "https://commons.wikimedia.org/wiki/File:Demo",
            extmetadata: { Artist: { value: "Science Artist" }, LicenseShortName: { value: "CC BY 4.0" } },
          }],
        }],
      },
    })));
    vi.stubGlobal("fetch", fetchMock);

    const a1 = t.agent();
    const r1 = await a1.post("/api/demo/biology-final");
    const deck1 = await a1.get(`/api/topics/${r1.body.firstTopicId}/cards`);
    const imgCards = deck1.body.cards.filter((c: { visual: { kind: string } | null }) => c.visual?.kind === "image");
    expect(imgCards.length).toBeGreaterThanOrEqual(2);
    expect(imgCards[0].visual.source).toBe("wikimedia");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Clear in-memory memo to prove the second user hits PostgreSQL image_cache rather than calling fetch again.
    _test.memo.clear();
    const cachedRows = await getDb().select().from(imageCache);
    expect(cachedRows.length).toBe(2);

    const a2 = t.agent();
    const r2 = await a2.post("/api/demo/biology-final");
    const deck2 = await a2.get(`/api/topics/${r2.body.firstTopicId}/cards`);
    const imgCards2 = deck2.body.cards.filter((c: { visual: { kind: string } | null }) => c.visual?.kind === "image");
    expect(imgCards2[0].visual.url).toBe("https://upload.wikimedia.org/thumb.png");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("database seed script seeds demo hero and Biology Final idempotently", async () => {
    const first = await runSeed();
    expect(first.created).toBe(true);
    expect(first.exam.subject).toBe("Biology Final");
    expect(first.firstTopicId).toBeGreaterThan(0);

    const second = await runSeed();
    expect(second.created).toBe(false);
    expect(second.exam.id).toBe(first.exam.id);

    const reset = await seedBiologyFinalForUser(getDb(), first.user.id, { reset: true, resolveImages: false });
    expect(reset.created).toBe(true);
    expect(reset.exam.id).not.toBe(first.exam.id);

    const rows = await getDb().select().from(imageCache).where(eq(imageCache.kind, "diagram"));
    expect(Array.isArray(rows)).toBe(true);
  });

  it("supports preset=biology-final on POST /api/quests", async () => {
    const a = t.agent();
    await a.post("/api/auth/guest").send({ name: "PresetTester" });
    const q = await a.post("/api/quests").send({ preset: "biology-final", examDate: "2030-05-01" });
    expect(q.status).toBe(201);
    expect(q.body.map.exam.subject).toBe("Biology Final");
    expect(q.body.map.worlds.map((w: { name: string }) => w.name)).toEqual([
      "Cellular Respiration Realm",
      "Bioenergetics Sanctuary",
    ]);
  });

  it("resolveCardImageUrl caches in cards.cachedImageUrl via Wikimedia User-Agent and handles failures gracefully", async () => {
    const a = t.agent();
    const res = await a.post("/api/demo/biology-final");
    const deck = await a.get(`/api/topics/${res.body.firstTopicId}/cards`);
    const imgCard = deck.body.cards.find((c: { visualMode?: string }) => c.visualMode === "image");
    expect(imgCard).toBeDefined();

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers["User-Agent"]).toBe(config.images.userAgent);
      return new Response(JSON.stringify({
        query: {
          pages: [{
            index: 1,
            title: "File:Mitochondrion_diagram-en.svg",
            imageinfo: [{
              mime: "image/svg+xml",
              url: "https://upload.wikimedia.org/mito-full.svg",
              thumburl: "https://upload.wikimedia.org/mito-thumb.png",
              descriptionurl: "https://commons.wikimedia.org/wiki/File:Mitochondrion_diagram-en.svg",
              extmetadata: { Artist: { value: "Bio Artist" }, LicenseShortName: { value: "CC BY-SA 4.0" } },
            }],
          }],
        },
      }));
    });
    vi.stubGlobal("fetch", fetchMock);

    const db = getDb();
    const firstUrl = await resolveCardImageUrl(db, imgCard.id, "Mitochondrial cristae structure diagram");
    expect(firstUrl).toBe("https://upload.wikimedia.org/mito-thumb.png");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [row] = await db.select().from(cards).where(eq(cards.id, imgCard.id));
    expect(row.cachedImageUrl).toBe("https://upload.wikimedia.org/mito-thumb.png");

    // Second lookup reads cachedImageUrl directly from cards without hitting fetch or image_cache.
    _test.memo.clear();
    const secondUrl = await resolveCardImageUrl(db, imgCard.id, "Mitochondrial cristae structure diagram");
    expect(secondUrl).toBe("https://upload.wikimedia.org/mito-thumb.png");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Route GET /api/cards/:id/image returns the cached URL and handles Wikimedia errors gracefully.
    const routeRes = await a.get(`/api/cards/${imgCard.id}/image`);
    expect(routeRes.status).toBe(200);
    expect(routeRes.body.cachedImageUrl).toBe("https://upload.wikimedia.org/mito-thumb.png");

    const otherImgCard = deck.body.cards.find(
      (c: { id: number; visualMode?: string }) => c.visualMode === "image" && c.id !== imgCard.id,
    );
    expect(otherImgCard).toBeDefined();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    _test.memo.clear();
    const failRes = await a.get(`/api/cards/${otherImgCard.id}/image?query=Uncached+organelle+diagram`);
    expect(failRes.status).toBe(200);
    expect(failRes.body.cachedImageUrl).toBeNull();
  });
});
