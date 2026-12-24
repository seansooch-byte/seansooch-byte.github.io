// The shared illustration library for lessons built from classic scripts (adh-water-balance): load this
// module before them, <script type="module" src="/lab/kit/art/global.js">, and read window.LabArt.
// Module and defer scripts run in document order from one queue, so LabArt exists before they run.
// Every module is spread into one namespace; a name means one thing across the library (tools/lab-art-test.mjs
// checks it), so the spread never overwrites one module's export with another's.
import * as core from './core.js';
import * as chart from './chart.js';
import * as heart from './heart.js';
import * as vessels from './vessels.js';
import * as cell from './cell.js';
import * as blood from './blood.js';
import * as kidney from './kidney.js';
import * as lung from './lung.js';
import * as molecules from './molecules.js';
import * as body from './body.js';
window.LabArt = Object.freeze({ ...core, ...chart, ...heart, ...vessels, ...cell, ...blood, ...kidney, ...lung, ...molecules, ...body });
