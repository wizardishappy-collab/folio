/**
 * Clear the previous front-end build before Vite writes new output.
 *
 * Vite's built-in `emptyOutDir` fails outright when any entry is still open
 * (for example an Explorer window browsing a folder someone copied out of
 * `dist`, or a running executable). We remove everything we can and leave the
 * rest in place, so a release build is never blocked by a transient lock.
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

if (!existsSync("dist")) process.exit(0);

let kept = 0;
for (const name of readdirSync("dist")) {
  try {
    rmSync(join("dist", name), { recursive: true, force: true });
  } catch {
    kept++;
  }
}

if (kept > 0) {
  console.log(
    `clean-dist: kept ${kept} in-use entr${kept === 1 ? "y" : "ies"}`,
  );
}
