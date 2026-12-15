const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const ver = process.env.BUILD_VER || '1.0.0';

const confPath = path.join(root, 'sky-launcher/src-tauri/tauri.conf.json');
if (fs.existsSync(confPath)) {
  const conf = JSON.parse(fs.readFileSync(confPath, 'utf8'));
  conf.version = ver;
  fs.writeFileSync(confPath, JSON.stringify(conf, null, 2) + '\n');
  console.log(`Updated ${confPath} version to ${ver}`);
}

const cargoPath = path.join(root, 'sky-launcher/src-tauri/Cargo.toml');
if (fs.existsSync(cargoPath)) {
  const cargo = fs
    .readFileSync(cargoPath, 'utf8')
    .replace(/^version\s*=\s*"[^"]+"/m, `version = "${ver}"`);
  fs.writeFileSync(cargoPath, cargo);
  console.log(`Updated ${cargoPath} version to ${ver}`);
}
