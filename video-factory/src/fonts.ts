import { continueRender, delayRender } from "remotion";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import "@fontsource/jetbrains-mono/latin-500.css";

const FACES = [
  "400 64px Inter",
  "600 64px Inter",
  "700 64px Inter",
  "800 64px Inter",
  "600 72px Fraunces",
  "700 72px Fraunces",
  "500 28px 'JetBrains Mono'",
];

if (typeof document !== "undefined") {
  const handle = delayRender("Loading factory fonts");
  Promise.all(FACES.map((face) => document.fonts.load(face)))
    .catch(() => undefined)
    .finally(() => {
      continueRender(handle);
    });
}
