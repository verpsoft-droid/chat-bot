/**
 * Include the standalone documentation portal in Nitro's static asset output.
 * Wrangler uploads `.output/public`, so source files kept in `docs/` must be
 * copied there after every build.
 */
import { cp, mkdir, rm, stat } from "node:fs/promises";
import { resolve } from "node:path";

const source = resolve(process.cwd(), "docs");
const outputDirectories = [
  { path: resolve(process.cwd(), ".output/public"), optional: false },
  { path: resolve(process.cwd(), ".vercel/output/static"), optional: true },
];

const sourceStats = await stat(source).catch(() => null);
if (!sourceStats?.isDirectory()) {
  throw new Error(`Documentation source directory not found: ${source}`);
}

for (const { path: outputDirectory, optional } of outputDirectories) {
  const outputStats = await stat(outputDirectory).catch(() => null);
  if (optional && !outputStats?.isDirectory()) continue;

  const destination = resolve(outputDirectory, "docs");
  await mkdir(outputDirectory, { recursive: true });
  await rm(destination, { recursive: true, force: true });
  await cp(source, destination, { recursive: true });
  console.log(`Copied documentation assets to ${destination}`);
}
