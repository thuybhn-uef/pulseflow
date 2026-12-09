/** OttiSip brand mark: glossy Apple App Store–style droplet cradling smiling Otti (+ optional wordmark). */
export function OttiSipLogo({ size = 40, tile = false, wordmark = false, className, wordmarkClassName = "" }: { size?: number; tile?: boolean; wordmark?: boolean; className?: string; wordmarkClassName?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2.5 ${className ?? ""}`}>
      <img
        src="/pets/ottisip-icon.webp"
        alt={wordmark ? "" : "OttiSip"}
        width={size}
        height={size}
        className={`block shrink-0 object-cover shadow-[0_4px_12px_-4px_rgba(11,85,99,0.45)] ring-1 ring-black/5 ${tile ? "rounded-[22%]" : "rounded-[24%]"}`}
        style={{ width: size, height: size }}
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
