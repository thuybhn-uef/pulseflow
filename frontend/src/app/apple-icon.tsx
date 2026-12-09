import { ImageResponse } from "next/og";
import { logoSvg } from "@/lib/ottisip/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** 180×180 iPhone home-screen icon: full-bleed teal tile (iOS applies its own squircle mask). */
export default function AppleIcon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(logoSvg({ size: 180, tile: true })).toString("base64")}`;
  // eslint-disable-next-line @next/next/no-img-element
  return new ImageResponse(<img src={src} width={180} height={180} alt="" />, size);
}
