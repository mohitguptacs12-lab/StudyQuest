export const VISUAL_MODES = ["svg", "mermaid", "image"] as const;

export type VisualMode = (typeof VISUAL_MODES)[number];
export type LegacyVisualType = "diagram" | "photo";
export type CardVisualType = VisualMode | LegacyVisualType;

export type CardImage = {
  url: string;
  source: "wikimedia" | "unsplash" | "pexels";
  /** Page to credit/link to (file page or photographer page). */
  link: string;
  title?: string;
  author?: string;
  license?: string;
};

export type CardVisual =
  | {
      kind: "image";
      url: string;
      source: "wikimedia" | "unsplash" | "pexels";
      link: string;
      title?: string;
      author?: string;
      license?: string;
    }
  | { kind: "svg"; svg: string }
  | { kind: "mermaid"; mermaid: string };

/** Flashcard visual columns stored in the database and shared across client/server. */
export type FlashcardVisualFields = {
  visualMode: VisualMode | null;
  visualContent: string | null;
  cachedImageUrl: string | null;
};

export type Flashcard = {
  id: number;
  topicId: number;
  front: string;
  back: string;
  cue: string;
  tough: boolean;
  seenAt: string | null;
  visual: CardVisual | null;
  visualMode?: VisualMode | null;
  visualContent?: string | null;
  cachedImageUrl?: string | null;
};
