import { eq } from "drizzle-orm";
import { config } from "../config";
import { clock } from "../lib/clock";
import { cards, imageCache, type CardImage } from "../db/schema";
import type { Tx } from "./player";

/**
 * Free picture lookup for flashcards. No paid image generation: we search libraries of real images.
 * - Wikimedia Commons: no key, real labeled educational diagrams (with custom User-Agent header).
 * - Unsplash / Pexels: free keys, good photos & fallback images.
 * Results are cached both in memory and in PostgreSQL (`image_cache` + `cards.image`).
 */

export type VisualKind = "diagram" | "photo" | "image";
type Finder = (query: string, signal: AbortSignal) => Promise<CardImage | null>;

const STOP = new Set(["diagram", "photo", "image", "picture", "of", "the", "a", "an", "and", "in", "on", "labeled", "labelled"]);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
/** Rough stem so "mitochondria" matches "Mitochondrion", "cells" matches "cell". */
const stem = (w: string) => (w.length > 5 ? w.slice(0, w.length - 2) : w.replace(/s$/, ""));

/** Strip HTML that Commons puts in its metadata ("<a href=…>Name</a>") and tidy the result. */
export function plain(html: string | undefined, max = 80) {
  if (!html) return undefined;
  const text = html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return text ? (text.length > max ? `${text.slice(0, max - 1)}…` : text) : undefined;
}

type CommonsPage = {
  index: number; title: string;
  imageinfo?: { mime: string; thumburl?: string; url: string; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[];
};

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/svg+xml", "image/gif", "image/webp"]);
const LANG_NAMES = /\b(persian|farsi|arabic|french|fran[cç]ais|german|deutsch|spanish|espa[nñ]ol|italian|portugu[eê]s|russian|chinese|japanese|korean|hindi|polish|dutch|turkish|catal[aà]|ukrainian|hebrew|vietnamese|indonesian)\b/i;
const OTHER_LANG = /[ _-](fr|de|es|it|pt|ru|pl|nl|ca|uk|zh|ja|ko|ar|cs|sv|fi|hu|tr|he|fa|id|vi|ku|hi|bn|ta|ur)\.(svg|png|jpe?g|gif)$/i;

/** Pick the best Commons result: most query words in the file name, English labels, then search rank. */
export function pickCommons(pages: CommonsPage[], query: string): CardImage | null {
  const want = words(query);
  const scored = pages
    .map((p) => ({ p, ii: p.imageinfo?.[0] }))
    .filter(({ ii }) => ii && IMAGE_MIME.has(ii.mime) && (ii.thumburl || ii.url))
    .map(({ p, ii }) => {
      const name = p.title.toLowerCase();
      let score = want.filter((w) => name.includes(stem(w))).length * 10;
      if (/[ _-]en\.(svg|png)$/i.test(p.title) || /english/i.test(p.title)) score += 4;
      if (OTHER_LANG.test(p.title) || LANG_NAMES.test(p.title)) score -= 12;
      return { p, ii: ii!, score: score - (p.index ?? 0) * 0.5 };
    })
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best || (want.length > 0 && best.score < 5)) return null; // nothing that matches the concept
  const m = best.ii.extmetadata ?? {};
  return {
    url: best.ii.thumburl ?? best.ii.url,
    source: "wikimedia",
    link: best.ii.descriptionurl,
    title: plain(m.ObjectName?.value) ?? best.p.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""),
    author: plain(m.Artist?.value, 60),
    license: plain(m.LicenseShortName?.value, 40),
  };
}

const wikimedia: Finder = async (query, signal) => {
  const params = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*",
    generator: "search", gsrsearch: query, gsrnamespace: "6", gsrlimit: "8",
    prop: "imageinfo", iiprop: "url|mime|extmetadata", iiurlwidth: "640",
    iiextmetadatafilter: "Artist|LicenseShortName|ObjectName",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
    signal, headers: { "User-Agent": config.images.userAgent, "Api-User-Agent": config.images.userAgent },
  });
  if (!res.ok) throw new Error(`Wikimedia ${res.status}`);
  const data = (await res.json()) as { query?: { pages?: CommonsPage[] } };
  return pickCommons(data.query?.pages ?? [], query);
};

