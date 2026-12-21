// Turns `npx expo export -p android` output into a static Expo Updates
// manifest that GitHub Pages can serve, so the Android app updates itself.
//
//   node scripts/ota-manifest.mjs <export dir> <out dir> <public url of out dir> <expo config json>
//
// Assets are copied as <md5>.<ext> next to manifest.json. The installed app
// reads manifest.json on launch, downloads anything new, and switches to it
// on the next start. The Android build patches expo-updates to accept a
// response without the `expo-protocol-version` header (Pages cannot set it).
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [exportDir, outDir, publicUrl, configPath] = process.argv.slice(2);
if (!exportDir || !outDir || !publicUrl || !configPath) {
  console.error('usage: ota-manifest.mjs <export dir> <out dir> <public url> <expo config json>');
  process.exit(1);
}

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
  ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', json: 'application/json',
};

const metadataBuf = readFileSync(join(exportDir, 'metadata.json'));
const metadata = JSON.parse(metadataBuf.toString('utf8'));
const android = metadata.fileMetadata?.android;
if (!android?.bundle) throw new Error('No Android bundle in the export');
const expoConfig = JSON.parse(readFileSync(configPath, 'utf8'));
const runtimeVersion = expoConfig.runtimeVersion;
if (typeof runtimeVersion !== 'string') throw new Error('app.json needs a plain string runtimeVersion');

mkdirSync(outDir, { recursive: true });
const base = publicUrl.replace(/\/$/, '');

function asset(filePath, ext, launch) {
  const buf = readFileSync(join(exportDir, filePath));
  const key = createHash('md5').update(buf).digest('hex');
  const suffix = launch ? 'bundle' : ext;
  const name = `${key}.${suffix}`;
  copyFileSync(join(exportDir, filePath), join(outDir, name));
  return {
    hash: createHash('sha256').update(buf).digest('base64url'),
    key,
    fileExtension: `.${suffix}`,
    contentType: launch ? 'application/javascript' : MIME[ext] ?? 'application/octet-stream',
    url: `${base}/${name}`,
  };
}

const id = createHash('sha256').update(metadataBuf).digest('hex');
const uuid = `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20, 32)}`;

const manifest = {
  id: uuid,
  createdAt: new Date().toISOString(),
  runtimeVersion,
  launchAsset: asset(android.bundle, null, true),
  assets: android.assets.map((a) => asset(a.path, a.ext, false)),
  metadata: {},
  extra: { expoClient: expoConfig },
};

writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest));
console.log(`Update ${uuid} for runtime ${runtimeVersion}: ${manifest.assets.length} assets`);
