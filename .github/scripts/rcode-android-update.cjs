const { createHash, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const [source, output, runtimeVersion, tag, configFile] = process.argv.slice(2);
if (!/^[a-f0-9]{32,128}$/i.test(runtimeVersion) || !/^v\d{8}\.\d+\.\d+$/.test(tag)) {
  throw new Error("Missing Android fingerprint or invalid release tag");
}
const { android } = JSON.parse(
  fs.readFileSync(path.join(source, "metadata.json"), "utf8"),
).fileMetadata;
const expoClient = JSON.parse(fs.readFileSync(configFile, "utf8"));
if (expoClient.version !== tag.slice(1) || expoClient.extra?.appVariant !== "preview") {
  throw new Error("Android export does not match the release");
}
const base = `https://github.com/csu-eis/rcode/releases/download/${tag}`;
fs.mkdirSync(output, { recursive: true });
function asset(file, ext, contentType) {
  const bytes = fs.readFileSync(path.join(source, file));
  if (!bytes.length || !/^[a-z0-9]+$/i.test(ext)) throw new Error(`Invalid asset: ${file}`);
  const digest = createHash("sha256").update(bytes).digest();
  // Expo resolves images by the Metro asset key. The download hash is independent.
  const key = ext === "bundle" ? digest.toString("hex") : path.basename(file);
  if (!/^[a-f0-9]+$/.test(key)) throw new Error("Invalid Metro asset key");
  const name = `android-${key}.${ext}`;
  fs.writeFileSync(path.join(output, name), bytes);
  return {
    key,
    hash: digest.toString("base64url"),
    fileExtension: "." + ext,
    contentType,
    url: base + "/" + name,
  };
}
const types = {
  jpg: "image/jpeg",
  png: "image/png",
  xml: "application/xml",
  webp: "image/webp",
  ttf: "font/ttf",
};
const manifest = {
  id: randomUUID(),
  createdAt: new Date().toISOString(),
  runtimeVersion,
  launchAsset: asset(android.bundle, "bundle", "application/javascript"),
  assets: android.assets.map(({ path, ext }) =>
    asset(path, ext, types[ext] ?? "application/octet-stream"),
  ),
  metadata: {},
  extra: { expoClient },
};
fs.writeFileSync(path.join(output, `android-${runtimeVersion}.json`), JSON.stringify(manifest));
