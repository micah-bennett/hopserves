# HOP Portal phone app (`apps/mobile`)

One iOS and Android app, **HOP Portal** (`com.hopserves.portal`), that opens the existing portals.
It is not a seventh website and not a Vercel project: Vercel ignores `apps/mobile`. It is built
on a Mac with Xcode (iPhone) and Android Studio (Android) and shipped through the App Store and
Google Play.

## How it works

- **Chooser.** The app opens on its own built-in screen (`www/index.html`): HOP Client (healthcare
  professionals), Concierge Portal (personal guests), Rep App (HOP reps), and small "HOP team" links
  to the Concierge Console and Facility View. The list lives in `www/portals.js`.
- **Remembers.** The choice is saved on the phone; next launch goes straight into that portal.
- **Portals load inside the app.** `capacitor.config.json` → `server.allowNavigation:
  ["*.hopserves.com"]` keeps HOP pages in the app; any other address (and `tel:`, `mailto:`) opens
  in the phone's browser, dialer or mail app. Capacitor's docs mark allowNavigation "not intended
  for production" because the native bridge is exposed to those pages; that's acceptable here
  because they are only our own `hopserves.com` sites. Never add someone else's domain to it.
- **Switch app.** Inside the app, every portal shows a **Switch app** button next to Sign out and
  on its sign-in screen (`packages/shared/src/ui/InApp.tsx`). It goes back to the chooser
  (`capacitor://localhost/?switch=1` on iPhone, `https://localhost/?switch=1` on Android) and
  forgets the saved choice. In a normal browser the button doesn't render, so the websites are
  unchanged.
- **How a portal knows it's in the app.** The app adds `HOPPortalApp/1.0` to the browser's user
  agent (`appendUserAgent`). `<InAppMarker />` in each root layout then sets `html.in-hop-app`,
  which `packages/shared/styles/portal.css` uses for status-bar spacing.
- **Accounts.** Nothing changes: each portal keeps its own sign-in and its own cookie, so the same
  email can be signed in to HOP Client and the Concierge Portal and switch between them.
- **Offline.** If a portal can't load, the app shows `www/offline.html` (Try again / Choose a
  different portal) instead of a blank error.
- **Camera.** The Rep App's proof photos use the camera; both platforms declare it
  (`ios/App/App/Info.plist` usage strings, `AndroidManifest.xml` `CAMERA`, optional).
- **Screen edges.** iPhone: `ios.contentInset: "never"`, the pages already pad for the notch with
  `viewport-fit=cover` + `env(safe-area-inset-*)`. Android (Capacitor 8 draws edge to edge):
  Capacitor injects `--safe-area-inset-*`, and `portal.css` uses `max(env(...), var(--safe-area-inset-*))`.

Versions: Capacitor **8.3.7** (pinned: the iOS Swift package has no 8.3.8 tag; 9.x was a week old when this was built). iOS 15+, Android 7+
(minSdk 24), target SDK 36. iOS uses Swift Package Manager, so CocoaPods isn't needed.

## Changing things

| Change | Where | Then |
|---|---|---|
| Add, remove or reword a portal on the chooser | `www/portals.js` | `npx cap sync`, new app build |
| Chooser / offline look | `www/app.css`, `www/index.html`, `www/offline.html` | `npx cap sync`, new app build |
| App icon or splash | replace `assets/icon-only.png` (1024, no transparency), `icon-foreground.png`, `splash.png` | `npm run icons -w @hop/mobile`, then `npx cap sync` |
| Anything inside a portal | the portal's own code | just deploy the website: the app shows it immediately, no app update |

Run `npx cap sync` from `apps/mobile`. The source images were made from
`design/HOP-Logo-Pack/03-Icon-Only/hop-icon.png`.

## Building and releasing (needs a Mac with Xcode, and Android Studio)

1. `npm install` at the repo root, then in `apps/mobile`: `npx cap sync`.
2. **iPhone:** `npm run ios -w @hop/mobile` opens Xcode. Pick a simulator and Run. To release, set
   the Team under Signing & Capabilities (needs the Apple Developer account), bump the version, then
   Product → Archive → Distribute → App Store Connect.
3. **Android:** `npm run android -w @hop/mobile` opens Android Studio. Run on an emulator. To
   release: Build → Generate Signed App Bundle (keep the upload key safe, it can't be replaced
   easily), upload the `.aab` in Google Play Console.

## Not done yet

- **Push notifications.** Not built. Needs the Apple Developer account (APNs key) and a Firebase
  project (Android), plus server code to send (`packages/shared/src/server/integrations/push.ts`
  is a `TODO(IT)` stub). Apple often rejects apps that only show a website (guideline 4.2);
  push notifications and the camera are the native features that make the case. Plan to build push
  before the first App Store submission.
- **Simulator-tested 2026-12-08, not yet on a real phone.** The app launches on the iPhone 18 Pro
  simulator (iOS 27.2) and the Android emulator (API 37). The chooser shows, and HOP Client opens
  the live site inside the app. On Android, Switch app was tapped and goes back to the chooser.
  Still to check: the Rep App camera on a real phone, and every portal's status-bar spacing.
  Three fixes were needed to get here:
  - The iOS Swift package has no 8.3.8 tag, so Capacitor is pinned to 8.3.7.
  - iOS 27 won't launch apps without the scene lifecycle. The fix is the `SceneDelegate` at the
    bottom of `AppDelegate.swift` and `UIApplicationSceneManifest` in `Info.plist`.
  - Android Studio ships Java 25, which needs the Gradle wrapper at 9.1.0. AGP stays at 8.13.
  From the command line, without switching the Mac's default, build with
  `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer` (iOS), or with
  `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` (Android).
- **Store listings.** Screenshots, description, privacy "nutrition label" (Apple) and data-safety
  form (Google), support URL, and a demo account for Apple's reviewers (they must be able to sign
  in to every portal on the chooser).
