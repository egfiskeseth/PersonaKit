import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";

/** The widget's own class name; only the real widget build contains it. */
const MARKER = "persona-devtools-widget";
const SCANNED = /\.(m?js|cjs|html)$/;

async function* files(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (SCANNED.test(entry.name)) yield path;
  }
}

/**
 * `persona-devtools check [dir]`: fails when the widget is in a production build. Run it after
 * the app's build, in CI and as the last step of setting the package up.
 */
export async function check(dir = "dist"): Promise<number> {
  try {
    if (!(await stat(dir)).isDirectory()) throw new Error();
  } catch {
    console.error(`No build at ${dir}. Build for production first, or name the output folder: persona-devtools check .next`);
    return 2;
  }
  const found: string[] = [];
  let scanned = 0;
  for await (const file of files(dir)) {
    scanned += 1;
    if ((await readFile(file, "utf8")).includes(MARKER)) found.push(relative(process.cwd(), file));
  }
  if (found.length > 0) {
    console.error(`The persona-devtools widget is in the production build:\n${found.map((f) => `  ${f}`).join("\n")}`);
    console.error(
      "Build with NODE_ENV=production so the \"production\" export condition picks the stub, and check that nothing imports a file inside the package's dist folder directly.",
    );
    return 1;
  }
  console.log(`OK: ${scanned} files in ${dir}, no persona-devtools widget.`);
  return 0;
}
