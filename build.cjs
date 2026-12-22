const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
process.chdir(__dirname);

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trimEnd();
const output = 'dist/WallpapersX-Setup.cmd';
const files = [
  'manifest.json', 'core.js', 'background.js', 'options.html',
  'popup.html', 'popup.css', 'popup.js', 'README.md',
  'icons/16.png', 'icons/32.png', 'icons/48.png', 'icons/128.png'
];
let cmd = read('setup/header.cmd.in') + '\n\n';
for (const browser of ['Chromium', 'Firefox']) {
  for (const file of files) {
    const src = path.join('extensions', browser, file);
    const content = file.endsWith('.png') ? fs.readFileSync(src, 'base64') : read(src);
    if (/^@@END$/m.test(content)) throw Error('Invalid setup delimiter in ' + src);
    if (file === 'core.js' && !content.startsWith('const defaults=')) {
      throw Error('The setup expects the first line to contain the defaults');
    }
    cmd += '@@FILE ' + browser + '/' + file + '\n' + content + '\n@@END\n';
  }
}
cmd += '@@GUIDE\n' + read('setup/guide.txt') + '\n';
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(output, cmd.replace(/\n/g, '\r\n'));
fs.writeFileSync('dist/READ ME.txt', read('setup/READ ME.txt').replace(/\n/g, '\r\n') + '\r\n');
if (process.platform === 'win32') {
  execFileSync('tar.exe', ['-a', '-cf', 'dist/WallpapersX-Setup.zip', '-C', 'dist',
    'WallpapersX-Setup.cmd', 'READ ME.txt'
  ], { stdio: 'inherit' });
}
console.log('Built ' + output);
