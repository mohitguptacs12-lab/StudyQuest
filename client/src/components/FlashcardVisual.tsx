import mermaid from "mermaid";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "../api/client";
import type { Card, CardVisual } from "../api/types";
import { useTheme, type Theme } from "../lib/theme";

export type VisualMode = "svg" | "mermaid" | "image";

const ALLOWED_SVG_TAGS = new Set([
  "svg", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon",
  "path", "text", "tspan", "defs", "marker", "lineargradient", "radialgradient", "stop", "title",
]);

/** Defense-in-depth client sanitizer for inline SVGs while preserving `class="occlusion-label"`. */
export function sanitizeInlineSvg(raw: string): { html: string; occlusionCount: number } | null {
  if (!raw || typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(raw.trim(), "image/svg+xml");
  if (doc.querySelector("parsererror")) return null;
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") return null;

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      if (!ALLOWED_SVG_TAGS.has(child.tagName.toLowerCase())) {
        child.remove();
        continue;
      }
      walk(child);
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;
      if (
        name.startsWith("on")
        || name === "href"
        || name === "xlink:href"
        || name === "src"
        || name === "action"
        || name === "formaction"
        || /(?:javascript|vbscript|data):/i.test(val)
        || (name === "style" && /(?:url\s*\(|expression\s*\(|@import)/i.test(val))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  };
  walk(root);

  root.setAttribute("width", "100%");
  root.setAttribute("height", "100%");
  if (!root.getAttribute("preserveAspectRatio")) {
    root.setAttribute("preserveAspectRatio", "xMidYMid meet");
  }

  const occlusionCount = root.querySelectorAll(".occlusion-label").length;
  const html = new XMLSerializer().serializeToString(root);
  return { html, occlusionCount };
}

function mermaidThemeConfig(theme: Theme) {
  if (theme === "dark") {
    return {
      theme: "base" as const,
      look: "handDrawn" as const,
      handDrawnSeed: 7,
      themeVariables: {
        darkMode: true,
        background: "transparent",
        primaryColor: "#171c45",
        primaryTextColor: "#eaf0ff",
        primaryBorderColor: "#2ef2a0",
        secondaryColor: "#232a5e",
        secondaryTextColor: "#fff8e6",
        secondaryBorderColor: "#a48dff",
        tertiaryColor: "#1a2358",
        tertiaryTextColor: "#dfe6ff",
        tertiaryBorderColor: "#3cc8ff",
        lineColor: "#a48dff",
        textColor: "#eaf0ff",
        edgeLabelBackground: "#0d1433",
        clusterBkg: "#121a42",
        clusterBorder: "#8f7dff",
        noteBkgColor: "#1a2358",
        noteTextColor: "#fff8e6",
        noteBorderColor: "#ffc93c",
        fontFamily: "Spectral, Georgia, serif",
        fontSize: "14px",
      },
    };
  }
  return {
    theme: "base" as const,
    look: "handDrawn" as const,
    handDrawnSeed: 7,
    themeVariables: {
      darkMode: false,
      background: "transparent",
      primaryColor: "#f1e4c2",
      primaryTextColor: "#1e2340",
      primaryBorderColor: "#1e2340",
      secondaryColor: "#e2b340",
      secondaryTextColor: "#1e2340",
      secondaryBorderColor: "#1e2340",
      tertiaryColor: "#8fb0be",
      tertiaryTextColor: "#1e2340",
      tertiaryBorderColor: "#1e2340",
      lineColor: "#1e2340",
      textColor: "#1e2340",
      edgeLabelBackground: "#fbf6e6",
      clusterBkg: "#e6d3a3",
      clusterBorder: "#1e2340",
      noteBkgColor: "#f1e4c2",
      noteTextColor: "#1e2340",
      noteBorderColor: "#9e2b25",
      fontFamily: "Spectral, Georgia, serif",
      fontSize: "14px",
    },
  };
}

// Serialize Mermaid initialize + render calls so concurrent cards or theme switches cannot race.
let mermaidQueue: Promise<void> = Promise.resolve();
function renderMermaidSerialized(id: string, code: string, theme: Theme): Promise<string> {
  const run = mermaidQueue.then(async () => {
    const cfg = mermaidThemeConfig(theme);
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      flowchart: { htmlLabels: false, useMaxWidth: true, curve: "basis" },
      ...cfg,
    });
    const { svg } = await mermaid.render(id, code);
    return svg;
  });
  mermaidQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

type CardWithOptionalVisualFields = Card & {
  visualMode?: VisualMode | null;
  visualContent?: string | null;
  cachedImageUrl?: string | null;
};

export type FlashcardVisualProps = {
  /** Visual rendering mode: "svg", "mermaid", or "image". */
  mode?: VisualMode | null;
  /** Inline SVG string, Mermaid definition, or image search query. */
  content?: string | null;
  /** Image search query (used in "image" mode when fetching from `/api/cards/:id/image`). */
  query?: string | null;
  /** Pre-resolved/cached image URL; if absent in "image" mode, fetches from `/api/cards/:id/image`. */
  cachedImageUrl?: string | null;
  /** Flashcard ID used to fetch/cache images from `/api/cards/:id/image` and key state. */
  cardId?: number;
  /** When true (e.g. card is flipped), all SVG `occlusion-label` elements are revealed. */
  isFlipped?: boolean;
  /** Backwards-compatible alias for `isFlipped`. */
  flipped?: boolean;
  /** Optional Card object (derives mode, content, cachedImageUrl, cardId, cue, alt when direct props are omitted). */
  card?: CardWithOptionalVisualFields;
  /** Corner glyph badge displayed on the visual plate. */
  cue?: string;
  /** Accessible label for the rendered visual. */
  alt?: string;
  /** Compact height for card back / modal previews. */
  compact?: boolean;
  className?: string;
};

const resolvedImageCache = new Map<string, string | null>();

type ResolvedProps = {
  mode: VisualMode | null;
  content: string | null;
  query: string | null;
  cachedImageUrl: string | null;
  cardId: number | undefined;
  isFlipped: boolean;
  cue: string;
  alt: string;
};

function resolveVisualProps(props: FlashcardVisualProps): ResolvedProps {
  const { card } = props;
  const v = card?.visual ?? null;

  const mode: VisualMode | null =
    props.mode !== undefined
      ? props.mode
      : v
        ? v.kind
        : (card?.visualMode ?? null);

  let content: string | null = props.content !== undefined ? props.content : null;
  if (content === null && mode) {
    if (mode === "svg" && v?.kind === "svg") content = v.svg;
    else if (mode === "mermaid" && v?.kind === "mermaid") content = v.mermaid;
    else if (card?.visualContent) content = card.visualContent;
  }

  const query =
    (props.query !== undefined ? props.query : null)
    ?? (mode === "image" ? content : null)
    ?? card?.visualContent
    ?? card?.front
    ?? null;

  const cachedImageUrl =
    props.cachedImageUrl !== undefined
      ? props.cachedImageUrl
      : v?.kind === "image"
        ? v.url
        : (card?.cachedImageUrl ?? null);

  const cardId = props.cardId ?? card?.id;
  const isFlipped = props.isFlipped ?? props.flipped ?? false;
  const cue = props.cue ?? card?.cue ?? "📜";

  let alt = props.alt;
  if (!alt) {
    if (mode === "svg") alt = card ? `Diagram of ${card.front}` : "Interactive SVG diagram";
    else if (mode === "mermaid") alt = card ? `Flowchart of ${card.front}` : "Process flowchart";
    else if (v?.kind === "image" && v.title) alt = `Picture: ${v.title}`;
    else if (card?.front) alt = `Picture of ${card.front}`;
    else if (query) alt = `Illustration of ${query}`;
    else alt = "Flashcard illustration";
  }

  return { mode, content, query, cachedImageUrl, cardId, isFlipped, cue, alt };
}

function VisualFallback({
  cue, compact, label, className = "",
}: {
  cue: string; compact: boolean; label?: string; className?: string;
}) {
  if (!label) {
    return (
      <span className={`${compact ? "text-4xl" : "text-6xl sm:text-7xl"} ${className}`} aria-hidden>
        {cue}
      </span>
    );
  }
  const plateSize = compact ? "h-28 sm:h-32" : "h-40 sm:h-52";
  return (
    <span
      className={`relative flex w-full max-w-sm flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-ink/25 bg-[#fbf6e6]/80 p-3 text-center dark:border-arcane/35 dark:bg-[#0d1433]/85 ${plateSize} ${className}`}
      role="status"
    >
      <span className={compact ? "text-3xl" : "text-5xl"} aria-hidden>{cue}</span>
      <span className="font-serif text-xs italic text-ink-soft">{label}</span>
    </span>
  );
}

/**
 * Unified flashcard visual renderer supporting three modes:
 * - "svg": inline SVG where elements with `class="occlusion-label"` are blurred until clicked or `isFlipped` is true.
 * - "mermaid": flowcharts/cycles via mermaid.js styled to match StudyQuest's light/dark hand-drawn RPG theme.
 * - "image": renders `cachedImageUrl` or fetches from `/api/cards/:id/image` with clean loading and fallback states.
 */
export function FlashcardVisual(props: FlashcardVisualProps) {
  const { compact = false, className = "" } = props;
  const { mode, content, query, cachedImageUrl, cardId, isFlipped, cue, alt } = resolveVisualProps(props);

  if (!mode) {
    return <VisualFallback cue={cue} compact={compact} className={className} />;
  }

  const plateSize = compact ? "h-28 sm:h-32" : "h-40 sm:h-52";
  const instanceKey = `${cardId ?? "anon"}:${mode}`;

  if (mode === "svg") {
    return (
      <SvgOcclusionVisual
        key={instanceKey}
        svg={content ?? ""}
        cue={cue}
        alt={alt}
        isFlipped={isFlipped}
        compact={compact}
        className={className}
        plateClass={`${plateSize} ${className}`}
      />
    );
  }

  if (mode === "mermaid") {
    return (
      <MermaidVisual
        key={instanceKey}
        code={content ?? ""}
        cue={cue}
        alt={alt}
        compact={compact}
        className={className}
        plateClass={`${plateSize} ${className}`}
      />
    );
  }

  return (
    <ImageVisual
      key={instanceKey}
      cardId={cardId}
      cachedImageUrl={cachedImageUrl}
      query={query}
      cue={cue}
      alt={alt}
      compact={compact}
      className={className}
      plateClass={`${plateSize} ${className}`}
    />
  );
}

function SvgOcclusionVisual({
  svg, cue, alt, isFlipped, compact, className, plateClass,
}: {
  svg: string; cue: string; alt: string; isFlipped: boolean; compact: boolean; className: string; plateClass: string;
}) {
  const parsed = useMemo(() => sanitizeInlineSvg(svg), [svg]);
  const [peekAll, setPeekAll] = useState(false);
  const [revealedSet, setRevealedSet] = useState<Set<number>>(() => new Set());
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPeekAll(false);
    setRevealedSet(new Set());
  }, [svg]);

  const allRevealed = isFlipped || peekAll;
  const hasOcclusion = (parsed?.occlusionCount ?? 0) > 0;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const labels = Array.from(host.querySelectorAll<SVGElement | HTMLElement>(".occlusion-label"));
    labels.forEach((el, idx) => {
      const shown = allRevealed || revealedSet.has(idx);
      if (shown) el.setAttribute("data-revealed", "true");
      else el.removeAttribute("data-revealed");
      el.setAttribute("aria-hidden", shown ? "false" : "true");
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-pressed", shown ? "true" : "false");
    });
  }, [parsed, allRevealed, revealedSet]);

  if (!parsed) {
    return <VisualFallback cue={cue} compact={compact} label="Diagram unavailable" className={className} />;
  }

  const toggleLabelAt = (idx: number) => {
    setRevealedSet((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasOcclusion) return;
    const host = hostRef.current;
    if (!host) return;
    const target = (e.target as Element | null)?.closest?.(".occlusion-label");
    if (target) {
      e.stopPropagation();
      const labels = Array.from(host.querySelectorAll(".occlusion-label"));
      const idx = labels.indexOf(target);
      if (idx >= 0) toggleLabelAt(idx);
      return;
    }
    // Standalone usage (outside a card-flip container): clicking the SVG reveals/hides all labels.
    if (!e.currentTarget.closest("[data-card-flip]")) {
      setPeekAll((p) => !p);
    }
  };

  const handleSvgKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!hasOcclusion) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    const host = hostRef.current;
    if (!host) return;
    const target = (e.target as Element | null)?.closest?.(".occlusion-label");
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    const labels = Array.from(host.querySelectorAll(".occlusion-label"));
    const idx = labels.indexOf(target);
    if (idx >= 0) toggleLabelAt(idx);
  };

  return (
    <span
      className={`relative block w-full max-w-sm rounded-md bg-[#fbf6e6] p-2 shadow-[inset_0_0_0_1px_rgb(30_35_64/.25),0_6px_16px_-8px_rgb(30_35_64/.5)] dark:bg-[#f1f3ff] dark:shadow-[0_0_0_1px_rgb(139_108_255/.6),0_0_22px_-4px_rgb(139_108_255/.55)] ${plateClass}`}
    >
      <div
        ref={hostRef}
        role="img"
        aria-label={alt}
        onClick={handleSvgClick}
        onKeyDown={handleSvgKeyDown}
        className={`sq-svg-visual h-full w-full ${allRevealed ? "is-revealed" : ""}`}
        dangerouslySetInnerHTML={{ __html: parsed.html }}
      />
      <span className="pointer-events-none absolute -right-2 -top-3 rotate-12 text-3xl drop-shadow" aria-hidden>{cue}</span>
      {hasOcclusion && !isFlipped && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setPeekAll((p) => !p); }}
          className="absolute bottom-1.5 left-1.5 rounded bg-ink/85 px-2 py-0.5 font-serif text-[11px] font-semibold text-[#fbf6e6] shadow transition hover:bg-ink"
          aria-pressed={peekAll}
        >
          {peekAll ? "Hide labels" : "Reveal labels"}
        </button>
      )}
    </span>
  );
}

