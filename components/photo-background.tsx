import Image from "next/image";
import { BACKGROUND_PHOTOS } from "@/lib/backgrounds";

/** Seconds each photo stays on screen. Must match `bg-fade` in globals.css. */
const SECONDS_PER_PHOTO = 8;

/**
 * Photos of India behind the whole page, fading slowly from one to the next.
 * CSS only (no JavaScript): each photo runs the same fade animation, started
 * a few seconds after the one before. With "reduce motion" on, only the first
 * photo shows. Fixed to the screen, so it stays put while the page scrolls.
 *
 * Decorative: the photos have empty alt text here and are described in the
 * photo credits at the bottom of the page instead.
 */
export function PhotoBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0">
      {BACKGROUND_PHOTOS.map((photo, i) => (
        <div
          key={photo.src}
          className="bg-photo absolute inset-0"
          style={{ animationDelay: `${i * SECONDS_PER_PHOTO}s` }}
        >
          <Image
            src={photo.src}
            alt=""
            fill
            sizes="100vw"
            preload={i === 0}
            className="object-cover"
          />
        </div>
      ))}

      {/* Darkens the photos so text on top stays readable. */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/45 to-slate-950/80" />
    </div>
  );
}
