// Turns a browser's user agent into "Chrome on Mac". Order matters: most browsers also name the ones they copy.
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera|OPiOS\//, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\/|Chromium\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "Chromebook"],
  [/Macintosh|Mac OS X/, "Mac"],
  [/Linux|X11/, "Linux"],
];

const match = (list: [RegExp, string][], text: string) => list.find(([pattern]) => pattern.test(text))?.[1];

export function deviceName(userAgent: string | null) {
  const browser = match(BROWSERS, userAgent ?? "");
  const system = match(SYSTEMS, userAgent ?? "");
  const handheld = system === "iPhone" || system === "Android" || system === "iPad";
  if (!browser) return { name: system ? `Unknown browser on ${system}` : "Unknown browser", handheld };
  return { name: system ? `${browser} on ${system}` : browser, handheld };
}
