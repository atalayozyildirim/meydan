import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const manifestPath = path.join(root, ".next", "build-manifest.json");
const staticDir = path.join(root, ".next", "static");

const patterns = [
  {
    from: '||Function("return this")()',
    to: "||globalThis",
  },
  {
    from: "||Function('return this')()",
    to: "||globalThis",
  },
];

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

async function collectStaticJavaScriptFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectStaticJavaScriptFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(entryPath);
    }
  }

  return files;
}

const manifest = await readJson(manifestPath);
const polyfills = Array.isArray(manifest.polyfillFiles) ? manifest.polyfillFiles : [];
const staticFiles = await collectStaticJavaScriptFiles(staticDir);
const files = new Set([
  ...polyfills
    .filter((asset) => asset.endsWith(".js") && !asset.endsWith(".module.js"))
    .map((asset) => path.join(root, ".next", asset)),
  ...staticFiles,
]);

let replacements = 0;

for (const assetPath of files) {
  const source = await readFile(assetPath, "utf8");
  let nextSource = source;

  for (const pattern of patterns) {
    const before = nextSource;
    nextSource = nextSource.split(pattern.from).join(pattern.to);
    if (nextSource !== before) replacements += 1;
  }

  if (nextSource !== source) {
    await writeFile(assetPath, nextSource);
  }
}

console.log(
  replacements
    ? `Sanitized ${replacements} CSP-unsafe generated fallback(s).`
    : "No CSP-unsafe generated fallbacks found.",
);
