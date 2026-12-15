const fs = require('fs');
const path = require('path');

const repo = process.env.REPO || '';
const runNumber = process.env.RUN_NUMBER || '1';
const commitSha = process.env.COMMIT_SHA || '';
const commitMsg = process.env.COMMIT_MSG || 'Automated Sky Launcher build';
const winExe = process.env.WIN_EXE || '';
const linuxAppImage = process.env.LINUX_APPIMAGE || '';
const linuxDeb = process.env.LINUX_DEB || '';

const baseDl = `https://github.com/${repo}/releases/latest/download`;
const toUrl = (name) => (name ? `${baseDl}/${encodeURIComponent(name)}` : null);

const manifest = {
  version: `1.0.${runNumber}`,
  buildNumber: Number(runNumber),
  commitSha,
  notes: commitMsg,
  windowsExeUrl: toUrl(winExe),
  linuxAppImageUrl: toUrl(linuxAppImage),
  linuxDebUrl: toUrl(linuxDeb),
};

const outDir = path.resolve(process.cwd(), 'release-files');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
const outPath = path.join(outDir, 'latest-update.json');
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n');
console.log('Generated update manifest at', outPath, ':\n', JSON.stringify(manifest, null, 2));
