const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const repo = process.env.REPO || '';
const runNumber = process.env.RUN_NUMBER || '1';
const commitSha = process.env.COMMIT_SHA || '';
const commitMsg = process.env.COMMIT_MSG || 'Automated Sky Launcher build';

const outDir = path.resolve(process.cwd(), 'release-files');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function sha1File(fileName) {
  if (!fileName) return null;
  const fullPath = path.join(outDir, fileName);
  if (!fs.existsSync(fullPath)) return null;
  const data = fs.readFileSync(fullPath);
  return crypto.createHash('sha1').update(data).digest('hex');
}

const files = fs.readdirSync(outDir);
const winExe =
  process.env.WIN_EXE ||
  files.find((f) => f === 'Sky-Launcher-Windows-Setup.exe') ||
  files.find((f) => f.endsWith('.exe')) ||
  '';
const linuxAppImage =
  process.env.LINUX_APPIMAGE ||
  files.find((f) => f === 'Sky-Launcher-Linux.AppImage') ||
  files.find((f) => f.endsWith('.AppImage')) ||
  '';
const linuxDeb =
  process.env.LINUX_DEB ||
  files.find((f) => f === 'Sky-Launcher-Linux.deb') ||
  files.find((f) => f.endsWith('.deb')) ||
  '';

const skyClient121 =
  files.find((f) => f === 'sky-client-1.21.x.jar') ||
  files.find((f) => f === 'sky-client.jar') ||
  '';
const skyClient26 = files.find((f) => f === 'sky-client-26.x.jar') || '';

// Use the rolling `latest` tag URL directly so clients avoid redirect latency
// and space-to-dot filename sanitization issues on GitHub Releases.
const baseDl = `https://github.com/${repo}/releases/download/latest`;
const toUrl = (name) => (name ? `${baseDl}/${encodeURIComponent(name)}` : null);

const manifest = {
  version: `1.0.${runNumber}`,
  buildNumber: Number(runNumber),
  commitSha,
  notes: commitMsg,
  windowsExeUrl: toUrl(winExe),
  windowsExeSha1: sha1File(winExe),
  linuxAppImageUrl: toUrl(linuxAppImage),
  linuxAppImageSha1: sha1File(linuxAppImage),
  linuxDebUrl: toUrl(linuxDeb),
  linuxDebSha1: sha1File(linuxDeb),
  skyClient121Url: toUrl(skyClient121),
  skyClient121Sha1: sha1File(skyClient121),
  skyClient26Url: toUrl(skyClient26),
  skyClient26Sha1: sha1File(skyClient26),
};

const outPath = path.join(outDir, 'latest-update.json');
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n');
console.log('Generated update manifest at', outPath, ':\n', JSON.stringify(manifest, null, 2));
