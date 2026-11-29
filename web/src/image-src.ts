import { convertFileSrc } from "@tauri-apps/api/core";

export function resolveImageSrc(ref: string | undefined): string {
  if (!ref) return "";
  if (/^https?:\/\//i.test(ref)) return ref;
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    return convertFileSrc(ref);
  }
  return ref;
}