function MermaidVisual({
  code, cue, alt, compact, className, plateClass,
}: {
  code: string; cue: string; alt: string; compact: boolean; className: string; plateClass: string;
}) {
  const theme = useTheme((s) => s.theme);
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const renderCount = useRef(0);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; svg: string | null }>({
    status: "loading",
    svg: null,
  });

  useEffect(() => {
    const trimmed = code.trim();
    if (!trimmed) {
      setState({ status: "error", svg: null });
      return;
    }

    let cancelled = false;
    const id = `sq-mermaid-${reactId}-${++renderCount.current}`;
    setState((prev) => ({ status: "loading", svg: prev.svg }));

    renderMermaidSerialized(id, trimmed, theme)
      .then((svg) => {
        if (!cancelled) setState({ status: "ready", svg });
      })
      .catch(() => {
        // Mermaid sometimes leaves an orphan error node in document.body on syntax failure.
        document.getElementById(`d${id}`)?.remove();
        document.getElementById(id)?.remove();
        if (!cancelled) setState({ status: "error", svg: null });
      });

    return () => {
      cancelled = true;
    };
  }, [code, theme, reactId]);

  if (state.status === "error") {
    return <VisualFallback cue={cue} compact={compact} label="Diagram unavailable" className={className} />;
  }

  return (
    <span
      role="img"
      aria-label={alt}
      className={`relative flex w-full max-w-sm items-center justify-center rounded-md p-2 transition-colors ${
        theme === "dark"
          ? "bg-[#0d1433]/95 shadow-[inset_0_0_0_1px_rgb(139_108_255/.55),0_0_22px_-4px_rgb(46_242_160/.28)]"
          : "bg-[#fbf6e6] shadow-[inset_0_0_0_1px_rgb(30_35_64/.25),0_6px_16px_-8px_rgb(30_35_64/.5)]"
      } ${plateClass}`}
    >
      {state.svg ? (
        <div
          className="sq-mermaid-visual flex h-full w-full items-center justify-center overflow-hidden"
          dangerouslySetInnerHTML={{ __html: state.svg }}
        />
      ) : (
        <span className="animate-pulse font-serif text-xs italic text-ink-soft">Drawing diagram…</span>
      )}
      <span className="pointer-events-none absolute -right-2 -top-3 rotate-12 text-3xl drop-shadow" aria-hidden>{cue}</span>
    </span>
  );
}

