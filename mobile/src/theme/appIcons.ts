// The alternate app icons (D150, board 31 "Uygulama simgesi"), in the board's order after the
// default. Plain values: app.config.ts reads them too. The file of each is
// assets/icons/<name in lower case>.png (and -foreground.png for Android).
export const APP_ICONS = ['Yilbasi', 'Ramazan', 'Ilkbahar', 'Yaz', 'Sonbahar', 'Kis'] as const;
export type AppIcon = (typeof APP_ICONS)[number];
