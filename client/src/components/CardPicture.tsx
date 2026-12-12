import { FlashcardVisual, PictureCredit, pictureSrc, usePreloadPictures } from "./FlashcardVisual";
import type { Card } from "../api/types";

/** Backwards-compatible wrapper delegating to `<FlashcardVisual />`. */
export function CardPicture({ card, flipped = false }: { card: Card; flipped?: boolean }) {
  return <FlashcardVisual card={card} flipped={flipped} />;
}

export { PictureCredit, pictureSrc, usePreloadPictures };
