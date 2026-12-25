'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Read only the trusted, checked-in wizard output. Never run project code from the game under test.
const { files } = require('../editor/new-project-template.json');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'maverick-contract-'));
process.once('exit', () => fs.rmSync(directory, { recursive: true, force: true }));
for (const entry of files) {
  if (!/^tools\/project(?:-[a-z-]+)?\.cjs$/.test(entry.path)) continue;
  fs.writeFileSync(path.join(directory, path.basename(entry.path)), entry.text, { flag: 'wx' });
}
module.exports = require(path.join(directory, 'project.cjs'));