type CardImageResponse = {
  cardId: number;
  cachedImageUrl: string | null;
  card?: Card;
};

function ImageVisual({
  cardId, cachedImageUrl, query, cue, alt, compact, className, plateClass,
}: {
  cardId?: number;
  cachedImageUrl: string | null;
  query: string | null;
  cue: string;
  alt: string;
  compact: boolean;
  className: string;
  plateClass: string;
}) {
  const normalizedCached = cachedImageUrl?.trim() || null;
  const trimmedQuery = query?.trim() || "";
  const cacheKey = cardId ? `${cardId}:${trimmedQuery}` : null;
  const memoizedUrl = !normalizedCached && cacheKey ? resolvedImageCache.get(cacheKey) : undefined;

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    normalizedCached ?? (memoizedUrl ?? null),
  );
  const [fetchStatus, setFetchStatus] = useState<"idle" | "loading" | "ready" | "error">(() => {
    if (normalizedCached || memoizedUrl) return "ready";
    if (memoizedUrl === null) return "error";
    return cardId ? "loading" : "error";
  });
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setImgLoaded(false);

    if (normalizedCached) {
      setResolvedUrl(normalizedCached);
      setFetchStatus("ready");
      return;
    }

    if (cacheKey && resolvedImageCache.has(cacheKey)) {
      const hit = resolvedImageCache.get(cacheKey) ?? null;
      setResolvedUrl(hit);
      setFetchStatus(hit ? "ready" : "error");
      return;
    }

    if (!cardId) {
      setResolvedUrl(null);
      setFetchStatus("error");
      return;
    }

    let cancelled = false;
    setFetchStatus("loading");
    setResolvedUrl(null);

    const search = trimmedQuery ? `?query=${encodeURIComponent(trimmedQuery)}` : "";
    api
      .get<CardImageResponse>(`/cards/${cardId}/image${search}`)
      .then((res) => {
        if (cancelled) return;
        const url =
          res.cachedImageUrl
          ?? (res.card?.visual?.kind === "image" ? res.card.visual.url : null);
        if (cacheKey) resolvedImageCache.set(cacheKey, url ?? null);
        if (url) {
          setResolvedUrl(url);
          setFetchStatus("ready");
        } else {
          setResolvedUrl(null);
          setFetchStatus("error");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedUrl(null);
          setFetchStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cardId, normalizedCached, trimmedQuery, cacheKey]);

  useEffect(() => {
    if (resolvedUrl && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true);
    }
  }, [resolvedUrl]);

  if (fetchStatus === "error" || (fetchStatus !== "loading" && !resolvedUrl)) {
    return <VisualFallback cue={cue} compact={compact} label="Illustration unavailable" className={className} />;
  }

  return (
    <span className={`relative block w-full max-w-sm rounded-md bg-[#fbf6e6] p-2 shadow-[inset_0_0_0_1px_rgb(30_35_64/.25),0_6px_16px_-8px_rgb(30_35_64/.5)] dark:bg-[#f1f3ff] dark:shadow-[0_0_0_1px_rgb(139_108_255/.6),0_0_22px_-4px_rgb(139_108_255/.55)] ${plateClass}`}>
      {(fetchStatus === "loading" || !imgLoaded) && (
        <span
          className="absolute inset-2 flex flex-col items-center justify-center gap-1.5 rounded bg-vellum/45 animate-pulse dark:bg-[#171c45]/15"
          role="status"
          aria-live="polite"
        >
          <span className="text-2xl opacity-75" aria-hidden>{cue}</span>
          <span className="font-serif text-xs italic text-ink-soft dark:text-[#1e2340]">
            Summoning illustration…
          </span>
        </span>
      )}
      {resolvedUrl && (
        <img
          ref={imgRef}
          src={resolvedUrl}
          alt={alt}
          draggable={false}
          referrerPolicy="no-referrer"
          decoding="async"
          className={`h-full w-full object-contain transition-opacity duration-200 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setImgLoaded(true)}
          onError={() => setFetchStatus("error")}
        />
      )}
      <span className="pointer-events-none absolute -right-2 -top-3 rotate-12 text-3xl drop-shadow" aria-hidden>{cue}</span>
    </span>
  );
}

/** Convenience helper if an SVG needs a data URL. */
export function pictureSrc(v: Extract<CardVisual, { kind: "svg" | "image" }>) {
  return v.kind === "svg" ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v.svg)}` : v.url;
}

const SOURCE: Record<string, string> = { wikimedia: "Wikimedia Commons", unsplash: "Unsplash", pexels: "Pexels" };

/** Credit line for a found picture (the libraries' licenses ask for it). */
export function PictureCredit({ card }: { card: Card | undefined }) {
  const v = card?.visual;
  if (!v || v.kind !== "image") return <p className="h-5" aria-hidden />;
  return (
    <p className="h-5 truncate text-center font-serif text-xs italic text-ink-soft">
      {v.source === "wikimedia" ? "Diagram" : "Photo"}
      {v.author ? ` by ${v.author}` : ""}
      {v.license ? `, ${v.license}` : ""}, from{" "}
      <a className="underline decoration-dotted underline-offset-2 hover:text-ink" href={v.link} target="_blank" rel="noreferrer noopener">
        {SOURCE[v.source]}
      </a>
    </p>
  );
}

/** Warm the browser cache for the next few cards' pictures so they appear instantly. */
export function usePreloadPictures(cards: Card[], from: number) {
  useEffect(() => {
    for (const c of cards.slice(from, from + 3)) {
      if (c.visual?.kind === "image") {
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.src = c.visual.url;
      }
    }
  }, [cards, from]);
}
