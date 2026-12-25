// The one plan of the place is in v5/colonnade.js; this hands it to the tools.
import fs from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export function load() { const w = {}; vm.runInNewContext(fs.readFileSync(ROOT + 'v5/colonnade.js', 'utf8'), { window: w, console }); return w.Colonnade; }
