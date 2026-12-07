"use client";
import { useEffect, useState, type CSSProperties } from "react";

/**
 * Support for the HOP Portal phone app (apps/mobile). The app loads these same portal pages in its
 * own web view and adds "HOPPortalApp" to the browser's user agent (capacitor.config.json →
 * appendUserAgent). Everything here does nothing in a normal browser, so the websites are unchanged.
 */
export function isInHopApp(): boolean {
  return typeof navigator !== "undefined" && /\bHOPPortalApp\//.test(navigator.userAgent);
}

/** True only inside the app, and only after mount (the server can't know, so no hydration mismatch). */
export function useInHopApp(): boolean {
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isInHopApp()), []);
  return inApp;
}

/**
 * The app's own portal chooser. Capacitor serves the app's built-in pages at capacitor://localhost
 * on iOS and https://localhost on Android; both stay inside the app. ?switch=1 makes the chooser
 * forget the remembered portal instead of jumping straight back into it.
 */
function chooserUrl(): string {
  return /Android/i.test(navigator.userAgent) ? "https://localhost/?switch=1" : "capacitor://localhost/?switch=1";
}

/** Adds `in-hop-app` to <html> inside the app, for app-only CSS. Render once in each root layout. */
export function InAppMarker() {
  useEffect(() => {
    if (isInHopApp()) document.documentElement.classList.add("in-hop-app");
  }, []);
  return null;
}

/** "Switch app": back to the HOP Portal app's chooser. Renders nothing in a normal browser. */
export function SwitchAppButton({ className = "btn o", style }: { className?: string; style?: CSSProperties }) {
  const inApp = useInHopApp();
  if (!inApp) return null;
  return (
    <a className={className} style={{ padding: "7px 12px", fontSize: 13, textAlign: "center", textDecoration: "none", ...style }} href={chooserUrl()}>
      Switch app
    </a>
  );
}