const unsplash: Finder = async (query, signal) => {
  const params = new URLSearchParams({ query, per_page: "1", orientation: "landscape", content_filter: "high" });
  const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
    signal, headers: { Authorization: `Client-ID ${config.images.unsplashKey}`, "Accept-Version": "v1" },
  });
  if (!res.ok) throw new Error(`Unsplash ${res.status}`);
  const data = (await res.json()) as { results?: { alt_description?: string; urls: { small: string; regular: string }; user: { name: string; links: { html: string } }; links: { html: string } }[] };
  const p = data.results?.[0];
  if (!p) return null;
  // Unsplash asks for hotlinked URLs and "Photo by X on Unsplash" credit with utm tags.
  const utm = "utm_source=studyquest&utm_medium=referral";
  return { url: p.urls.small, source: "unsplash", link: `${p.links.html}?${utm}`, title: plain(p.alt_description), author: p.user.name, license: "Unsplash License" };
};

const pexels: Finder = async (query, signal) => {
  const params = new URLSearchParams({ query, per_page: "1", orientation: "landscape" });
  const res = await fetch(`https://api.pexels.com/v1/search?${params}`, { signal, headers: { Authorization: config.images.pexelsKey! } });
  if (!res.ok) throw new Error(`Pexels ${res.status}`);
  const data = (await res.json()) as { photos?: { alt?: string; url: string; photographer: string; src: { medium: string; large: string } }[] };
  const p = data.photos?.[0];
  if (!p) return null;
  return { url: p.src.medium, source: "pexels", link: p.url, title: plain(p.alt), author: p.photographer, license: "Pexels License" };
};

/** Which libraries to try, in order, for a kind of picture. */
export function finderOrder(kind: VisualKind) {
  const photos: [string, Finder][] = [];
  if (config.images.unsplashKey) photos.push(["unsplash", unsplash]);
  if (config.images.pexelsKey) photos.push(["pexels", pexels]);
  const commons: [string, Finder] = ["wikimedia", wikimedia];
  if (kind === "photo") return [...photos, commons];
  if (kind === "image") {
    const fallbacks: [string, Finder][] = [];
    if (config.images.pexelsKey) fallbacks.push(["pexels", pexels]);
    if (config.images.unsplashKey) fallbacks.push(["unsplash", unsplash]);
    return [commons, ...fallbacks];
  }
  return [commons];
}

// Many players get the same demo cards, so remember answers for a while.
const memo = new Map<string, { at: number; image: CardImage | null }>();
const MEMO_MS = 24 * 3600_000;

async function readPgCache(db: Tx, key: string): Promise<{ hit: boolean; image: CardImage | null }> {
  const [row] = await db.select().from(imageCache).where(eq(imageCache.cacheKey, key)).limit(1);
  if (!row) return { hit: false, image: null };
  if (Date.now() - row.checkedAt.getTime() >= MEMO_MS) return { hit: false, image: null };
  return { hit: true, image: row.image ?? null };
}

async function writePgCache(db: Tx, key: string, kind: VisualKind, query: string, image: CardImage | null) {
  const checkedAt = clock.now();
  await db
    .insert(imageCache)
    .values({ cacheKey: key, kind, query, image, checkedAt })
    .onConflictDoUpdate({
      target: imageCache.cacheKey,
      set: { kind, query, image, checkedAt },
    });
}

/**
 * Find a picture for `query`. Returns null if no library has a good match.
 * Checks in-memory memo and PostgreSQL `image_cache` (when `db` is provided),
 * fetches from Wikimedia Commons (with custom User-Agent) or Pexels/Unsplash, and caches the URL.
 * Throws only if every library failed (network, quota): the caller can then try again later.
 */
