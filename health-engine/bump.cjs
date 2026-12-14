// Usage: node bump.cjs 4.0
// Sets the app version shown in the header/Settings and busts caches (index.html, sw.js, js/app.js).
const fs = require('fs');
const path = require('path');

const v = process.argv[2];
if (!v || !/^\d+\.\d+$/.test(v)) {
    console.error('Usage: node bump.cjs <major.minor>, e.g. node bump.cjs 4.0');
    process.exit(1);
}
const edits = {
    'index.html': [[/v=\d+\.\d+/g, `v=${v}`], [/>v\d+\.\d+</g, `>v${v}<`]],
    'sw.js': [[/ss-tracker-v\d+\.\d+/g, `ss-tracker-v${v}`], [/v=\d+\.\d+/g, `v=${v}`]],
    'js/app.js': [[/APP_VERSION = '[^']*'/, `APP_VERSION = '${v}'`]]
};
for (const [file, rules] of Object.entries(edits)) {
    const p = path.join(__dirname, file);
    let s = fs.readFileSync(p, 'utf8');
    for (const [re, rep] of rules) s = s.replace(re, rep);
    fs.writeFileSync(p, s);
    console.log('Bumped', file, 'to', v);
}
