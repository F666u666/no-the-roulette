type LandscapeLock = ScreenOrientation & { lock?: (value: 'landscape') => Promise<void> };

// The web manifest is a preference. In an installed app, request both
// landscape directions. Never require fullscreen, reload, or block a tap.
export function preferLandscape() {
  if (!window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches)
    return;
  try {
    const orientation = window.screen?.orientation as LandscapeLock | undefined;
    void orientation?.lock?.('landscape').catch(() => {});
  } catch {
    /* The CSS viewport also works when native locking is denied. */
  }
}
