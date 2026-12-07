import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

test('index.html has no duplicate element IDs and includes Focus + Habit containers', () => {
  const html = read('index.html');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  const dupes = [];
  for (const id of ids) {
    if (seen.has(id)) dupes.push(id);
    seen.add(id);
  }
  assert.deepEqual(dupes, [], `Duplicate DOM IDs found: ${dupes.join(', ')}`);

  for (const requiredId of [
    'app', 'sb', 'sb-nav', 'mhd', 'ttl', 'v', 'bt', 'pomo', 'dl', 'ui', 'toasts',
    'hb-pool', 'hbApp', 'hbModals', 'hero', 'pager', 'list', 'yesterdayList', 'stats',
    'addbtn', 'addModal', 'editModal', 'rankSheet', 'rankGalleryModal', 'toast'
  ]) {
    assert.ok(seen.has(requiredId), `Missing required ID #${requiredId}`);
  }

  const btSection = html.match(/<nav[^>]*id="bt"[\s\S]*?<\/nav>/)?.[0] || '';
  const btButtons = [...btSection.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(btButtons, ['plan', 'tasks', 'quarter', 'habit', 'pomo', 'matrix', 'stats']);

  const scriptSrcs = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(scriptSrcs, [
    'focus/focus-core.js',
    'focus/focus-ui.js',
    'focus/focus-pickers.js',
    'focus/focus-views.js',
    'focus/focus-actions.js',
    'focus/focus-quarter.js',
    'focus/focus-pomodoro.js',
    'focus/focus-float.js',
    'focus/focus-calendar.js',
    'focus/focus-dnd.js',
    'focus/focus-sync.js',
    'app.js'
  ]);
});

test('Habit CSS files are scoped under .hb-root with no global selector leaks', () => {
  const cssFiles = [
    'habit/css/base.css',
    'habit/css/cards.css',
    'habit/css/modals.css',
    'habit/css/themes.css',
    'habit/css/stats.css'
  ];
  for (const file of cssFiles) {
    const raw = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/(^|[,}\s]):root\b/.test(raw), false, `${file} contains unscoped :root`);
    assert.equal(/\[data-theme\b/.test(raw), false, `${file} still uses legacy [data-theme]`);
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (/^\*\s*[,{]/.test(t)) {
        assert.fail(`${file} contains unscoped bare * selector: ${t}`);
      }
    }
  }

  const focusCss = read('focus/focus.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/^\s*\.now\b/m.test(focusCss), false, 'focus/focus.css must scope .now inside .tl');
  assert.equal(/^\s*\.bl(?:::|\s*\{)/m.test(focusCss), false, 'focus/focus.css must scope .bl inside .blk');
  assert.equal(/^\s*\.fl(?:\s*>|\s*\{)/m.test(focusCss), false, 'focus/focus.css must scope .fl inside .db-g');
  assert.equal(/^\s*\.ring(?:\.| >|\s*\{)/m.test(focusCss), false, 'focus/focus.css must scope .ring inside .pm-full/.pp-main');
});

test('Firebase default app sharing and root paths are configured cleanly', () => {
  const focusSync = read('focus/focus-sync.js');
  const habitSync = read('habit/js/sync.js');
  assert.ok(focusSync.includes('A_.getApps().length?A_.getApp():A_.initializeApp(CFG)'));
  assert.ok(habitSync.includes('appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(firebaseConfig)'));

  const server = read('server.js');
  const redirectIdx = server.indexOf("'/focus/focus.html'");
  const staticIdx = server.indexOf('express.static');
  assert.ok(redirectIdx > -1 && staticIdx > -1 && redirectIdx < staticIdx, 'Legacy /focus redirects must precede express.static');

  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Focus');
  assert.equal(manifest.start_url, './');
  assert.ok(manifest.shortcuts.some(s => s.url === './?view=habit'));
});

test('Focus ?view= query initialization and quarter bounds calculation work accurately', () => {
  const core = read('focus/focus-core.js');
  const makeCtx = search => {
    const store = new Map();
    const ctx = {
      location: { search },
      innerWidth: 1200,
      document: { querySelector: () => null, querySelectorAll: () => [] },
      localStorage: {
        getItem: k => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, String(v))
      },
      cloudSave: () => {},
      remind: () => {},
      gSync: () => {},
      setTimeout,
      clearTimeout,
      Date,
      Math,
      JSON,
      URLSearchParams
    };
    vm.runInNewContext(`${core}\n;this.__out = { view, tmode, TT, q12QuarterBounds };`, ctx);
    return ctx.__out;
  };

  assert.equal(makeCtx('').view, 'plan');
  assert.equal(makeCtx('?view=habit').view, 'habit');
  assert.equal(makeCtx('?view=quarter').view, 'quarter');
  const matrixCtx = makeCtx('?view=matrix');
  assert.equal(matrixCtx.view, 'today');
  assert.equal(matrixCtx.tmode, 'matrix');
  assert.equal(matrixCtx.TT.habit, 'Thói quen');

  assert.deepEqual({ ...matrixCtx.q12QuarterBounds(2026, 1) }, {
    y: 2026,
    q: 1,
    start: '2026-01-01',
    end: '2026-03-31',
    name: 'Quý 1 / 2026'
  });
  assert.deepEqual({ ...matrixCtx.q12QuarterBounds(2026, 4) }, {
    y: 2026,
    q: 4,
    start: '2026-10-01',
    end: '2026-12-31',
    name: 'Quý 4 / 2026'
  });
});

test('isActiveBlock hides stale past blocks and setTaskDue moves or cleans blocks on due change', () => {
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const activeBlockLine = views.match(/const isActiveBlock=[^\n]+/)[0];
  const setTaskDueFn = actions.match(/function setTaskDue\(t,newDue\)\{[\s\S]*?\n\}/)[0];

  const deletedEvs = [];
  const tasks = [
    { id: 'doneTask', done: true, due: '2026-12-05', rep: '' },
    { id: 'movedTask', done: false, due: '2026-12-07', rep: '' },
    { id: 'overdueTask', done: false, due: '2026-12-05', rep: '' },
    { id: 'futureTask', done: false, due: '2026-12-10', rep: '' },
    { id: 'repTask', done: false, due: '2026-12-07', rep: 'd' }
  ];
  const blocks = [
    { id: 'b1', tid: 'doneTask', day: '2026-12-05', s: 540, d: 60 },
    { id: 'b2', tid: 'movedTask', day: '2026-12-05', s: 600, d: 60 },
    { id: 'b3', tid: 'overdueTask', day: '2026-12-05', s: 660, d: 60 },
    { id: 'b4', tid: 'futureTask', day: '2026-12-07', s: 720, d: 60 },
    { id: 'b5', tid: 'repTask', day: '2026-12-06', s: 780, d: 60 },
    { id: 'b6', tid: 'movedTask', day: '2026-12-06', s: 840, d: 60, ev: 'ev6' }
  ];

  const ctx = {
    S: { tasks, blocks },
    task: id => tasks.find(t => t.id === id),
    dstr: () => '2026-12-07',
    gDel: b => { if (b?.ev) deletedEvs.push(b.ev); },
    Date,
    Set
  };
  vm.runInNewContext(`${activeBlockLine}\n${setTaskDueFn}\nthis.__out = { isActiveBlock, setTaskDue };`, ctx);
  const { isActiveBlock, setTaskDue } = ctx.__out;

  // Completed task block is inactive
  assert.equal(isActiveBlock(blocks[0]), false);
  // Stale past block whose task due moved away from 2026-12-05 is inactive
  assert.equal(isActiveBlock(blocks[1]), false);
  assert.equal(isActiveBlock(blocks[5]), false);
  // Incomplete overdue task still due on 2026-12-05 remains active
  assert.equal(isActiveBlock(blocks[2]), true);
  // Future-due task scheduled onto today (2026-12-07) remains active
  assert.equal(isActiveBlock(blocks[3]), true);
  // Recurring task past block before current due remains inactive
  assert.equal(isActiveBlock(blocks[4]), false);

  // Moving overdueTask from 2026-12-05 to 2026-12-07 moves its block to 2026-12-07
  setTaskDue(tasks[2], '2026-12-07');
  assert.equal(tasks[2].due, '2026-12-07');
  assert.equal(blocks[2].day, '2026-12-07');

  // Clearing due date on a task with a block on its old due date removes that block cleanly
  tasks[1].blocksCheck = true;
  ctx.S.blocks.push({ id: 'b7', tid: 'movedTask', day: '2026-12-07', s: 900, d: 60, ev: 'ev7' });
  setTaskDue(tasks[1], '');
  assert.equal(tasks[1].due, '');
  assert.equal(ctx.S.blocks.some(b => b.id === 'b7'), false);
  assert.deepEqual(deletedEvs, ['ev7']);
});

test('Habit view containers expand beyond 100dvh without clipping background', () => {
  const focusCss = read('focus/focus.css');
  assert.ok(focusCss.includes('body.vh #v { flex: 1 0 auto; min-height: auto;'), 'body.vh #v must not clamp height with min-height: 0 and flex: 1');
  assert.ok(focusCss.includes('body.vh #hbApp { flex: 1 0 auto;'), 'body.vh #hbApp must grow to enclose full scrollable content');
  assert.ok(focusCss.includes('body.vh main:has(#hbApp[data-hb-theme="dark"])'), 'body.vh main must match Habit dark theme');
});
