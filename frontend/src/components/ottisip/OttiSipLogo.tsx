/** OttiSip mark: smiling sea otter Otti inside a sparkling teal water droplet (+ optional wordmark). */
import { logoSvg } from "@/lib/ottisip/brand";

export function OttiSipLogo({ size = 40, tile = false, wordmark = false, className, wordmarkClassName = "" }: { size?: number; tile?: boolean; wordmark?: boolean; className?: string; wordmarkClassName?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 ${className ?? ""}`}>
      <span
        aria-hidden
        className="block shrink-0"
        style={{ width: size, height: size }}
        // Static, trusted SVG built from constants (no user input).
        dangerouslySetInnerHTML={{ __html: logoSvg({ size, tile }) }}
      />
      {wordmark ? (
        <span className={`font-display text-lg font-bold tracking-[-0.01em] text-[#1F2A33] ${wordmarkClassName}`}>
          Otti<span className="text-[#0E8A9D]">Sip</span>
        </span>
      ) : (
        <span className="sr-only">OttiSip</span>
      )}
    </span>
  );
}
