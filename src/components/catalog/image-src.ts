/**
 * Providers may point an image at an external URL. next/image would refuse
 * those hosts unless they are listed in images.remotePatterns (next.config.ts
 * is owned by another workstream), so remote sources are rendered with
 * `unoptimized`, which skips the optimizer and the host allowlist entirely.
 * Local paths under /public keep the full optimization pipeline.
 */
export function isRemoteImageUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}