export async function findImage(
  query: string,
  kind: VisualKind,
  db?: Tx,
  options: { wikimediaOnly?: boolean } = {},
): Promise<CardImage | null> {
  const q = query.trim().slice(0, 100);
  if (!q) return null;
  const key = `${kind}:${q.toLowerCase()}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_MS) return hit.image;

  if (db) {
    const pgHit = await readPgCache(db, key);
    if (pgHit.hit) {
      remember(key, pgHit.image);
      return pgHit.image;
    }
  }

  let failures = 0;
  const order = options.wikimediaOnly ? ([["wikimedia", wikimedia]] as [string, Finder][]) : finderOrder(kind);
  for (const [, find] of order) {
    try {
      const image = await find(q, AbortSignal.timeout(config.images.timeoutMs));
      if (image) {
        remember(key, image);
        if (db) await writePgCache(db, key, kind, q, image);
        return image;
      }
    } catch {
      failures++;
    }
  }
  if (failures > 0) throw new Error("Picture lookup failed");
  remember(key, null);
  if (db) await writePgCache(db, key, kind, q, null);
  return null;
}

/** Backend helper to fetch a flashcard image from Wikimedia Commons or Pexels and cache its URL in PostgreSQL. */
export async function fetchAndCacheCardImage(db: Tx, query: string, kind: VisualKind = "image"): Promise<CardImage | null> {
  return findImage(query, kind, db);
}

export type CardRow = typeof cards.$inferSelect;

/**
 * Resolve a flashcard's image URL: checks `cards.cachedImageUrl` first, otherwise queries
 * Wikimedia Commons (with custom User-Agent), persists `cachedImageUrl` in PostgreSQL/PGlite,
 * and returns `null` gracefully if Wikimedia returns no results or fails.
 */
export async function resolveCardImageRecord(
  db: Tx,
  cardId: number,
  query: string,
  options: { kind?: VisualKind; allowOtherProviders?: boolean } = {},
): Promise<{ url: string | null; card: CardRow | null }> {
  const [card] = await db.select().from(cards).where(eq(cards.id, cardId)).limit(1);
  if (!card) return { url: null, card: null };
  if (card.cachedImageUrl) return { url: card.cachedImageUrl, card };
  if (card.image?.url) {
    const [updated] = await db
      .update(cards)
      .set({ cachedImageUrl: card.image.url })
      .where(eq(cards.id, cardId))
      .returning();
    return { url: card.image.url, card: updated ?? card };
  }

  const searchQuery = (query || card.visualQuery || card.visualContent || card.front).trim();
  if (!searchQuery) return { url: null, card };

  const kind: VisualKind =
    options.kind ?? (card.visualType === "photo" ? "photo" : card.visualType === "diagram" ? "diagram" : "image");

  try {
    const image = await findImage(searchQuery, kind, db, {
      wikimediaOnly: !options.allowOtherProviders,
    });
    const url = image?.url ?? null;
    const [updated] = await db
      .update(cards)
      .set({
        cachedImageUrl: url,
        image,
        imageCheckedAt: clock.now(),
      })
      .where(eq(cards.id, cardId))
      .returning();
    return { url, card: updated ?? card };
  } catch {
    // Wikimedia request failed or timed out: return null gracefully so the frontend falls back safely.
    return { url: null, card };
  }
}

/**
 * Look up a flashcard's image URL by flashcard ID and search query.
 * Returns `cachedImageUrl` immediately if present, otherwise queries Wikimedia Commons and caches it.
 */
export async function resolveCardImageUrl(
  db: Tx,
  cardId: number,
  query: string,
  options: { kind?: VisualKind; allowOtherProviders?: boolean } = {},
): Promise<string | null> {
  const { url } = await resolveCardImageRecord(db, cardId, query, options);
  return url;
}

function remember(key: string, image: CardImage | null) {
  if (memo.size > 2000) memo.delete(memo.keys().next().value!);
  memo.set(key, { at: Date.now(), image });
}

export const _test = { memo };
