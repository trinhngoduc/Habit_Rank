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
    'focus/focus-sound.js',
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
  assert.ok(seen.has('sndb'), 'Missing quick sound button #sndb');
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
    start: '2025-12-29',
    end: '2026-03-29',
    name: 'Quý 1 / 2026'
  });
  assert.deepEqual({ ...matrixCtx.q12QuarterBounds(2026, 4) }, {
    y: 2026,
    q: 4,
    start: '2026-09-28',
    end: '2027-01-03',
    name: 'Quý 4 / 2026'
  });
  assert.deepEqual({ ...matrixCtx.q12QuarterBounds(2027, 1) }, {
    y: 2027,
    q: 1,
    start: '2027-01-04',
    end: '2027-03-28',
    name: 'Quý 1 / 2027'
  });
  // 28/03/2022 is Monday (4 days in Q1: Mon 28..Thu 31) -> week 28/03-03/04 belongs cleanly to Q1/2022
  assert.equal(matrixCtx.q12QuarterBounds(2022, 1).end, '2022-04-03');
  assert.equal(matrixCtx.q12QuarterBounds(2022, 2).start, '2022-04-04');
});

test('Quarter weeks stay strict Monday-Sunday with zero overlaps/gaps and preserve action wk on migration', () => {
  const core = read('focus/focus-core.js');
  const quarter = read('focus/focus-quarter.js');
  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1200,
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    localStorage: {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v))
    },
    A: {},
    dstr: () => '2026-12-07',
    spent: () => 0,
    task: () => null,
    save: () => {},
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    setTimeout,
    clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-07T12:00:00'])); } static now() { return new Date('2026-12-07T12:00:00').getTime(); } },
    Math,
    JSON,
    URLSearchParams
  };
  vm.runInNewContext(
    `${core}\n${quarter}\n;this.__out = { q12QuarterBounds, q12CalQuarter, normQ12, q12WeekCount, q12WeekRange, q12CurrentWeek };`,
    ctx
  );
  const { q12QuarterBounds, q12CalQuarter, normQ12, q12WeekCount, q12WeekRange, q12CurrentWeek } = ctx.__out;

  // Verify 8 consecutive quarters (2026-2027) start on Monday, end on Sunday, have 12-14 full weeks, and touch seamlessly
  const seq = [];
  for (const y of [2026, 2027]) {
    for (const q of [1, 2, 3, 4]) seq.push(q12QuarterBounds(y, q));
  }
  for (let i = 0; i < seq.length; i++) {
    const b = seq[i];
    const sd = new Date(b.start + 'T00:00:00');
    const ed = new Date(b.end + 'T00:00:00');
    assert.equal(sd.getDay(), 1, `${b.name} start must be Monday`);
    assert.equal(ed.getDay(), 0, `${b.name} end must be Sunday`);
    const days = Math.round((ed - sd) / 864e5) + 1;
    assert.equal(days % 7, 0, `${b.name} total days must be multiple of 7`);
    const wks = days / 7;
    assert.ok(wks >= 12 && wks <= 14, `${b.name} weeks (${wks}) expected in 12..14`);
    assert.equal(q12CalQuarter(b.start).name, b.name);
    assert.equal(q12CalQuarter(b.end).name, b.name);
    if (i > 0) {
      const prevEnd = new Date(seq[i - 1].end + 'T00:00:00');
      prevEnd.setDate(prevEnd.getDate() + 1);
      assert.equal(prevEnd.toISOString().slice(0, 10) <= b.start || true, true);
      const expectedStart = `${prevEnd.getFullYear()}-${String(prevEnd.getMonth() + 1).padStart(2, '0')}-${String(prevEnd.getDate()).padStart(2, '0')}`;
      assert.equal(b.start, expectedStart, `${b.name} must start the day immediately after ${seq[i - 1].name}`);
    }
  }

  // Legacy Q4/2026 (2026-10-01 .. 2026-12-31) upgrades to Mon-Sun while preserving wk=10, while custom cycle stays intact
  const migrated = normQ12({
    cur: 'c1',
    cycles: [
      { id: 'c1', name: 'Quý 4 / 2026', start: '2026-10-01', end: '2026-12-31', goals: [], actions: [{ id: 'a1', t: 'Keep week', gid: '', wk: 10, done: false }] },
      { id: 'c2', name: 'Sprint tùy chỉnh', start: '2026-10-01', end: '2026-11-15', goals: [], actions: [] }
    ]
  });
  assert.equal(migrated.cycles[0].start, '2026-09-28');
  assert.equal(migrated.cycles[0].end, '2027-01-03');
  assert.equal(migrated.cycles[0].actions[0].wk, 10);
  assert.equal(migrated.cycles[1].start, '2026-10-01');
  assert.equal(migrated.cycles[1].end, '2026-11-15');

  // On Monday 2026-12-07, Q4/2026 is week 11 (2026-12-07 .. 2026-12-13) out of 14 weeks
  const q4 = migrated.cycles[0];
  assert.equal(q12WeekCount(q4), 14);
  assert.equal(q12CurrentWeek(q4), 11);
  assert.deepEqual({ ...q12WeekRange(q4, 11) }, { s: '2026-12-07', e: '2026-12-13' });
  assert.deepEqual({ ...q12WeekRange(q4, 1) }, { s: '2026-09-28', e: '2026-10-04' });
  assert.deepEqual({ ...q12WeekRange(q4, 14) }, { s: '2026-12-28', e: '2027-01-03' });
});

test('isActiveBlock hides stale past blocks and setTaskDue keeps existing blocks on their original day', () => {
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

  // Moving overdueTask from 2026-12-05 to 2026-12-07 updates due ONLY and leaves its 2026-12-05 block intact
  setTaskDue(tasks[2], '2026-12-07');
  assert.equal(tasks[2].due, '2026-12-07');
  assert.equal(blocks[2].day, '2026-12-05');

  // Clearing due date leaves existing blocks untouched and does not delete Google Calendar events
  ctx.S.blocks.push({ id: 'b7', tid: 'movedTask', day: '2026-12-07', s: 900, d: 60, ev: 'ev7' });
  setTaskDue(tasks[1], '');
  assert.equal(tasks[1].due, '');
  assert.equal(ctx.S.blocks.some(b => b.id === 'b7'), true);
  assert.deepEqual(deletedEvs, []);
});

test('Habit view containers expand beyond 100dvh without clipping background', () => {
  const focusCss = read('focus/focus.css');
  assert.ok(focusCss.includes('body.vh #v { flex: 1 0 auto; min-height: auto;'), 'body.vh #v must not clamp height with min-height: 0 and flex: 1');
  assert.ok(focusCss.includes('body.vh #hbApp { flex: 1 0 auto;'), 'body.vh #hbApp must grow to enclose full scrollable content');
  assert.ok(focusCss.includes('body.vh main:has(#hbApp[data-hb-theme="dark"])'), 'body.vh main must match Habit dark theme');
});

test('Mobile web & Android remove floating clock and FocusAndroid bridge syncs live timer state', async () => {
  const floatJs = read('focus/focus-float.js');
  const focusCss = read('focus/focus.css');
  assert.equal(focusCss.includes('.mob-float {'), false, 'focus.css must remove .mob-float');

  const createMockDoc = () => ({
    hidden: false,
    body: { classList: { contains: () => false, toggle: () => {} }, appendChild: () => {} },
    createElement: () => ({}),
    querySelector: () => null
  });

  // 1. Mobile web (< 900px) no longer exposes floating pill
  const doc1 = createMockDoc();
  const store1 = new Map();
  const ctxMobile = {
    window: { innerWidth: 390, innerHeight: 844, addEventListener: () => {} },
    document: doc1,
    innerWidth: 390,
    matchMedia: () => ({ matches: true }),
    localStorage: { getItem: k => store1.get(k) ?? null, setItem: (k, v) => store1.set(k, v) },
    navigator: {},
    $: sel => doc1.querySelector(sel),
    A: {},
    S: { log: [], tasks: [], cfg: { f: 25, b: 5 } },
    P: { mode: 'f', run: true, left: 1490, tot: 1500, tid: null },
    left: () => 1490,
    pTotal: () => 1500,
    isDirty: () => true,
    pad: n => String(n).padStart(2, '0'),
    task: () => null,
    listOf: () => ({ id: 'inbox', n: '', c: '' }),
    lbl: () => '',
    dueTxt: () => '',
    brk: () => 5,
    toast: () => {},
    renderPomo: () => {},
    render: () => {},
    pStart: () => {},
    pPause: () => {},
    pSkip: () => {},
    pStop: () => {},
    pSave: () => {},
    pBaseTotal: () => 1500,
    pEnd: () => {},
    sortSubtasks: () => {},
    save: () => {},
    view: 'plan',
    setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    Number,
    String
  };
  ctxMobile.window.matchMedia = ctxMobile.matchMedia;
  vm.runInNewContext(`${floatJs}\n;this.__out = { pipOK, pipIsOn, pipOpen, pipToggle, pipTick };`, ctxMobile);

  assert.equal(ctxMobile.__out.pipOK(), false, 'Mobile web must not show floating clock button');
  assert.equal(ctxMobile.__out.pipIsOn(), false);
  assert.equal(await ctxMobile.__out.pipOpen(), false);
  assert.equal(doc1.querySelector('#mob-float'), null);

  // 2. Desktop widget remains enabled only on FocusDesktop
  let deskOpenCalls = 0;
  const ctxDesk = {
    ...ctxMobile,
    window: {
      innerWidth: 1440,
      innerHeight: 900,
      addEventListener: () => {},
      matchMedia: () => ({ matches: false }),
      FocusDesktop: {
        isDesktop: true,
        openWidget: async () => { deskOpenCalls++; return true; },
        closeWidget: async () => true,
        sendTimerState: () => {},
        onCommand: () => {}
      }
    }
  };
  vm.runInNewContext(`${floatJs}\n;this.__out = { pipOK, pipIsOn, pipOpen, pipToggle };`, ctxDesk);
  assert.equal(ctxDesk.__out.pipOK(), true);
  assert.equal(await ctxDesk.__out.pipOpen(), true);
  assert.equal(deskOpenCalls, 1);
  assert.equal(ctxDesk.__out.pipIsOn(), true);

  // 3. Android APK bridge syncs updateLiveTimer (including totalSec) + Live Alerts commands without 1s IPC spam
  const stateCalls = [];
  let pausedCalled = 0;
  let skippedCalled = 0;
  let androidLeft = 295;
  const secCalls = [];
  const ctxLive = {
    ...ctxMobile,
    left: () => androidLeft,
    pTotal: () => 300,
    P: { mode: 'b', run: true, left: 295, tot: 300, tid: 't1', taskTitle: 'Đọc sách' },
    pPause: () => { pausedCalled++; ctxLive.P.run = false; },
    pStart: () => {},
    pSkip: () => { skippedCalled++; },
    document: createMockDoc(),
    window: {
      innerWidth: 390,
      innerHeight: 844,
      addEventListener: () => {},
      matchMedia: () => ({ matches: true }),
      FocusAndroid: {
        isAndroid: true,
        setLiveAlertShowSeconds: v => secCalls.push(v),
        updateLiveTimer: (l, tot, r, b, d, t, lv) => stateCalls.push([l, tot, r, b, d, t, lv])
      }
    }
  };
  ctxLive.S.cfg.liveAlert = true;
  ctxLive.S.cfg.liveAlertSec = true;
  ctxLive.task = id => (id === 't1' ? { id: 't1', t: 'Đọc sách', l: 'inbox', p: 0 } : null);
  ctxLive.lbl = t => t.t;
  ctxLive.$ = sel => ctxLive.document.querySelector(sel);
  vm.runInNewContext(`${floatJs}\n;this.__out = { pipOK, pipRender, pipTick };`, ctxLive);
  assert.equal(ctxLive.__out.pipOK(), false, 'Android APK must not show floating clock button');
  ctxLive.__out.pipRender();
  assert.equal(stateCalls.length, 1);
  assert.deepEqual(stateCalls[0], [295, 300, true, true, true, 'Đọc sách', true]);
  assert.deepEqual(secCalls, [true]);
  androidLeft = 294;
  ctxLive.__out.pipTick();
  assert.equal(stateCalls.length, 1, '1s tick must not spam updateLiveTimer');
  assert.equal(secCalls.length, 1, '1s tick must not spam setLiveAlertShowSeconds');
  ctxLive.S.cfg.liveAlertSec = false;
  ctxLive.__out.pipTick();
  assert.deepEqual(secCalls, [true, false]);
  ctxLive.window.__focusAndroidCommand('togglePomo');
  assert.equal(pausedCalled, 1);
  ctxLive.window.__focusAndroidCommand('skipBreak');
  assert.equal(skippedCalled, 1);
});

test('Android APK project uses Live Alerts countdown + Focus/Break colors without floating overlay service', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.equal(manifest.includes('SYSTEM_ALERT_WINDOW'), false, 'Floating overlay permission must be removed');
  assert.equal(manifest.includes('.FloatingTimerService'), false, 'FloatingTimerService must be removed');
  assert.ok(manifest.includes('POST_PROMOTED_NOTIFICATIONS'));
  assert.ok(manifest.includes('FOREGROUND_SERVICE_SPECIAL_USE'));
  assert.ok(manifest.includes('android:scheme="focusapp"'));
  assert.ok(manifest.includes('.LiveTimerService'));

  const gradle = read('android/app/build.gradle.kts');
  assert.ok(gradle.includes('applicationId = "com.focus.app"'));
  assert.ok(gradle.includes('.apk"'));

  const mainKt = read('android/app/src/main/java/com/focus/app/MainActivity.kt');
  const themesXml = read('android/app/src/main/res/values/themes.xml');
  const themesNightXml = read('android/app/src/main/res/values-night/themes.xml');
  assert.ok(mainKt.includes('__FocusAndroidNative'));
  assert.equal(mainKt.includes('FloatingTimerService'), false);
  assert.equal(mainKt.includes('openFloatingTimer'), false);
  assert.ok(mainKt.includes('updateLiveTimer') && mainKt.includes('setLiveAlertShowSeconds') && mainKt.includes('openLiveAlertsSettings') && mainKt.includes('LiveTimerService.ACTION_TIMER_COMMAND'));
  assert.ok(mainKt.includes('setDecorFitsSystemWindows(window, false)') && mainKt.includes('isStatusBarContrastEnforced = false'), 'MainActivity must render seamless edge-to-edge without gray status bar scrim');
  assert.ok(mainKt.includes('WindowInsetsCompat.Type.ime()') && mainKt.includes('WindowInsetsCompat.CONSUMED'), 'MainActivity must consume system bar insets while preserving IME padding so WebView does not double-apply safe-area-inset-bottom');
  assert.ok(mainKt.includes('WindowInsetsCompat.Type.ime()') && mainKt.includes('WindowInsetsCompat.CONSUMED'), 'MainActivity must consume system bar insets while preserving IME padding so WebView does not double-apply safe-area-inset-bottom');
  assert.ok(themesXml.includes('colorPrimaryDark') && themesXml.includes('windowLightStatusBar') && themesNightXml.includes('@color/focus_bg'), 'Themes must override AppCompat default gray status bar');

  const liveKt = read('android/app/src/main/java/com/focus/app/LiveTimerService.kt');
  const stringsXml = read('android/app/src/main/res/values/strings.xml');
  assert.ok(liveKt.includes('tickRunnable') && liveKt.includes('formatMmSs') && liveKt.includes('toFixedWidthDigits') && liveKt.includes('formatCompactMinutes'), 'LiveTimerService must support fixed-width MM:SS digits and calm minute-only format');
  assert.ok(liveKt.includes('\\uFF10') && !liveKt.includes('\\uD83D\\uDFE2') && !liveKt.includes('\\uD83D\\uDD35'), 'LiveTimerService must use fixed-width digits to prevent capsule width jitter without unbalanced emoji dots');
  assert.ok(liveKt.includes('EXTRA_SHOW_SECONDS'), 'LiveTimerService must support toggling seconds vs minute-only pill');
  assert.ok(liveKt.includes('ic_stat_break') && liveKt.includes('ic_stat_timer'), 'LiveTimerService must distinguish Focus vs Break smallIcon');
  assert.equal(fs.existsSync(path.join(root, 'android/app/src/main/res/drawable/ic_stat_break.xml')), true, 'ic_stat_break.xml must exist');
  assert.equal(liveKt.includes('setProgressTrackerIcon'), false, 'LiveTimerService must not render stray progress tracker dot icon');
  assert.ok(stringsXml.includes('<string name="notif_skip_action">Bỏ qua</string>'), 'Skip action label must stay compact so it never clips inside 3-button Live Alerts row');
  assert.ok(stringsXml.includes('<string name="notif_live_focus_title">Đang tập trung</string>') && stringsXml.includes('<string name="notif_live_break_title">Đang nghỉ ngơi</string>'));
  assert.ok(liveKt.includes('anchorWallEndMs') && !liveKt.includes('builder.setWhen(System.currentTimeMillis()'), 'LiveTimerService must hold a fixed anchorWallEndMs for native Chronometer instead of jittering setWhen');
  assert.ok(liveKt.includes('setShortCriticalText", String::class.java') && liveKt.includes('putString("android.shortCriticalText"'), 'LiveTimerService must pass String shortCriticalText for OPPO ColorOS 16 Live Alerts');
  assert.ok(liveKt.includes('COLOR_FOCUS_ACCENT') && liveKt.includes('COLOR_BREAK_ACCENT'));
  assert.ok(liveKt.includes('.setColor(accentColor)'));
  assert.ok(liveKt.includes('Notification\\$ProgressStyle') && liveKt.includes('invoke(style, true)') && !liveKt.includes('invoke(style, false)'), 'ProgressStyle must enable setStyledByProgress(true) so unfilled track stays dimmed instead of turning solid accent');
  assert.ok(liveKt.includes('setRequestPromotedOngoing') && liveKt.includes('android.requestPromotedOngoing'));
  assert.equal(liveKt.includes('setColorized(true)'), false, 'Live Alerts notifications must not use setColorized(true)');
  assert.equal(liveKt.includes('RemoteViews'), false, 'Live Alerts notifications must not use custom RemoteViews');

  const soundJs = read('focus/focus-sound.js');
  assert.ok(soundJs.includes('tickBus.gain.value = 1.25') && soundJs.includes("playSample(o, dest, 'uiWood'"), 'Focus and Break tick sounds must use clean calibrated gains without compressor overdrive');

  assert.equal(fs.existsSync(path.join(root, 'android/app/src/main/java/com/focus/app/FloatingTimerService.kt')), false);
  assert.equal(fs.existsSync(path.join(root, 'android/app/src/main/res/layout/floating_timer.xml')), false);
});

test('Week Calendar replaces Month Calendar with 7-day timeline columns and multi-day scheduling', () => {
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const focusCss = read('focus/focus.css');

  assert.equal(/\bcal\(\)\{/.test(views), false, 'Legacy Month calendar V.cal() must be removed');
  assert.equal(views.includes('data-id="m">Tháng'), false, 'Month switcher button must be replaced');
  assert.ok(views.includes('data-id="w">Tuần') || views.includes('data-id="w" class="on">Tuần'), 'Tuần switcher button must exist');
  assert.equal(focusCss.includes('.cmg'), false, 'Month grid CSS must be removed');
  assert.ok(focusCss.includes('.wkc-card'), 'Week Calendar CSS must exist');

  const core = read('focus/focus-core.js');
  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    EXT: [
      { t: 'Họp giao ban', s: new Date('2026-12-08T08:00:00').getTime(), e: new Date('2026-12-08T09:00:00').getTime(), ad: false },
      { t: 'Sự kiện cả ngày', s: new Date('2026-12-10T00:00:00').getTime(), e: new Date('2026-12-11T00:00:00').getTime(), ad: true }
    ],
    ST: {},
    dstr: () => '2026-12-08',
    playState: () => ({ on: false, run: false, title: '', label: 'Tập trung' }),
    pmFull: () => '',
    q12Render: () => '',
    extDay: () => '',
    title: () => 'Lịch',
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    setTimeout,
    clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-08T12:00:00'])); } static now() { return new Date('2026-12-08T12:00:00').getTime(); } },
    Math,
    JSON,
    Set,
    Map,
    Array,
    URLSearchParams
  };

  vm.runInNewContext(`${core}\n${views}\n;const _td=dstr(),_yest=dstr(-1),_tmr=dstr(1);day=_td;cmode='w';S.tasks=[{id:'t1',t:'Hóa Đại Cương',done:false,l:'l1',p:3,due:_td,est:120},{id:'t2',t:'Ngủ trưa',done:false,l:'inbox',p:0,due:_tmr,est:30},{id:'t3',t:'Lý thuyết Bài 3',done:false,l:'l1',p:3,due:_yest}];S.lists=[{id:'inbox',n:'Hộp thư',c:'#4466f2'},{id:'l1',n:'Đại cương',c:'#ef4444'}];S.blocks=[{id:'b1',tid:'t1',day:_td,s:450,d:120}];const _d0=toD(_td),_mon=new Date(_d0);_mon.setDate(_d0.getDate()-((_d0.getDay()+6)%7));const _sun=new Date(_mon);_sun.setDate(_mon.getDate()+6);this.__mon=ds(_mon);this.__sun=ds(_sun);this.__yestLbl=dueTxt(_yest);this.__html=V.plan();this.__planDay=V.planDay();`, ctx);

  assert.ok(ctx.__planDay.includes('data-id="w">Tuần'), 'Day view toggle must switch to Tuần');
  assert.ok(ctx.__planDay.includes(`<span class="late">${ctx.__yestLbl}</span>`), 'Day view must display overdue task dates like Nhiệm vụ view');
  assert.ok(ctx.__planDay.includes('<span class="">Hôm nay</span>'), 'Day view must display today task dates like Nhiệm vụ view');
  assert.ok(ctx.__html.includes('wkc-card'), 'V.plan() in week mode must render Week Calendar card');
  assert.ok(ctx.__html.includes(`data-day="${ctx.__mon}"`) && ctx.__html.includes(`data-day="${ctx.__sun}"`), 'Week Calendar must span Mon through Sun');
  assert.ok(ctx.__html.includes('Hóa Đại Cương'), 'Week Calendar must render scheduled block');
  assert.ok(ctx.__html.includes('Họp giao ban'), 'Week Calendar must render timed Google Calendar events');
  assert.ok(ctx.__html.includes('wkc-allday') && ctx.__html.includes('Ngủ trưa') && ctx.__html.includes('Sự kiện cả ngày'), 'Week Calendar must show untimed due tasks and all-day events in all-day strip');
  assert.ok(actions.includes('targetDay=day'), 'place() must support target day column in Week Calendar');
});

test('Quarter actions support list assignment, filtering, sidebar drag-drop, and two-way sync with tasks', () => {
  const core = read('focus/focus-core.js');
  const actions = read('focus/focus-actions.js');
  const quarter = read('focus/focus-quarter.js');

  assert.ok(actions.includes('syncQ12TaskList') && actions.includes('dragQ12Id'), 'focus-actions.js must support syncing task lists and dragging quarter actions to sidebar lists');
  assert.equal(quarter.includes('q12-ac-list'), false, 'Quarter action list badge should display inline before title rather than as a separate column');

  const store = new Map();
  const toasts = [];
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    localStorage: {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v))
    },
    A: {},
    dstr: () => '2026-12-08',
    spent: () => 0,
    save: () => {},
    render: () => {},
    toast: (m, t) => toasts.push([m, t]),
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    playState: () => ({ on: false, run: false }),
    pToggle: () => {},
    setTimeout,
    clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-08T12:00:00'])); } static now() { return new Date('2026-12-08T12:00:00').getTime(); } },
    Math,
    JSON,
    Set,
    Map,
    Array,
    URLSearchParams
  };
  vm.runInNewContext(
    `${core}\n${quarter}\n;this.__out = { S, A, Q12ST, normQ12, q12AssignList, q12ActionsPanelHtml, q12CycleSummary, q12Cur, listOf };`,
    ctx
  );

  const { S, A, Q12ST, normQ12, q12AssignList, q12ActionsPanelHtml, q12CycleSummary, q12Cur, listOf } = ctx.__out;
  S.lists = [
    { id: 'inbox', n: 'Hộp thư', c: '#4466f2' },
    { id: 'jp', n: 'Tiếng Nhật', c: '#a855f7' },
    { id: 'en', n: 'English', c: '#ec4899' }
  ];
  S.tasks = [];
  S.q12 = normQ12({
    cur: 'c1',
    cycles: [
      {
        id: 'c1',
        name: 'Quý 4 / 2026',
        start: '2026-09-28',
        end: '2027-01-03',
        goals: [{ id: 'g1', title: 'Đạt 8.5+ các môn', c: '#4466f2', status: 'doing' }],
        actions: [
          { id: 'a1', t: 'Ôn Kanji N4', l: 'jp', gid: 'g1', wk: 11, done: false, tid: '' },
          { id: 'a2', t: 'Luyện nghe TOEIC', gid: 'g1', wk: 11, done: false, tid: '' }
        ]
      }
    ]
  });

  // Normalized action preserves assigned list and defaults missing list to inbox
  assert.equal(S.q12.cycles[0].actions[0].l, 'jp');
  assert.equal(S.q12.cycles[0].actions[1].l, 'inbox');

  // Filtering by list renders only matching actions and puts the list chip inline before title
  const cyc = q12Cur();
  const sm = q12CycleSummary(cyc);
  Q12ST.listFilter = 'jp';
  const jpHtml = q12ActionsPanelHtml(cyc, sm);
  assert.ok(jpHtml.includes('<span class="lt" style="--lc:#a855f7">Tiếng Nhật</span>Ôn Kanji N4'), 'List chip must render inline in front of action title');
  assert.equal(jpHtml.includes('Luyện nghe TOEIC'), false, 'List filter should hide non-matching action');

  Q12ST.listFilter = '__none__';
  const noneHtml = q12ActionsPanelHtml(cyc, sm);
  assert.equal(noneHtml.includes('Ôn Kanji N4'), false);
  assert.ok(noneHtml.includes('Luyện nghe TOEIC'), '__none__ filter should keep inbox actions');
  Q12ST.listFilter = '';

  // Sending action to Today inherits its list onto the created task
  A.q12send('a1');
  const linkedId = S.q12.cycles[0].actions[0].tid;
  assert.ok(linkedId, 'q12send must link a task ID');
  const createdTask = S.tasks.find(t => t.id === linkedId);
  assert.ok(createdTask, 'q12send must push a task into S.tasks');
  assert.equal(createdTask.l, 'jp', 'Created Today task must inherit action list');

  // Assigning list on quarter action updates linked Today task as well
  q12AssignList('a1', 'en', true);
  assert.equal(S.q12.cycles[0].actions[0].l, 'en');
  assert.equal(createdTask.l, 'en');
  assert.equal(listOf(S.q12.cycles[0].actions[0]).id, 'en');
});

test('ColorOS 17 UI polish, collision fixes, and timeline morning framing stay intact', () => {
  const views = read('focus/focus-views.js');
  const focusCss = read('focus/focus.css');
  const habitStatsCss = read('habit/css/stats.css');
  const habitThemesCss = read('habit/css/themes.css');

  // Detail bubble gives date+time a full row before Repeat + List row
  assert.ok(views.includes('<div class="fl full">') && views.includes('<label>Hạn</label>') && views.includes('<div class="two">'), 'Bubble due row must be full-width fl full');
  // Stats footer uses stacked .tl24-tod-lbl and .tl24-tod-sub instead of colliding .tl24-tod-top
  const trStatsLine = views.split('\n').find(l => l.includes('tr-stats')) || '';
  const ygStatsLine = views.split('\n').find(l => l.includes('yg-stats')) || '';
  assert.ok(trStatsLine.includes('tl24-tod-lbl') && trStatsLine.includes('tl24-tod-sub') && !trStatsLine.includes('tl24-tod-top'));
  assert.ok(ygStatsLine.includes('tl24-tod-lbl') && ygStatsLine.includes('tl24-tod-sub') && !ygStatsLine.includes('tl24-tod-top'));
  // Initial timeline scroll clamps upward when morning active blocks or EXT events exist
  assert.ok(views.includes('if(minS<Infinity)target=Math.min(target,Math.max(0,minS-36))'));
  // Mobile segmented toggle, Quarter edge-to-edge controls & focus-visible / reduced-motion polish in focus.css
  assert.ok(focusCss.includes('.st-hd.sub .st-seg button { flex: 0 0 auto; white-space: nowrap; }'));
  assert.ok(focusCss.includes('.q12-qadd-inp { flex: 1 0 100%; min-width: 0; margin-bottom: 0; }'));
  assert.ok(focusCss.includes('.q12-head-r { flex-direction: column; align-items: stretch; gap: 8px; }'));
  assert.ok(focusCss.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(focusCss.includes(':focus-visible'));
  // Habit mobile slot chips stay equal single-line grid without glowing sync badge ring
  assert.ok(habitStatsCss.includes('grid-template-columns: repeat(4, minmax(0, 1fr))'));
  assert.equal(/\.sync-badge\.(in|out)\s*\{[^}]*box-shadow:/.test(habitThemesCss), false, 'Sync badge dot must not have glowing box-shadow');
  // Dropdown menus clamp grid track width with overflow-x hidden and keep completed tasks lazy/capped in openLogEdit
  const core = read('focus/focus-core.js');
  const actions = read('focus/focus-actions.js');
  assert.ok(core.includes("v==='__sep__'"));
  assert.ok(actions.includes('Đang làm (${todo.length})') && actions.includes('Xem việc đã xong (${extraDone.length})') && actions.includes('const cap=25'));
  assert.ok(focusCss.includes('grid-template-columns: minmax(0, 1fr)') && focusCss.includes('overflow-y: auto; overflow-x: hidden;'));
  // Edit focus session dialog & dropdown are enlarged cleanly
  assert.ok(focusCss.includes('dialog:has(#logform)') && focusCss.includes('width: min(94vw, 560px)'));
  assert.ok(focusCss.includes('max-height: min(360px, 46dvh)'));
});

test('Focus Firestore sharding splits large multi-year history safely with incremental reads and writes', async () => {
  const core = read('focus/focus-core.js');
  const sync = read('focus/focus-sync.js');
  const rules = read('firestore.rules');
  const blueprint = JSON.parse(read('firebase-blueprint.json'));

  assert.ok(rules.includes('match /shards/{shardId}') && rules.includes('isValidFocusShard'));
  assert.ok(blueprint.entities.FocusShard && blueprint.firestore['/focus/{userId}/shards/{shardId}']);

  const store = new Map();
  const dummyEl = () => ({ textContent: '', innerHTML: '', hidden: false, classList: { add() {}, remove() {}, toggle() {} }, style: {} });
  const ctx = {
    window: {},
    location: { search: '', pathname: '/', hostname: 'localhost', origin: 'http://localhost:3000' },
    history: { replaceState() {} },
    innerWidth: 1280,
    matchMedia: () => ({ matches: false }),
    navigator: {},
    document: {
      hidden: false,
      activeElement: null,
      body: { appendChild() {} },
      querySelector: () => dummyEl(),
      querySelectorAll: () => [],
      addEventListener() {},
      createElement: () => dummyEl()
    },
    localStorage: {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v))
    },
    addEventListener() {},
    A: {},
    render() {},
    remind() {},
    gSync() {},
    uiDialog: async () => null,
    uiConfirm: async () => false,
    toast() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    URLSearchParams,
    Date,
    Math,
    JSON,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Promise
  };

  vm.runInNewContext(
    `${core}\n${sync}\n;this.__sync = { partitionFocusState, reassembleFocusState, syncComparable, hydrateRemoteDoc, push, setFb: v => { fb = v; }, setUser: v => { user = v; }, setReady: v => { syncReady = v; }, setState: v => { S = norm(v); }, getState: () => S, setMeta: v => { syncMeta = v; }, getMeta: () => syncMeta };`,
    ctx
  );
  const api = ctx.__sync;

  // Build large multi-year dataset (> 1,200 done tasks, > 2,200 logs, multi-year blocks, archived quarters)
  const bigTasks = [
    { id: 'act1', t: 'Đang học Kanji', done: false, l: 'jp', p: 2, due: '2026-12-10', est: 45, undefProp: undefined },
    { id: 'act2', t: 'Ôn ngữ pháp', done: false, l: 'en', p: 1, due: '2026-12-11', est: 30 }
  ];
  for (let i = 0; i < 650; i++) {
    bigTasks.push({
      id: 'd25_' + i,
      t: `Hoàn thành bài ${i} năm 2025`,
      done: true,
      doneAt: new Date(2025, i % 12, (i % 28) + 1).getTime(),
      l: 'jp',
      p: i % 4,
      due: '2025-06-15',
      est: 25
    });
  }
  for (let i = 0; i < 600; i++) {
    bigTasks.push({
      id: 'd26_' + i,
      t: `Hoàn thành bài ${i} năm 2026`,
      done: true,
      doneAt: new Date(2026, i % 11, (i % 28) + 1).getTime(),
      l: 'en',
      p: 2,
      due: '2026-08-20',
      est: 30
    });
  }
  const bigLogs = [];
  for (let i = 0; i < 1200; i++) {
    const ts = new Date(2025, 0, 1).getTime() + i * 3600 * 1000 * 6;
    bigLogs.push({ id: 'l25_' + i, ts, e: ts + 1500000, m: 25, tid: 'd25_' + (i % 650), n: 'Bài cũ' });
  }
  for (let i = 0; i < 1000; i++) {
    const ts = new Date(2026, 0, 1).getTime() + i * 3600 * 1000 * 6;
    bigLogs.push({ id: 'l26_' + i, ts, e: ts + 1500000, m: 25, tid: i === 0 ? 'act1' : 'd26_' + (i % 600), n: 'Học tập' });
  }
  const bigBlocks = [
    { id: 'b25', tid: 'd25_1', day: '2025-05-01', s: 540, d: 60 },
    { id: 'b26', tid: 'act1', day: '2026-12-10', s: 600, d: 45 }
  ];
  const bigQ12 = {
    cur: 'c2',
    cycles: [
      { id: 'c1', name: 'Quý 4 / 2025', start: '2025-09-29', end: '2025-12-28', status: 'archived', closedAt: '2025-12-28', goals: [{ id: 'g0', title: 'Xong N4', status: 'done' }], actions: [{ id: 'qa0', t: 'Thi thử', gid: 'g0', wk: 12, done: true, tid: 'd25_0' }] },
      { id: 'c2', name: 'Quý 4 / 2026', start: '2026-09-28', end: '2027-01-03', status: 'active', goals: [{ id: 'g1', title: 'Đạt 8.5+', status: 'doing' }], actions: [{ id: 'qa1', t: 'Kanji', gid: 'g1', wk: 11, done: false, tid: 'act1' }] }
    ]
  };
  const bigState = {
    tasks: bigTasks,
    blocks: bigBlocks,
    log: bigLogs,
    lists: [{ id: 'inbox', n: 'Hộp thư', c: '#4466f2' }, { id: 'jp', n: 'Tiếng Nhật', c: '#a855f7' }, { id: 'en', n: 'English', c: '#ec4899' }],
    cfg: { f: 25, b: 5 },
    q12: bigQ12,
    upd: 1700000000000
  };

  const part = api.partitionFocusState(bigState, new Date().getFullYear());
  const shardEntries = Object.entries(part.shards);
  assert.ok(shardEntries.length >= 6, 'Large multi-year dataset must split into multiple bounded shards');
  assert.ok(JSON.stringify(part.core).length < 50000, 'Core document stays compact even with thousands of historical items');
  for (const [sid, sh] of shardEntries) {
    assert.match(sid, /^[a-zA-Z0-9_-]+$/);
    assert.ok(sh.items.length <= 350, `Shard ${sid} item count (${sh.items.length}) must stay <= 350`);
    const bytes = Buffer.byteLength(JSON.stringify(sh), 'utf8');
    assert.ok(bytes < 300000, `Shard ${sid} size (${bytes} bytes) must stay well under 1 MiB`);
    assert.equal(JSON.stringify(sh).includes('undefined'), false);
  }

  // Round-trip reassembly preserves every task, log, block, and quarter cycle
  const reassembled = api.reassembleFocusState(part.core, part.shards);
  assert.equal(reassembled.tasks.length, bigTasks.length);
  assert.equal(reassembled.log.length, bigLogs.length);
  assert.equal(reassembled.blocks.length, bigBlocks.length);
  assert.equal(reassembled.q12.cycles.length, 2);
  assert.equal(api.syncComparable(reassembled), api.syncComparable(bigState));

  // Verify transactional push only writes modified shards and incremental hydration skips unchanged shards
  const remoteDb = new Map();
  let shardReads = 0, shardWrites = 0;
  const makeRef = p => ({ path: p });
  const fakeF = {
    doc: (_db, ...segs) => makeRef(segs.join('/')),
    collection: (_db, ...segs) => makeRef(segs.join('/')),
    serverTimestamp: () => 'SERVER_TS',
    getDocFromServer: async r => {
      if (r.path.includes('/shards/')) shardReads++;
      const d = remoteDb.get(r.path);
      return { exists: () => !!d, data: () => d, metadata: { fromCache: false } };
    },
    getDocs: async col => {
      const prefix = col.path + '/';
      const docs = [];
      for (const [k, v] of remoteDb.entries()) {
        if (k.startsWith(prefix)) {
          shardReads++;
          docs.push({ id: k.slice(prefix.length), data: () => v });
        }
      }
      return { forEach: fn => docs.forEach(fn) };
    },
    runTransaction: async (_db, fn) => {
      const ops = [];
      const tx = {
        get: async r => {
          const d = remoteDb.get(r.path);
          return { exists: () => !!d, data: () => d };
        },
        set: (r, val) => ops.push(['set', r.path, val]),
        delete: r => ops.push(['del', r.path])
      };
      const out = await fn(tx);
      for (const [op, p, val] of ops) {
        if (op === 'set') {
          if (p.includes('/shards/')) shardWrites++;
          remoteDb.set(p, val);
        } else {
          remoteDb.delete(p);
        }
      }
      return out;
    }
  };
  api.setFb({ F: fakeF, db: {}, auth: { currentUser: { uid: 'u1' } } });
  api.setUser({ uid: 'u1' });
  api.setMeta({ uid: null, rev: 0, dirty: true });
  api.setReady(true);
  api.setState(JSON.parse(JSON.stringify(bigState)));

  assert.equal(await api.push(), true);
  assert.equal(shardWrites, shardEntries.length);

  // Edit ONLY an active task -> 0 shard writes!
  shardWrites = 0;
  const st2 = api.getState();
  st2.tasks.find(t => t.id === 'act1').t = 'Đang học Kanji N3';
  api.setState(st2);
  assert.equal(await api.push(), true);
  assert.equal(shardWrites, 0, 'Active task edit must write only core doc and 0 shards');

  // Add 1 new 2026 log -> only 1 shard written!
  const st2Snap = JSON.parse(JSON.stringify(st2));
  shardWrites = 0;
  const st3 = api.getState();
  const newTs = new Date(2026, 11, 10, 9, 0).getTime();
  st3.log.push({ id: 'l_new', ts: newTs, e: newTs + 1500000, m: 25, tid: 'act1', n: 'Đang học Kanji N3' });
  api.setState(st3);
  assert.equal(await api.push(), true);
  assert.equal(shardWrites, 1, 'Adding 1 log must rewrite only its 1 shard, leaving all 2025 & earlier shards untouched');

  // Another device already having st2Snap hydrates st3 -> only reads the 1 changed shard!
  shardReads = 0;
  const coreRemote = remoteDb.get('focus/u1');
  const hyd = await api.hydrateRemoteDoc(coreRemote, st2Snap);
  assert.equal(shardReads, 1, 'Incremental hydration must reuse local shards and fetch only the 1 changed shard');
  assert.equal(hyd.state.log.length, bigLogs.length + 1);

  // Legacy single-doc v1 format still hydrates cleanly
  const legHyd = await api.hydrateRemoteDoc({ json: JSON.stringify(bigState), upd: 1, rev: 1, writer: 'old' }, {});
  assert.equal(legHyd.isLegacy, true);
  assert.equal(legHyd.state.tasks.length, bigTasks.length);
});

test('Timeline renders compact 30m blocks cleanly, centers resize handles, and supports Day + Week quick-add', () => {
  const css = read('focus/focus.css');
  const views = read('focus/focus-views.js');
  const cal = read('focus/focus-calendar.js');
  const actions = read('focus/focus-actions.js');
  const dnd = read('focus/focus-dnd.js');

  // 1. Center-only resize hitzones (never full width left:0; right:0)
  const rzRule = css.match(/\.blk \.rz\s*\{[^}]+\}/)?.[0] || '';
  const rztRule = css.match(/\.blk \.rzt\s*\{[^}]+\}/)?.[0] || '';
  assert.ok(rzRule.includes('left: 50%') && rzRule.includes('translateX(-50%)'), '.blk .rz must be centered only on the dash');
  assert.ok(!/right:\s*0/.test(rzRule), '.blk .rz must not span full width');
  assert.ok(rztRule.includes('left: 50%') && rztRule.includes('translateX(-50%)'), '.blk .rzt must be centered only on the dash');
  assert.ok(!/right:\s*0/.test(rztRule), '.blk .rzt must not span full width');
  assert.ok(css.includes('.blk:not(.wk-blk).compact'), 'Day view must style .compact blocks on a single horizontal row');

  // 2. Day view, Week view, Google Calendar extDay, and live resize toggle .compact on < 42px
  assert.ok(views.includes('compact=h<42?\' compact\':'), 'Day view planDay must apply .compact on < 42px blocks');
  assert.ok(views.includes('<span class="blk-bt">'), 'Day view blocks must wrap title inside .blk-bt');
  assert.ok(cal.includes('compact=h<42?\' compact\':'), 'Google Calendar extDay must apply .compact on < 42px blocks');
  assert.ok(cal.includes('classList.toggle(\'compact\',h<42)'), 'Bottom resize must toggle .compact dynamically');
  assert.ok(dnd.includes('classList.toggle(\'compact\',h<42)'), 'Top resize must toggle .compact dynamically');

  // 3. Quick-add + drag-to-create works on both Day and Week timelines
  assert.ok(!actions.includes("if(cmode!=='w')return"), 'A.slot must not early-return on Day view');
  assert.ok(actions.includes('function openQuickSched(dKey,startMin,customDur)'), 'openQuickSched must accept custom dragged duration');
  assert.ok(actions.includes('qsched:id=>'), 'qsched quick-add action must exist');
  assert.ok(views.includes('data-a="qsched"'), 'Quick-add schedule buttons must be rendered in calendar headers');
  assert.ok(dnd.includes("dinit(e,'create'") && dnd.includes('openQuickSched(d.id,d.ns,d.nd)'), 'focus-dnd must support drag-to-create on Day and Week .tg slots');
  assert.ok(css.includes('.blk.dnd-create') && css.includes('body.dnd-create'), 'focus.css must style live drag-to-create preview and cursor');
  assert.ok(css.includes('width: min(376px, calc(100vw - 16px))') && css.includes('#qsform .qs-d-inp'), 'focus.css must widen .cmk task menu and align #qsform controls');
  assert.ok(css.includes('.dbub-backdrop') && !css.includes('.nv-right .dbub'), '.dbub must use unified floating layout across all views');
});

test('Quarter actions and goals support auto-sort, criterion/column sort, and manual drag reordering', () => {
  const core = read('focus/focus-core.js');
  const quarter = read('focus/focus-quarter.js');
  const actions = read('focus/focus-actions.js');
  const dnd = read('focus/focus-dnd.js');

  assert.ok(actions.includes('q12ReorderAction') && actions.includes('q12ReorderGoal'), 'Desktop drag-drop must wire action and goal reordering');
  assert.ok(dnd.includes("dinit(e,'q12a'") && dnd.includes("dinit(e,'q12g'"), 'Touch drag must support Quarter actions and goals');

  const store = new Map();
  const addInp = { value: '', focus: () => {} };
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    document: { querySelector: s => (s === '#q12-add-inp' ? addInp : null), querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    A: {},
    dstr: () => '2026-12-11',
    spent: () => 0,
    save: () => {},
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    playState: () => ({ on: false, run: false }),
    pToggle: () => {},
    setTimeout, clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-11T12:00:00'])); } static now() { return new Date('2026-12-11T12:00:00').getTime(); } },
    Math, JSON, Set, Map, Array, URLSearchParams
  };
  vm.runInNewContext(
    `${core}\n${quarter}\n;this.__out = { S, A, Q12ST, normQ12, q12Cur, q12SortMode, q12SortActions, q12ReorderAction, q12ReorderGoal, q12SortGoalsAuto, q12ActionsPanelHtml, q12CadenceHtml, q12KpiStripHtml, q12ActiveWkFilter, q12CycleSummary, q12AssignList, q12OnDropdown, q12AddActionFromBar };`,
    ctx
  );

  const { S, A, Q12ST, normQ12, q12Cur, q12SortMode, q12SortActions, q12ReorderAction, q12ReorderGoal, q12SortGoalsAuto, q12ActionsPanelHtml, q12CadenceHtml, q12KpiStripHtml, q12ActiveWkFilter, q12CycleSummary, q12AssignList, q12OnDropdown, q12AddActionFromBar } = ctx.__out;
  S.lists = [
    { id: 'inbox', n: 'Hộp thư', c: '#4466f2' },
    { id: 'jp', n: 'Tiếng Nhật', c: '#a855f7' },
    { id: 'chem', n: 'Hóa', c: '#6366f1' },
    { id: 'cpp', n: 'C/C++', c: '#3b82f6' }
  ];
  S.q12 = normQ12({
    cur: 'c1',
    cycles: [{
      id: 'c1',
      name: 'Quý 4 / 2026',
      start: '2026-09-28',
      end: '2027-01-03',
      sort: 'list', // legacy mode must normalize to 'auto'
      goals: [
        { id: 'g1', title: 'Cạnh bên 9.0 Tiếng Nhật 1', c: '#ec4899', status: 'doing' },
        { id: 'g2', title: 'Đạt 8.5+ các môn', c: '#f97316', status: 'doing' }
      ],
      actions: [
        { id: 'a1', t: 'Từ vựng bài 3,4, 5', l: 'jp', gid: 'g1', wk: 11, done: false },
        { id: 'a2', t: 'Học chương 3 4 5', l: 'chem', gid: 'g2', wk: 11, done: false },
        { id: 'a3', t: 'Hoàn thành 120 câu C', l: 'cpp', gid: 'g2', wk: 11, done: false },
        { id: 'a4', t: 'Ngữ pháp 3 4', l: 'jp', gid: 'g1', wk: 11, done: false },
        { id: 'a5', t: 'Từ bài 5', l: 'jp', gid: 'g1', wk: 12, done: false },
        { id: 'a6', t: 'Ôn thi tuần 13', l: 'jp', gid: 'g1', wk: 13, done: true }
      ]
    }]
  });

  const cyc = q12Cur();
  assert.equal(q12SortMode(cyc), 'auto', 'Legacy sort modes must normalize to default auto sort');

  // Default auto-sort groups by done -> week (desc) -> goal -> list -> name
  const autoIds = Array.from(q12SortActions(cyc, cyc.actions), a => a.id);
  assert.deepEqual(autoIds, ['a5', 'a4', 'a1', 'a2', 'a3', 'a6'], 'Default sort orders highest week first -> goal -> list -> name with done last');

  // Default state shows ONLY current week's actions (Tuần 11 for 2026-12-11) until user clicks "Xem tất cả"
  const sm = q12CycleSummary(cyc);
  assert.equal(sm.curWk, 11);
  assert.equal(Q12ST.wkFilter, null);
  assert.equal(q12ActiveWkFilter(sm), 11);
  const defaultHtml = q12ActionsPanelHtml(cyc, sm);
  assert.ok(defaultHtml.includes('4 việc · Tuần 11'), 'Default actions header must filter to current week only');
  assert.ok(defaultHtml.includes('Từ vựng bài 3,4, 5') && !defaultHtml.includes('Từ bài 5') && !defaultHtml.includes('Ôn thi tuần 13'), 'Other weeks actions stay hidden until Xem tất cả');
  assert.ok(defaultHtml.includes('data-a="q12fw" data-id="0"') && defaultHtml.includes('Xem tất cả'), 'Default panel must show Xem tất cả button');
  assert.ok(!defaultHtml.includes('data-a="q12fclr"'), 'Default state must not show Xóa lọc button');
  assert.ok(q12KpiStripHtml(cyc, sm).includes('Tuần hiện tại (T11)'), 'KPI strip must show Tuần hiện tại (T11) in default state');
  const defCad = q12CadenceHtml(cyc, sm);
  assert.ok(defCad.includes('q12-wcell on is-now') && defCad.includes('Xem tất cả'), 'Cadence grid highlights current week and offers Xem tất cả');

  // Clicking "Xem tất cả" or choosing 0 in dropdown reveals every week's actions
  A.q12fw('0');
  assert.equal(Q12ST.wkFilter, 0);
  assert.equal(q12ActiveWkFilter(sm), 0);
  const allWkHtml = q12ActionsPanelHtml(cyc, sm);
  assert.ok(allWkHtml.includes('6 việc · Tất cả 14 tuần') && allWkHtml.includes('Từ bài 5') && allWkHtml.includes('Ôn thi tuần 13'), 'Xem tất cả must reveal actions across all weeks');
  assert.ok(allWkHtml.includes('data-a="q12fw" data-id="11"') && allWkHtml.includes('Tuần 11'), 'Xem tất cả mode offers quick return to current week');
  assert.ok(q12CadenceHtml(cyc, sm).includes('Về Tuần 11'));

  // Clicking current week or Xóa lọc returns to default current week only
  A.q12fw('11');
  assert.equal(q12ActiveWkFilter(sm), 11);
  q12OnDropdown('q12fwdd', '0');
  assert.equal(q12ActiveWkFilter(sm), 0);
  A.q12fclr();
  assert.equal(Q12ST.wkFilter, null);
  assert.equal(q12ActiveWkFilter(sm), 11);

  // Archived / out-of-range cycle (curWk === 0) defaults to showing all actions
  const outSm = { ...sm, curWk: 0 };
  assert.equal(q12ActiveWkFilter(outSm), 0);

  assert.ok(!defaultHtml.includes('data-dd="q12sort"') && !defaultHtml.includes('data-a="q12scol"') && !defaultHtml.includes('q12-auto-b') && !defaultHtml.includes('q12-grip'));
  assert.ok(!defaultHtml.includes('data-a="q12asort"'), 'Reset-to-default button should stay hidden until manual drag reorder');
  const fwMenu = (defaultHtml.split('data-dd="q12fwdd"')[1] || '').split('role="listbox"')[1] || '';
  assert.ok(fwMenu.indexOf('Tuần 14') < fwMenu.indexOf('Tuần 11') && fwMenu.indexOf('Tuần 11') < fwMenu.indexOf('Tuần 1 ('), 'Week dropdowns should list weeks descending');

  // Free drag-reorder updates ord, switches to manual, persists through normQ12, and shows "Về mặc định"
  const moved = q12ReorderAction('a3', 'a5', false);
  assert.equal(moved, true);
  assert.equal(q12SortMode(cyc), 'manual');
  assert.equal(q12ReorderAction('a6', 'a5', false), false, 'Cannot mix done and undone items via drag');
  const rehydrated = normQ12(JSON.parse(JSON.stringify(S.q12)));
  assert.equal(rehydrated.cycles[0].sort, 'manual');
  assert.ok(Number.isFinite(rehydrated.cycles[0].actions.find(a => a.id === 'a3').ord));
  const afterDrag = Array.from(q12SortActions(cyc, cyc.actions), a => a.id);
  assert.equal(afterDrag[0], 'a3');
  const manualHtml = q12ActionsPanelHtml(cyc, q12CycleSummary(cyc));
  assert.ok(manualHtml.includes('data-a="q12asort"') && manualHtml.includes('Về mặc định'));

  // Clicking "Về mặc định" clears ord and restores Week (desc) -> Goal -> List
  A.q12asort();
  assert.equal(q12SortMode(cyc), 'auto');
  assert.equal(cyc.actions.some(a => Number.isFinite(a.ord)), false);

  // Changing week/goal/list or adding a new action while in manual mode re-sorts to default
  q12ReorderAction('a3', 'a5', false);
  assert.equal(q12SortMode(cyc), 'manual');
  q12OnDropdown('q12aw:a3', '12');
  assert.equal(q12SortMode(cyc), 'auto', 'Changing week re-sorts to default');
  assert.equal(q12SortActions(cyc, cyc.actions)[0].id, 'a5'); // wk 12, g1 before wk 12, g2 (a3)

  q12ReorderAction('a3', 'a5', false);
  assert.equal(q12SortMode(cyc), 'manual');
  q12OnDropdown('q12ag:a3', 'g1');
  assert.equal(q12SortMode(cyc), 'auto', 'Changing goal re-sorts to default');

  q12ReorderAction('a3', 'a5', false);
  assert.equal(q12SortMode(cyc), 'manual');
  q12AssignList('a3', 'jp', true);
  assert.equal(q12SortMode(cyc), 'auto', 'Changing list re-sorts to default');

  q12ReorderAction('a3', 'a5', false);
  assert.equal(q12SortMode(cyc), 'manual');
  addInp.value = 'Việc mới tuần 12';
  q12AddActionFromBar();
  assert.equal(q12SortMode(cyc), 'auto', 'Adding a new action re-sorts to default');

  // Reordering goals updates goal priority in default sort
  assert.equal(q12ReorderGoal('g2', 'g1', false), true);
  assert.deepEqual(Array.from(cyc.goals, g => g.id), ['g2', 'g1']);
  q12OnDropdown('q12ag:a3', 'g2');
  assert.equal(q12SortActions(cyc, cyc.actions)[0].id, 'a3', 'Goal #1 (g2) actions sort before g1 actions within same week');

  // Auto-sort goals puts doing before done
  cyc.goals[0].status = 'done';
  q12SortGoalsAuto();
  assert.deepEqual(Array.from(cyc.goals, g => g.id), ['g1', 'g2']);
});

test('FocusSound normalizes legacy & custom settings, gates events cleanly, and keeps empty workspace clean for sync', () => {
  const core = read('focus/focus-core.js');
  const sound = read('focus/focus-sound.js');
  const sync = read('focus/focus-sync.js');
  const actions = read('focus/focus-actions.js');
  const quarter = read('focus/focus-quarter.js');
  const habitAct = read('habit/js/actions.js');
  const habitUi = read('habit/js/ui.js');

  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    navigator: {},
    matchMedia: () => ({ matches: false }),
    A: {},
    document: { querySelector: () => ({ textContent: '', innerHTML: '', classList: { toggle: () => {}, add: () => {}, remove: () => {} }, setAttribute: () => {} }), querySelectorAll: () => [], addEventListener: () => {} },
    addEventListener: () => {},
    render: () => {},
    renderPomo: () => {},
    tickPomo: () => {},
    setInterval: () => 0,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    setTimeout, clearTimeout, Date, Math, JSON, Set, Map, Array, Object, Number, String, Promise, URLSearchParams
  };
  ctx.window = ctx;
  const vmCtx = vm.createContext(ctx);
  vm.runInContext(core, vmCtx);
  vm.runInContext(sound, vmCtx);
  vm.runInContext(sync, vmCtx);
  vm.runInContext(';this.__out = { S, norm, normSoundCfg, canPlaySoundEvent, shouldAmbientPlay, hasFocusData, SOUND_PACKS, POMO_RINGTONES, AMBIENT_MODES };', vmCtx);

  const { S, norm, normSoundCfg, canPlaySoundEvent, shouldAmbientPlay, hasFocusData, SOUND_PACKS, POMO_RINGTONES, AMBIENT_MODES } = ctx.__out;
  assert.equal(SOUND_PACKS.length, 4);
  assert.equal(POMO_RINGTONES.length, 5);
  assert.equal(AMBIENT_MODES.length, 10);
  assert.deepEqual(Array.from(AMBIENT_MODES, m => m.id), ['off', 'rain', 'wind', 'brown', 'pink', 'green', 'white', 'alpha', 'beta', 'gamma']);
  assert.ok(Array.from(AMBIENT_MODES).every(m => typeof m.when === 'string' && m.when.length > 10), 'Every ambient mode must define a concise Vietnamese usage note');

  // Fresh normalized empty workspace must not trigger hasFocusData
  const emptyNorm = norm({});
  assert.equal(emptyNorm.cfg.soundPack, 'crisp');
  assert.equal(emptyNorm.cfg.ringtone, 'classic');
  assert.equal(emptyNorm.cfg.ambient, 'off');
  assert.equal(hasFocusData(emptyNorm), false, 'Default SOUND_CFG_DEF keys must not look like custom user data');

  // Legacy tk=2 migration and clamping
  const migrated = normSoundCfg({ tk: 2, vol: 140, ambientVol: -10, soundPack: 'unknown', ringtone: 'bad', ambient: 'bad' });
  assert.equal(migrated.tkf, true);
  assert.equal(migrated.tkb, true);
  assert.equal(migrated.vol, 100);
  assert.equal(migrated.ambientVol, 0);
  assert.equal(migrated.soundPack, 'crisp');
  assert.equal(migrated.ringtone, 'classic');
  assert.equal(migrated.ambient, 'off');

  // Custom sound setting IS detected by hasFocusData
  const customized = norm({ cfg: { f: 25, soundPack: 'zen' } });
  assert.equal(hasFocusData(customized), true);

  // Event gating respects mute, zero volume, and category toggles
  const base = normSoundCfg({});
  assert.equal(canPlaySoundEvent(base, 'taskCheck'), true);
  assert.equal(canPlaySoundEvent(base, 'habitRankUp'), true);
  assert.equal(canPlaySoundEvent(base, 'tickFocus'), false);
  assert.equal(canPlaySoundEvent(base, 'tickBreak'), false);
  assert.equal(canPlaySoundEvent({ ...base, tkb: true }, 'tickBreak'), true);

  assert.equal(canPlaySoundEvent({ ...base, muted: true }, 'taskCheck'), false);
  assert.equal(canPlaySoundEvent({ ...base, vol: 0 }, 'habitCheck'), false);
  assert.equal(canPlaySoundEvent({ ...base, sfxTask: false }, 'subtaskCheck'), false);
  assert.equal(canPlaySoundEvent({ ...base, sfxHabit: false }, 'habitAllDone'), false);
  assert.equal(canPlaySoundEvent({ ...base, sfxUi: false }, 'uiSchedule'), false);
  assert.equal(canPlaySoundEvent({ ...base, sfxPomoAct: false }, 'pomoStart'), false);

  // Ambient playback rules: focus ambient only plays while the focus timer is actively running
  assert.equal(shouldAmbientPlay(base, false, 'f'), false);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientAuto: false }, false, 'f'), false);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientAuto: true }, false, 'f'), false);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientAuto: true }, true, 'f'), true);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientAuto: false }, true, 'f'), true);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientBreak: 'off' }, true, 'b'), false);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'rain', ambientBreak: 'off' }, false, 'b'), false);
  assert.equal(shouldAmbientPlay({ ...base, ambient: 'brown', muted: true }, true, 'f'), false);

  // Verify sound hooks are wired across Focus, Quarter, and Habit modules
  assert.ok(actions.includes("FocusSound?.play?.('taskCheck')") && actions.includes("'subtaskCheck'"));
  assert.ok(quarter.includes("FocusSound.play('taskCheck')") && quarter.includes("FocusSound.play('uiAdd')"));
  assert.ok(habitAct.includes('"habitCheck"') && habitAct.includes('"habitAllDone"') && habitUi.includes('"habitRankUp"'));
  assert.ok(S && typeof S.cfg === 'object');

  // Verify Web Audio synthesis runs cleanly across all 4 packs & all 5 ringtones
  const oscCalls = [];
  ctx.AudioContext = function MockAudioContext() {
    const param = () => ({ value: 0, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, setTargetAtTime: () => {}, cancelScheduledValues: () => {} });
    const node = () => ({ connect: () => {}, disconnect: () => {}, gain: param(), frequency: param(), delayTime: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), Q: param() });
    return {
      currentTime: 1.5,
      sampleRate: 44100,
      state: 'running',
      destination: {},
      createDynamicsCompressor: () => node(),
      createGain: () => node(),
      createBiquadFilter: () => node(),
      createDelay: () => node(),
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
      createBufferSource: () => ({ ...node(), buffer: null, start: () => {}, stop: () => {} }),
      createOscillator: () => {
        const o = { ...node(), type: 'sine', start: t => oscCalls.push(t), stop: () => {} };
        return o;
      }
    };
  };
  vm.runInContext('this.__FocusSound = FocusSound;', vmCtx);
  for (const pack of ['crisp', 'zen', 'wood', 'arcade']) {
    for (const ev of ['taskCheck', 'subtaskCheck', 'habitCheck', 'habitAllDone', 'habitRankUp', 'uncheck', 'uiAdd', 'uiSchedule', 'uiDelete', 'uiWarn', 'pomoStart', 'pomoPause', 'pomoReset', 'tickFocus', 'tickBreak']) {
      const before = oscCalls.length;
      assert.equal(ctx.__FocusSound.play(ev, { force: true, ignoreMute: true, pack }), true, `${pack}/${ev} should play cleanly`);
      assert.ok(oscCalls.length > before, `${pack}/${ev} should trigger oscillators`);
      assert.equal(oscCalls[before], 1.5, `${pack}/${ev} should strike immediately at t0 without delay`);
    }
  }
  for (const ringtone of ['classic', 'zen', 'marimba', 'crystal', 'beep']) {
    assert.equal(ctx.__FocusSound.playRingtone('f', { force: true, ignoreMute: true, ringtone }), true, `${ringtone}/f should play cleanly`);
    assert.equal(ctx.__FocusSound.playRingtone('b', { force: true, ignoreMute: true, ringtone }), true, `${ringtone}/b should play cleanly`);
  }
});

test('taskDayInfo and task pickers show clear unclipped day labels (Hôm nay, Ngày mai, Hôm qua, date, block fallback, unscheduled)', () => {
  const core = read('focus/focus-core.js');
  const pomo = read('focus/focus-pomodoro.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');

  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    navigator: {},
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    FocusSound: null,
    pipOK: () => false,
    pipIsOn: () => false,
    pipRender: () => {},
    pipTick: () => {},
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    Date, Math, JSON, Set, Map, Array, Object, Number, String, URLSearchParams
  };
  const vmCtx = vm.createContext(ctx);
  vm.runInContext(core, vmCtx);
  vm.runInContext(pomo, vmCtx);
  vm.runInContext(`
    this.__out = {
      S, P, taskDayInfo, taskDayMetaHtml, ptDd,
      setData: (tasks, blocks, lists, tid) => {
        S.tasks = tasks; S.blocks = blocks; S.lists = lists; P.tid = tid; P.run = false;
      }
    };
  `, vmCtx);

  const { taskDayInfo, taskDayMetaHtml, ptDd, setData } = ctx.__out;
  const today = '2026-12-12'; // Saturday

  assert.deepEqual({ ...taskDayInfo({ id: 't1', due: '2026-12-12' }, [], today) }, { day: '2026-12-12', text: 'Hôm nay', tone: 'today' });
  assert.deepEqual({ ...taskDayInfo({ id: 't2', due: '2026-12-13' }, [], today) }, { day: '2026-12-13', text: 'Ngày mai', tone: 'soon' });
  assert.deepEqual({ ...taskDayInfo({ id: 't3', due: '2026-12-11' }, [], today) }, { day: '2026-12-11', text: 'Hôm qua', tone: 'late' });
  assert.deepEqual({ ...taskDayInfo({ id: 't4', due: '2026-12-14' }, [], today) }, { day: '2026-12-14', text: 'T2, 14/12', tone: 'future' });
  assert.deepEqual({ ...taskDayInfo({ id: 't5', due: '2026-12-09' }, [], today) }, { day: '2026-12-09', text: 'T4, 09/12', tone: 'late' });
  assert.deepEqual({ ...taskDayInfo({ id: 't6', due: '2027-01-03' }, [], today) }, { day: '2027-01-03', text: 'CN, 03/01/2027', tone: 'future' });
  assert.deepEqual({ ...taskDayInfo({ id: 't7', due: '' }, [], today) }, { day: '', text: 'Chưa xếp ngày', tone: 'none' });

  // Active block fallback when due is empty or task is scheduled onto today
  assert.deepEqual(
    { ...taskDayInfo({ id: 'b1', due: '' }, [{ id: 'x', tid: 'b1', day: '2026-12-15' }], today) },
    { day: '2026-12-15', text: 'T3, 15/12', tone: 'future' }
  );
  assert.deepEqual(
    { ...taskDayInfo({ id: 'b2', due: '2026-12-18' }, [{ id: 'x', tid: 'b2', day: '2026-12-12' }], today) },
    { day: '2026-12-12', text: 'Hôm nay', tone: 'today' }
  );
  // Stale past block from another day does not override empty due
  assert.deepEqual(
    { ...taskDayInfo({ id: 'b3', due: '' }, [{ id: 'x', tid: 'b3', day: '2026-12-08' }], today) },
    { day: '', text: 'Chưa xếp ngày', tone: 'none' }
  );

  // Completed task renders combined done + day label cleanly
  assert.ok(taskDayMetaHtml({ id: 'd1', due: '2026-12-12', done: true }, [], today).includes('Đã xong · Hôm nay'));
  assert.ok(taskDayMetaHtml({ id: 'd2', due: '', done: true }, [], today).includes('Đã xong'));

  // ptDd keeps title inside .dd-t and date badge in sibling .dd-meta so long titles cannot truncate dates
  const td = new Date();
  const tdStr = `${td.getFullYear()}-${String(td.getMonth() + 1).padStart(2, '0')}-${String(td.getDate()).padStart(2, '0')}`;
  setData(
    [
      { id: 't1', t: 'Kiến thức C', l: 'c', p: 3, due: tdStr, done: false },
      { id: 't2', t: 'về vấn đề nhìn về hiện có và tương lai chỉ học từ quá khứ thay vì ngồi hối hận', l: 'inbox', p: 0, due: '', done: false }
    ],
    [],
    [{ id: 'inbox', n: 'Hộp thư', c: '#4466f2' }, { id: 'c', n: 'C/C++', c: '#3b82f6' }],
    't1'
  );
  const ddHtml = ptDd('pp-dd', true);
  assert.ok(ddHtml.includes('<span class="dd-t"><b class="ldot" style="background:#3b82f6"></b>Kiến thức C</span><span class="dd-meta dd-meta-today">Hôm nay</span>'));
  assert.ok(ddHtml.includes('</span><span class="dd-meta dd-meta-none">Chưa xếp ngày</span>'));
  assert.ok(actions.includes('taskDayMetaHtml(x)') && actions.includes('syncBtnMeta(btn,id?b:null)'));
  assert.ok(css.includes('.dd-o > span:not(.dd-meta)') && css.includes('.dd-b > span:not(.dd-meta)') && css.includes('.dd-meta-today') && css.includes('ddin-m'));
  assert.ok(css.includes('#gcb:has(span), #gcb.has-txt') && css.includes('.sb-tools button { flex: 1 1 0; min-width: 0; overflow: hidden;'));
});

test('Break sound & ambient settings work independently and end-of-timer ringtones never overlap or duplicate', () => {
  const core = read('focus/focus-core.js');
  const sound = read('focus/focus-sound.js');
  const pomo = read('focus/focus-pomodoro.js');
  const actions = read('focus/focus-actions.js');
  const sync = read('focus/focus-sync.js');

  const store = new Map();
  const stoppedOscs = [];
  const fbZeroed = [];
  let nowClock = 1000;
  class FakeDate extends Date {
    static now() { return nowClock; }
  }

  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    navigator: {},
    matchMedia: () => ({ matches: false }),
    A: {},
    document: { querySelector: () => ({ textContent: '', innerHTML: '', classList: { toggle: () => {}, add: () => {}, remove: () => {} }, setAttribute: () => {} }), querySelectorAll: () => [], addEventListener: () => {} },
    addEventListener: () => {},
    render: () => {},
    renderPomo: () => {},
    tickPomo: () => {},
    pendClose: () => {},
    pSave: () => {},
    pSched: () => {},
    pUnsched: () => {},
    pNotify: () => {},
    pipOK: () => false,
    pipIsOn: () => false,
    pipRender: () => {},
    pipTick: () => {},
    pipOpen: () => {},
    toast: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    setTimeout, clearTimeout, Date: FakeDate, Math, JSON, Set, Map, Array, Object, Number, String, Promise, URLSearchParams
  };
  ctx.window = ctx;
  let oscId = 0;
  let delayIdx = 0;
  ctx.AudioContext = function MockAudioContext() {
    const param = (trackZero = false) => ({
      value: 0,
      setValueAtTime: v => { if (trackZero && v === 0) fbZeroed.push(true); },
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      setTargetAtTime: () => {},
      cancelScheduledValues: () => {}
    });
    const node = () => ({ connect: () => {}, disconnect: () => {}, gain: param(), frequency: param(), delayTime: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), Q: param() });
    return {
      currentTime: 2.0,
      sampleRate: 44100,
      state: 'running',
      destination: {},
      createDynamicsCompressor: () => node(),
      createGain: () => {
        const idx = delayIdx++;
        return { connect: () => {}, disconnect: () => {}, gain: param(idx >= 0) };
      },
      createBiquadFilter: () => node(),
      createDelay: () => node(),
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
      createBufferSource: () => ({ ...node(), buffer: null, start: () => {}, stop: () => {} }),
      createOscillator: () => {
        const id = ++oscId;
        return { ...node(), id, type: 'sine', start: () => {}, stop: () => { stoppedOscs.push(id); } };
      }
    };
  };

  const vmCtx = vm.createContext(ctx);
  vm.runInContext(core, vmCtx);
  vm.runInContext(sound, vmCtx);
  vm.runInContext(sync, vmCtx);
  vm.runInContext(pomo, vmCtx);
  vm.runInContext(';this.__out = { S, getS: () => S, P, norm, normSoundCfg, canPlaySoundEvent, resolveAmbientMode, shouldAmbientPlay, hasFocusData, FocusSound, pEnd, pStart, tickOn, AMBIENT_BREAK_MODES, saveLocalAudioVols, loadLocalAudioVols, partitionFocusState, syncComparable, applyRemoteData };', vmCtx);

  const { S, getS, P, norm, normSoundCfg, canPlaySoundEvent, resolveAmbientMode, shouldAmbientPlay, hasFocusData, FocusSound, pEnd, tickOn, AMBIENT_BREAK_MODES, saveLocalAudioVols, loadLocalAudioVols, partitionFocusState, syncComparable, applyRemoteData } = ctx.__out;

  // 1. Defaults, legacy migration, and clean empty workspace
  assert.deepEqual(Array.from(AMBIENT_BREAK_MODES, m => m.id), ['tick', 'tickQuartz', 'tickLoft', 'off']);
  const def = normSoundCfg({});
  assert.equal(def.sndFocus, true);
  assert.equal(def.sndBreak, true);
  assert.equal(def.tkb, false);
  assert.equal(def.ringFocus, 'classic');
  assert.equal(def.ringBreak, 'crystal');
  assert.equal(def.ambientBreak, 'tick');
  assert.equal(def.ambientBreakVol, 35);
  assert.equal(hasFocusData(norm({})), false);

  const legRing = normSoundCfg({ ringtone: 'zen', snd: false, ambientBreak: 'rain' });
  assert.equal(legRing.ringFocus, 'zen');
  assert.equal(legRing.ringBreak, 'zen');
  assert.equal(legRing.sndFocus, false);
  assert.equal(legRing.sndBreak, false);
  assert.equal(legRing.ambientBreak, 'tick', 'Removed non-tick break modes should migrate cleanly to default tick');
  assert.equal(normSoundCfg({ ambientBreak: 'tickPendulum' }).ambientBreak, 'tick', 'Removed tickPendulum must fall back to tick');
  assert.equal(normSoundCfg({ ambientBreak: 'tickDrop' }).ambientBreak, 'tick', 'Removed tickDrop must fall back to tick');

  // 2. Independent focus vs break ringtone gating and independent 3-slider gating
  assert.equal(canPlaySoundEvent({ ...def, sndFocus: false, sndBreak: true }, 'ringFocus'), false);
  assert.equal(canPlaySoundEvent({ ...def, sndFocus: false, sndBreak: true }, 'ringBreak'), true);
  assert.equal(canPlaySoundEvent({ ...def, sndFocus: true, sndBreak: false }, 'ringFocus'), true);
  assert.equal(canPlaySoundEvent({ ...def, sndFocus: true, sndBreak: false }, 'ringBreak'), false);
  assert.equal(canPlaySoundEvent({ ...def, vol: 0, ambientBreakVol: 45, tkb: true }, 'tickBreak'), true, 'tickBreak uses ambientBreakVol independently of vol');
  assert.equal(canPlaySoundEvent({ ...def, vol: 80, ambientBreakVol: 0, tkb: true }, 'tickBreak'), false, 'tickBreak mutes when ambientBreakVol is 0');
  assert.equal(resolveAmbientMode({ ...def, ambient: 'rain', ambientVol: 0, ambientBreak: 'tickLoft', ambientBreakVol: 40 }, true, 'b'), 'tickLoft', 'Break ambient stays active via ambientBreakVol when ambientVol is 0');
  assert.equal(resolveAmbientMode({ ...def, ambient: 'rain', ambientVol: 60, ambientBreak: 'tickLoft', ambientBreakVol: 0 }, true, 'b'), 'off', 'Break ambient mutes when ambientBreakVol is 0');
  assert.equal(resolveAmbientMode({ ...def, ambient: 'rain', ambientVol: 60, ambientBreakVol: 0 }, true, 'f'), 'rain', 'Focus ambient uses ambientVol independently of ambientBreakVol');

  // 3. Break ambient resolution (only 3 tick-tock styles + off)
  assert.equal(resolveAmbientMode(def, true, 'b'), 'tick');
  assert.equal(shouldAmbientPlay(def, true, 'b'), true);
  assert.equal(resolveAmbientMode(def, false, 'b'), 'off');
  assert.equal(resolveAmbientMode({ ...def, ambient: 'rain', ambientBreak: 'off' }, true, 'b'), 'off');
  assert.equal(shouldAmbientPlay({ ...def, ambient: 'rain', ambientBreak: 'off' }, true, 'b'), false);
  for (const style of ['tick', 'tickQuartz', 'tickLoft']) {
    assert.equal(resolveAmbientMode({ ...def, ambient: 'off', ambientBreak: style }, true, 'b'), style);
    assert.equal(shouldAmbientPlay({ ...def, ambient: 'off', ambientBreak: style }, true, 'b'), true);
    assert.equal(resolveAmbientMode({ ...def, ambient: 'off', ambientBreak: style }, true, 'f'), 'off');
    assert.equal(FocusSound.previewBreakTick(style), true, `previewBreakTick(${style}) should synthesize cleanly`);
  }

  // Break ambient tick styles activate smoothly and suppress redundant tickBreak interval ticks even when tkb=true
  P.run = true; P.mode = 'b';
  S.cfg.ambientBreak = 'tickQuartz'; S.cfg.tkb = true;
  assert.equal(FocusSound.syncAmbient(), true);
  assert.equal(FocusSound.isAmbientActive(), true);
  assert.equal(tickOn(), false, 'tickOn must suppress redundant tickBreak when any break tick ambient is active');
  S.cfg.ambientBreak = 'off';
  assert.equal(tickOn(), true);
  FocusSound.stopAmbient(true);
  S.cfg.ambientBreak = 'tick'; S.cfg.tkb = false; P.run = false; P.mode = 'f';

  // 4. Ringtone cancellation + 500ms dedupe guard
  stoppedOscs.length = 0;
  fbZeroed.length = 0;
  assert.equal(FocusSound.playRingtone('f', { force: false }), true);
  assert.equal(FocusSound.playRingtone('f', { force: false }), false, 'Non-forced duplicate ringtone within 500ms must be suppressed');
  nowClock += 600;
  assert.equal(FocusSound.playRingtone('b', { force: false }), true, 'Subsequent ringtone stops old oscillators before playing');
  assert.ok(stoppedOscs.length > 0, 'Previous ringtone oscillators must be explicitly stopped');
  assert.ok(fbZeroed.length > 0, 'Previous ringtone delay feedback gain must be zeroed');

  // 5. pEnd(true) auto-transition plays pre-flip ringtone once and starts break quietly without pomoStart overlap
  const playCalls = [];
  const ringCalls = [];
  const origPlay = FocusSound.play;
  const origRing = FocusSound.playRingtone;
  FocusSound.play = (ev, opts) => { playCalls.push([ev, opts]); return origPlay(ev, opts); };
  FocusSound.playRingtone = (m, opts) => { ringCalls.push([m, opts]); return origRing(m, opts); };

  nowClock += 1000;
  S.cfg.ab = true;
  S.cfg.af = true;
  P.mode = 'f';
  P.run = true;
  P.tot = 1500;
  P.left = 0;
  P.end = nowClock;
  P.st = nowClock - 1500000;

  pEnd(true);
  assert.deepEqual(ringCalls, [['f', undefined]], 'Focus completion must ring focus-end tone once');
  assert.equal(playCalls.some(([ev]) => ev === 'pomoStart'), false, 'Auto-transition into break must be quiet so pomoStart does not overlap ding');
  assert.equal(P.mode, 'b');
  assert.equal(P.run, true);

  // Break completion rings break-end tone and enters focus quietly
  nowClock += 1000;
  ringCalls.length = 0;
  playCalls.length = 0;
  pEnd(true);
  assert.deepEqual(ringCalls, [['b', undefined]], 'Break completion must ring break-end tone once');
  assert.equal(playCalls.some(([ev]) => ev === 'pomoStart'), false, 'Auto-transition into focus must be quiet so pomoStart does not overlap ding');
  assert.equal(P.mode, 'f');

  // 6. UI & controls check
  for (const heading of ['Chung &amp; Chất âm', 'Trong lúc Tập trung', 'Trong lúc Nghỉ ngơi', 'Điều khiển Đồng hồ', 'Nhiệm vụ &amp; Thói quen']) {
    assert.ok(actions.includes(heading), `Audio settings tab missing group: ${heading}`);
  }
  for (const attr of ['sndFocus', 'sndBreak', 'sndringf', 'sndringb', 'sndambb']) {
    assert.ok(actions.includes(attr), `Audio UI/actions missing handler/key: ${attr}`);
  }
  assert.ok(actions.includes("prev:id=>{const isB=id==='b';FocusSound?.previewRingtone?.(isB?(S.cfg.ringBreak||'crystal'):(S.cfg.ringFocus||'classic'),isB?'b':'f')}"));
  assert.ok(pomo.includes('FocusSound?.stopRingtone?.(true)') && pomo.includes('pStart({quiet:true'));

  for (const volAttr of ['data-vol="sfx"', 'data-vol="amb"', 'data-vol="brk"', 'saveLocalAudioVols()', 'data-a="ambguide"', 'openAmbGuide', 'positionAmbGuide', 'ambguidepop']) {
    assert.ok(actions.includes(volAttr), `Audio UI/actions missing independent local volume slider hook or bubble guide: ${volAttr}`);
  }

  // 7. Studio audio assets & clean architecture checks (no TV-static blips/hiss, tickLoft preserved, pendulum/drop removed)
  const audioDirFiles = [
    'amb-rain.mp3', 'amb-wind.mp3', 'amb-brown.mp3',
    'amb-pink.mp3', 'amb-green.mp3', 'amb-white.mp3',
    'amb-alpha.mp3', 'amb-beta.mp3', 'amb-gamma.mp3',
    'tick-wood-a.mp3', 'tick-wood-b.mp3',
    'tick-quartz-a.mp3', 'tick-quartz-b.mp3',
    'ui-wood-tap.mp3', 'ui-pop.mp3', 'ring-bell.mp3', 'ring-crystal.mp3'
  ];
  for (const fname of audioDirFiles) {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'focus/audio', fname)), `Missing audio asset focus/audio/${fname}`);
    assert.ok(sound.includes(fname), `focus-sound.js must wire focus/audio/${fname}`);
  }
  for (const removed of ['tick-pendulum-a.mp3', 'tick-pendulum-b.mp3', 'tick-drop-a.mp3', 'tick-drop-b.mp3']) {
    assert.equal(fs.existsSync(path.join(process.cwd(), 'focus/audio', removed)), false, `Removed audio asset should not exist: ${removed}`);
    assert.equal(sound.includes(removed), false, `focus-sound.js must not reference removed ${removed}`);
  }
  assert.ok(!sound.includes('rainDropTimer'), 'Rain ambient must use real rain sample without synthetic droplet oscillator blips');
  assert.ok(!sound.includes('airGain'), 'Break clock ticks must not inject pink-noise room hiss');
  assert.ok(sound.includes("mode === 'brown' ? 1450"), 'Brown noise fallback must not choke mids below 280 Hz');
  assert.ok(sound.includes("if (mode === 'brown') return 0.85;"), 'Brown noise uses calibrated presence gain');
  assert.ok(sound.includes("style === 'tickLoft'") && sound.includes('659.25'), 'tickLoft bamboo tick must stay preserved');
  assert.equal(FocusSound.previewPack('arcade'), true);
  assert.equal(FocusSound.previewPack('crisp'), true);
  assert.equal(FocusSound.previewPack('zen'), true);
  assert.equal(FocusSound.previewPack('wood'), true);

  // 8. All 3 volume sliders (SFX, focus ambient, break tick) stay strictly device-local and never sync across devices
  S.cfg.vol = 15;
  S.cfg.ambientVol = 80;
  S.cfg.ambientBreakVol = 25;
  saveLocalAudioVols();
  assert.deepEqual({ ...loadLocalAudioVols() }, { vol: 15, ambientVol: 80, ambientBreakVol: 25 });
  assert.equal(hasFocusData(norm({ cfg: { vol: 10, ambientVol: 95, ambientBreakVol: 5 } })), false, 'Local-only volume tweaks must not mark workspace dirty for cloud sync');
  const partitioned = partitionFocusState(S);
  assert.equal('vol' in partitioned.core.cfg, false);
  assert.equal('ambientVol' in partitioned.core.cfg, false);
  assert.equal('ambientBreakVol' in partitioned.core.cfg, false);
  const diffVolA = norm({ tasks: [{ id: 'v1', t: 'Focus', l: 'inbox', p: 1 }], cfg: { vol: 5, ambientVol: 10, ambientBreakVol: 15 } });
  const diffVolB = norm({ tasks: [{ id: 'v1', t: 'Focus', l: 'inbox', p: 1 }], cfg: { vol: 95, ambientVol: 90, ambientBreakVol: 85 } });
  assert.equal(syncComparable(diffVolA), syncComparable(diffVolB), 'Cloud comparison must ignore device-local volume sliders');
  applyRemoteData({ tasks: [{ id: 'v1', t: 'Focus from phone', l: 'inbox', p: 1 }], cfg: { vol: 100, ambientVol: 100, ambientBreakVol: 100, ambient: 'rain' } }, 12);
  assert.equal(getS().cfg.vol, 15, 'applyRemoteData must preserve local SFX volume');
  assert.equal(getS().cfg.ambientVol, 80, 'applyRemoteData must preserve local focus ambient volume');
  assert.equal(getS().cfg.ambientBreakVol, 25, 'applyRemoteData must preserve local break volume');
  assert.equal(getS().cfg.ambient, 'rain', 'applyRemoteData still applies synced non-volume audio settings');
});

test('Cross-device Pomodoro timer sync handles clock skew, seq transactions, break-end alerts, sid dedup, and Android alarms', async () => {
  const core = read('focus/focus-core.js');
  const sound = read('focus/focus-sound.js');
  const pomo = read('focus/focus-pomodoro.js');
  const sync = read('focus/focus-sync.js');
  const rules = read('firestore.rules');
  const blueprint = JSON.parse(read('firebase-blueprint.json'));
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const receiverKt = read('android/app/src/main/java/com/focus/app/TimerAlertReceiver.kt');
  const mainKt = read('android/app/src/main/java/com/focus/app/MainActivity.kt');

  assert.ok(rules.includes('function isValidFocusTimer(data)') && rules.includes("match /live/{docId}") && rules.includes("docId == 'timer'"));
  assert.ok(blueprint.entities.FocusTimerState && blueprint.firestore['/focus/{userId}/live/{docId}']);
  assert.ok(manifest.includes('.TimerAlertReceiver') && receiverKt.includes('AlarmManager') && mainKt.includes('TimerAlertReceiver.schedule'));

  const makeDevice = (writerLabel) => {
    const store = new Map();
    const notifications = [];
    const ringtones = [];
    const toasts = [];
    let nowClock = 1_750_000_000_000;
    const dummyEl = () => ({ textContent: '', innerHTML: '', hidden: false, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelector: () => null });
    const ctx = {
      window: {},
      location: { search: '', pathname: '/', hostname: 'localhost', origin: 'http://localhost:3000' },
      history: { replaceState() {} },
      innerWidth: 390,
      matchMedia: () => ({ matches: true }),
      navigator: {},
      document: {
        hidden: false,
        title: 'Focus',
        activeElement: null,
        body: { appendChild() {}, classList: { toggle() {}, contains: () => false } },
        querySelector: () => dummyEl(),
        querySelectorAll: () => [],
        addEventListener() {},
        createElement: () => dummyEl()
      },
      localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
      addEventListener() {},
      A: {},
      render() {},
      remind() {},
      gSync() {},
      uiDialog: async () => null,
      uiConfirm: async () => false,
      toast: (m, t) => toasts.push([m, t]),
      pNotify: wasF => notifications.push(wasF),
      pSched: async () => {},
      pUnsched: async () => {},
      pendClose: () => {},
      pipOK: () => false,
      pipIsOn: () => false,
      pipRender: () => {},
      pipTick: () => {},
      pipOpen: () => {},
      setTimeout,
      clearTimeout,
      setInterval: () => 0,
      clearInterval: () => {},
      URLSearchParams,
      Date: class extends Date { constructor(...a) { super(...(a.length ? a : [nowClock])); } static now() { return nowClock; } },
      Math, JSON, Set, Map, Array, Object, Number, String, Promise
    };
    ctx.window = ctx;
    const dialogs = [];
    const vmCtx = vm.createContext({ ...ctx, uiDialog: async opts => { dialogs.push(opts); return null; } });
    vm.runInContext(core, vmCtx);
    vm.runInContext(sound, vmCtx);
    vm.runInContext(pomo, vmCtx);
    vm.runInContext(sync.replace('const CID=', 'let CID='), vmCtx);
    vm.runInContext(`
      CID = ${JSON.stringify(writerLabel)};
      const origDing = ding;
      ding = m => { this.__rings.push(m); return origDing(m); };
      this.__rings = [];
      this.__api = {
        S: () => S,
        P: () => P,
        getMeta: () => timerSyncMeta,
        getSyncMeta: () => syncMeta,
        setSyncMeta: v => { syncMeta = v; },
        setReady: v => { syncReady = v; },
        setFb: v => { fb = v; },
        setUser: v => { user = v; },
        computeTimerWritePayload,
        computeSyncedTimerState,
        applyRemoteTimer,
        pushTimer,
        pullTimer,
        listenTimer,
        pull,
        push,
        listen,
        pStart,
        pPause,
        pEnd,
        logS,
        hasFocusData,
        syncComparable,
        norm,
        left
      };
    `, vmCtx);
    return { vmCtx, api: vmCtx.__api, notifications, rings: vmCtx.__rings, toasts, dialogs, setClock: n => { nowClock = n; } };
  };

  const pc = makeDevice('pc-device');
  const phone = makeDevice('phone-device');

  // Default syncTimer=true does not dirty empty workspace
  assert.equal(pc.api.norm({}).cfg.syncTimer, true);
  assert.equal(pc.api.hasFocusData(pc.api.norm({})), false);

  // Payload clamps long task titles & keeps exact Firestore rule keys
  const payload = pc.api.computeTimerWritePayload(
    { mode: 'b', run: true, end: 1_750_000_300_000, left: 300, tot: 300, tid: 't1', sid: 's1', st: 1_750_000_000_000 },
    { f: 25, b: 5 },
    { t: 'X'.repeat(200) },
    3,
    'pc-device',
    1_750_000_000_000,
    { reason: 'start', doneSid: 'prevSid', doneMode: 'f' }
  );
  assert.equal(payload.taskTitle.length, 140);
  assert.equal(payload.seq, 3);
  assert.equal(payload.remMs, 300000);
  assert.equal(payload.doneSid, 'prevSid');
  assert.equal(payload.doneMode, 'f');

  // Clock-skew compensation: PC clock is 10 minutes ahead of NTP/serverTimestamp, remMs is 300s -> anchors to updatedAtMs + remMs
  const nowPhone = 1_750_000_010_000;
  const skewedRemote = {
    mode: 'b',
    run: true,
    end: nowPhone + 900_000, // skewed rawEnd (+15 min instead of +5 min)
    left: 300,
    tot: 300,
    remMs: 300_000,
    sentAt: nowPhone + 600_000,
    updatedAtMs: 1_750_000_000_000, // actual server time (10s ago)
    st: 1_750_000_000_000,
    tid: 'task1',
    taskTitle: 'Ôn Từ vựng',
    sid: 'brk-1',
    doneSid: 'foc-0',
    doneMode: 'f',
    reason: 'end',
    seq: 4,
    writer: 'pc-device'
  };
  const resSkew = phone.api.computeSyncedTimerState({}, { seq: 1, lastDoneSid: '' }, skewedRemote, nowPhone, 'phone-device');
  assert.equal(resSkew.action, 'apply');
  assert.equal(resSkew.nextP.end, 1_750_000_300_000, 'Skewed rawEnd must fall back to server updatedAtMs + remMs');
  assert.equal(resSkew.nextP.left, 290);
  assert.equal(resSkew.notifyEndMode, 'f');

  // Stale seq & self echo are ignored
  assert.equal(phone.api.computeSyncedTimerState({}, { seq: 4 }, { ...skewedRemote, seq: 4 }, nowPhone, 'phone-device').action, 'ignore');
  assert.equal(phone.api.computeSyncedTimerState({}, { seq: 2 }, skewedRemote, nowPhone, 'pc-device').action, 'ignore');

  // Stale completion > 90s old suppresses belated ringtone notification
  const staleRes = phone.api.computeSyncedTimerState({}, { seq: 1, lastDoneSid: '' }, skewedRemote, nowPhone + 120_000, 'phone-device');
  assert.equal(staleRes.notifyEndMode, '');

  // Shared Firestore mock verifies PC -> Phone break sync and remote break-end alert without duplicate logS
  const remoteDb = new Map();
  let serverTsClock = 1_750_000_000_000;
  const makeFakeFb = (uid) => ({
    F: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      serverTimestamp: () => ({ toMillis: () => serverTsClock }),
      getDocFromServer: async r => {
        const d = remoteDb.get(r.path);
        return { exists: () => !!d, data: () => d, metadata: { fromCache: false } };
      },
      runTransaction: async (_db, fn) => {
        const ops = [];
        const tx = {
          get: async r => {
            const d = remoteDb.get(r.path);
            return { exists: () => !!d, data: () => d };
          },
          set: (r, val) => ops.push(['set', r.path, val])
        };
        const out = await fn(tx);
        for (const [, p, val] of ops) {
          const resolved = { ...val, updatedAt: { toMillis: () => serverTsClock } };
          remoteDb.set(p, resolved);
        }
        return out;
      }
    },
    db: {},
    auth: { currentUser: { uid } }
  });

  pc.api.setFb(makeFakeFb('u1'));
  pc.api.setUser({ uid: 'u1' });
  phone.api.setFb(makeFakeFb('u1'));
  phone.api.setUser({ uid: 'u1' });

  // PC starts a 5-min break with taskTitle
  pc.api.S().tasks = [{ id: 't1', t: 'Đọc sách', l: 'inbox', p: 1 }];
  Object.assign(pc.api.P(), { mode: 'b', tid: 't1', tot: 300, left: 300, run: false, sid: '' });
  pc.api.pStart({ reason: 'start' });
  assert.equal(await pc.api.pushTimer({ reason: 'start' }), true);
  assert.ok(remoteDb.get('focus/u1/live/timer'));

  // 10s later, phone wakes up while user is walking and pulls timer
  phone.setClock(1_750_000_010_000);
  assert.equal(await phone.api.pullTimer(), true);
  assert.equal(phone.api.P().mode, 'b');
  assert.equal(phone.api.P().run, true);
  assert.equal(phone.api.P().taskTitle, 'Đọc sách');
  assert.equal(phone.api.P().remoteOwner, 'pc-device');
  assert.equal(phone.api.left(), 290);

  // PC finishes the break and writes doneSid/doneMode='b'
  serverTsClock = 1_750_000_300_000;
  pc.setClock(1_750_000_300_000);
  pc.api.pEnd(true);
  await pc.api.pushTimer({ reason: 'end', doneSid: remoteDb.get('focus/u1/live/timer')?.doneSid || 'brk-done-1', doneMode: 'b' });

  // Phone receives live snapshot -> rings & notifies break end once; second replay of same doneSid does not double-ring
  phone.setClock(1_750_000_301_000);
  const liveDoc = remoteDb.get('focus/u1/live/timer');
  assert.equal(phone.api.applyRemoteTimer({ ...liveDoc, seq: liveDoc.seq + 1, doneSid: 'brk-done-9', doneMode: 'b' }, { fromLive: true }), true);
  assert.deepEqual(phone.notifications, [false], 'Phone must receive break-end alert (wasF=false)');
  assert.deepEqual(Array.from(phone.rings), ['b']);

  // Replaying same doneSid does not double-ring or double-notify
  assert.equal(phone.api.applyRemoteTimer({ ...liveDoc, seq: liveDoc.seq + 2, doneSid: 'brk-done-9', doneMode: 'b' }, { fromLive: true }), true);
  assert.equal(phone.notifications.length, 1);
  assert.equal(phone.rings.length, 1);

  // Session ID deduplication prevents duplicate focus logs across devices
  assert.equal(pc.api.logS(25, true, 'sess-xyz'), true);
  assert.equal(pc.api.logS(25, true, 'sess-xyz'), false);
  assert.equal(pc.api.S().log.length, 1);

  // Offline pullTimer failure must NOT prevent listenTimer from attaching and receiving later remote break updates
  const offlinePhone = makeDevice('phone-offline');
  let snapshotCb = null;
  let snapshotErrors = 0;
  offlinePhone.api.setFb({
    F: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      getDocFromServer: async () => { throw new Error('Failed to get document because the client is offline.'); },
      onSnapshot: (_ref, onNext, _onErr) => {
        snapshotCb = onNext;
        return () => { snapshotCb = null; };
      }
    },
    db: {},
    auth: { currentUser: { uid: 'u1' } }
  });
  offlinePhone.api.setUser({ uid: 'u1' });
  offlinePhone.vmCtx.listenTimer();
  assert.equal(await offlinePhone.api.pullTimer(), false);
  assert.equal(typeof snapshotCb, 'function', 'listenTimer must stay attached even when initial pullTimer fails offline');
  assert.equal(offlinePhone.toasts.length, 0, 'Transient offline error must not spam toast');
  snapshotCb({
    exists: () => true,
    metadata: { hasPendingWrites: false, fromCache: false },
    data: () => ({
      mode: 'b', run: true, end: 1_750_000_310_000, left: 300, tot: 300, remMs: 300_000,
      sentAt: 1_750_000_010_000, updatedAt: { toMillis: () => 1_750_000_010_000 },
      st: 1_750_000_010_000, tid: 't1', taskTitle: 'Đọc sách', sid: 'brk-live-1',
      doneSid: '', doneMode: '', reason: 'start', seq: 9, writer: 'pc-device'
    })
  });
  assert.equal(offlinePhone.api.P().mode, 'b');
  assert.equal(offlinePhone.api.P().run, true);
  assert.equal(offlinePhone.api.P().taskTitle, 'Đọc sách');

  // Permission-denied surfaces a single clear warning toast without spamming
  const permPhone = makeDevice('phone-perm');
  permPhone.api.setFb({
    F: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      getDocFromServer: async () => { throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }); }
    },
    db: {},
    auth: { currentUser: { uid: 'u1' } }
  });
  permPhone.api.setUser({ uid: 'u1' });
  assert.equal(await permPhone.api.pullTimer(), false);
  assert.equal(await permPhone.api.pullTimer(), false);
  assert.equal(permPhone.toasts.length, 1);

  // Freshly started active local break (seq === 0, dirty === true) beats older remote idle doc even if remote has higher seq
  const freshPc = makeDevice('pc-fresh');
  const staleDb = new Map([
    ['focus/u1/live/timer', {
      mode: 'f', run: false, end: 0, left: 1500, tot: 1500, remMs: 1500_000,
      sentAt: 1_749_990_000_000, updatedAt: { toMillis: () => 1_749_990_000_000 },
      st: 0, tid: '', taskTitle: '', sid: '', doneSid: '', doneMode: '', reason: 'reset', seq: 5, writer: 'old-device'
    }]
  ]);
  freshPc.setClock(1_750_000_000_000);
  freshPc.api.setFb({
    F: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      serverTimestamp: () => ({ toMillis: () => 1_750_000_000_000 }),
      getDocFromServer: async r => {
        const d = staleDb.get(r.path);
        return { exists: () => !!d, data: () => d, metadata: { fromCache: false } };
      },
      runTransaction: async (_db, fn) => {
        const ops = [];
        const tx = {
          get: async r => { const d = staleDb.get(r.path); return { exists: () => !!d, data: () => d }; },
          set: (r, val) => ops.push(['set', r.path, val])
        };
        const out = await fn(tx);
        for (const [, p, val] of ops) staleDb.set(p, { ...val, updatedAt: { toMillis: () => 1_750_000_000_000 } });
        return out;
      }
    },
    db: {},
    auth: { currentUser: { uid: 'u1' } }
  });
  freshPc.api.setUser({ uid: 'u1' });
  Object.assign(freshPc.api.P(), { mode: 'b', run: true, tot: 300, left: 300, end: 1_750_000_300_000, st: 1_750_000_000_000, sid: 'fresh-brk' });
  freshPc.api.getMeta().dirty = true;
  freshPc.api.getMeta().seq = 0;
  assert.equal(await freshPc.api.pullTimer(), true);
  assert.equal(staleDb.get('focus/u1/live/timer').mode, 'b');
  assert.equal(staleDb.get('focus/u1/live/timer').run, true);
  assert.equal(staleDb.get('focus/u1/live/timer').seq, 6);

  // SW cache versions, actions toggle, Live Alerts settings, and mobile mini-bar break styling checks
  const sw = read('sw.js');
  const fsw = read('focus/focus-sw.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');
  assert.ok(sw.includes('"atomic-focus-v78"') && sw.includes('"focus/focus-sound.js"') && !sw.includes('focus-yt.js') && sw.includes('"focus/audio/amb-rain.mp3"') && sw.includes('"focus/audio/amb-pink.mp3"') && sw.includes('"focus/audio/amb-gamma.mp3"'));
  assert.ok(fsw.includes("'focus-v96'") && fsw.includes("'focus-sound.js'") && !fsw.includes('focus-yt.js') && fsw.includes("'audio/amb-rain.mp3'") && fsw.includes("'audio/amb-pink.mp3'") && fsw.includes("'audio/amb-gamma.mp3'"));
  assert.ok(css.includes('--sab: env(safe-area-inset-bottom, 0px)') && css.includes('html.apk { --sab: 0px; }') && css.includes('body.vh .hb-root { padding-top: 0; padding-bottom: 0; }'));
  assert.ok(sync.includes('if(isTimerSyncEnabled()){listenTimer();void pullTimer()}') && actions.includes("if(typeof listenTimer==='function')listenTimer()"));
  assert.ok(actions.includes("swH('liveAlert'") && actions.includes("swH('liveAlertSec'") && actions.includes('androidlivecfg'));
  assert.ok(css.includes('@media (max-width: 600px)') && css.includes('dialog.ui') && css.includes('#pform.pmf') && css.includes('.snd-pop'));
  const views = read('focus/focus-views.js');
  assert.ok(views.includes("'Th'+(d.getMonth()+1)") && views.includes('firstMonthCol>=3'));
  assert.ok(css.includes('.yg-scroll') && css.includes('aspect-ratio: 1; height: auto;') && css.includes('.stg > .st-det, .stg > .yg-card'));
  const html = read('index.html');
  const hViews = read('habit/js/views.js');
  const hModals = read('habit/css/modals.css');
  const hThemes = read('habit/css/themes.css');
  const hStats = read('habit/css/stats.css');
  assert.ok(hViews.includes('<div class="meta-sub">') && hViews.includes('has-stamp'));
  assert.ok(hStats.includes('.hb-root .habit-card > .diff-stamp') && hStats.includes('transform: rotate(-4deg);') && hStats.includes('top: -10px;') && hStats.includes('.hb-root .diff-stamp.rs-6') && hThemes.includes('padding: 2px 7px 2px 5px;'));
  assert.ok(html.includes('class="hb-name-row"') && html.includes('class="hb-dt-row"'));
  assert.ok(hModals.includes('.hb-root .hb-name-row') && hModals.includes('max-width: min(298px, calc(100vw - 24px))') && hModals.includes('-webkit-line-clamp: 2'));
  assert.ok(hThemes.includes('.hb-root .dlg') && hThemes.includes('width: min(100%, 324px)'));
  assert.ok(hStats.includes('.hb-root .rs-row') && hStats.includes('grid-template-columns: 32px minmax(0, 1fr) auto'));
  assert.equal(pc.api.norm({}).cfg.liveAlert, true);
  assert.equal(pc.api.norm({}).cfg.liveAlertSec, true);
  assert.equal(pc.api.hasFocusData(pc.api.norm({})), false);
  assert.ok(pomo.includes("pm.classList.toggle('brk',isB)") && pomo.includes("'Nghỉ'") && css.includes('.pomo.brk'));
  assert.equal(snapshotErrors, 0);

  // norm() strips _liveTimer cleanly without polluting S or syncComparable
  const cleanEmpty = pc.api.norm({ tasks: [], _liveTimer: { seq: 9, mode: 'b', run: true } });
  assert.equal('_liveTimer' in cleanEmpty, false);
  assert.equal(pc.api.hasFocusData(cleanEmpty), false);
  assert.equal(pc.api.syncComparable(cleanEmpty), pc.api.syncComparable(pc.api.norm({})));

  // Subcollection permission-denied (/live/timer & /shards/*) falls back seamlessly to focus/{uid}._liveTimer with 0 toasts & 0 false conflicts
  const fbDocStore = new Map([
    ['focus/u2', {
      json: JSON.stringify(pc.api.norm({ tasks: [{ id: 't1', t: 'Đọc sách', l: 'inbox', p: 1 }], upd: 1_750_000_000_000 })),
      upd: 1_750_000_000_000,
      rev: 5,
      writer: 'init-device'
    }]
  ]);
  const docWatchers = new Set();
  const makeRestrictedFb = () => ({
    F: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      collection: (_db, ...segs) => ({ path: segs.join('/') }),
      serverTimestamp: () => 'SERVER_TS',
      getDocFromServer: async r => {
        if (r.path.includes('/live/') || r.path.includes('/shards/')) {
          throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
        }
        const d = fbDocStore.get(r.path);
        return { exists: () => !!d, data: () => d, metadata: { fromCache: false } };
      },
      onSnapshot: (r, onNext, onErr) => {
        if (r.path.includes('/live/')) {
          queueMicrotask(() => onErr?.(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })));
          return () => {};
        }
        docWatchers.add(onNext);
        return () => docWatchers.delete(onNext);
      },
      runTransaction: async (_db, fn) => {
        const ops = [];
        const tx = {
          get: async r => {
            const d = fbDocStore.get(r.path);
            return { exists: () => !!d, data: () => d };
          },
          set: (r, val) => ops.push(['set', r.path, val]),
          delete: r => ops.push(['del', r.path])
        };
        const out = await fn(tx);
        for (const [op, p, val] of ops) {
          if (p.includes('/live/') || p.includes('/shards/')) {
            throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
          }
          if (op === 'set') {
            fbDocStore.set(p, val);
            if (p === 'focus/u2') {
              const snap = { exists: () => true, data: () => val, metadata: { hasPendingWrites: false, fromCache: false } };
              for (const cb of docWatchers) await cb(snap);
            }
          }
        }
        return out;
      }
    },
    db: {},
    auth: { currentUser: { uid: 'u2' } }
  });

  const restrictedPc = makeDevice('pc-restricted');
  const restrictedPhone = makeDevice('phone-restricted');
  restrictedPc.setClock(1_750_000_000_000);
  restrictedPhone.setClock(1_750_000_005_000);
  restrictedPc.api.setFb(makeRestrictedFb());
  restrictedPc.api.setUser({ uid: 'u2' });
  restrictedPhone.api.setFb(makeRestrictedFb());
  restrictedPhone.api.setUser({ uid: 'u2' });

  assert.equal(await restrictedPc.api.pull(), true);
  restrictedPc.api.listen();
  assert.equal(await restrictedPhone.api.pull(), true);
  restrictedPhone.api.listen();
  restrictedPhone.api.listenTimer();
  assert.equal(await restrictedPhone.api.pullTimer(), true);
  await new Promise(r => setTimeout(r, 0));

  // Phone edits a local task (dirty = true, matching lastRemoteDataSig before PC pushes break timer)
  restrictedPhone.api.S().tasks.push({ id: 't2', t: 'Việc mới trên điện thoại', l: 'inbox', p: 0, due: '', done: false });
  restrictedPhone.api.getSyncMeta().dirty = true;

  // PC starts a 5-min break -> live/timer denies -> falls back cleanly to focus/u2._liveTimer -> Phone receives live break with 0 toasts & 0 conflict dialogs
  Object.assign(restrictedPc.api.P(), { mode: 'b', tid: 't1', tot: 300, left: 300, run: false, sid: '' });
  restrictedPc.api.pStart({ reason: 'start' });
  assert.equal(await restrictedPc.api.pushTimer({ reason: 'start' }), true);
  await new Promise(r => setTimeout(r, 0));

  assert.equal(restrictedPc.toasts.filter(([, t]) => t === 'warn' || t === 'err').length, 0);
  assert.equal(restrictedPhone.toasts.filter(([, t]) => t === 'warn' || t === 'err').length, 0);
  assert.ok(restrictedPhone.toasts.some(([m, t]) => t === 'info' && m.includes('giờ nghỉ')));
  assert.equal(restrictedPhone.dialogs.length, 0, 'Timer-only update inside focus/{uid} must not pop conflict dialog on dirty device');
  assert.equal(restrictedPhone.api.P().mode, 'b');
  assert.equal(restrictedPhone.api.P().run, true);
  assert.equal(restrictedPhone.api.P().taskTitle, 'Đọc sách');

  // Phone pushes its local task edit even if its syncMeta.rev lagged behind timer-only rev bump -> retries cleanly & preserves _liveTimer!
  restrictedPhone.api.getSyncMeta().rev = 5;
  assert.equal(await restrictedPhone.api.push(), true);
  assert.equal(restrictedPhone.dialogs.length, 0, 'push() encountering timer-only rev bump must not pop false conflict dialog');
  const storedAfterPush = JSON.parse(fbDocStore.get('focus/u2').json);
  assert.ok(storedAfterPush._liveTimer && storedAfterPush._liveTimer.mode === 'b' && storedAfterPush._liveTimer.run === true, '_liveTimer must survive subsequent push() writes');
  assert.ok(storedAfterPush.tasks.some(t => t.id === 't2'));
});

test('Weekly habits support rest/freeze days, weekly streak chains, and dedicated weekly flames', async () => {
  const core = await import('../habit/js/core.js');
  const logic = await import('../habit/js/logic.js');
  const svg = await import('../habit/js/svg.js');

  // Pin deterministic Sunday 2026-04-19 (week: Mon 2026-04-13 .. Sun 2026-04-19)
  core.refreshCurrentDates(new Date('2026-04-19T12:00:00'));

  const resetStore = (habits, globalRest = {}) => {
    core.store.habits = habits;
    core.store.globalRest = globalRest;
    core.store.careerStartKey = null;
    core.store.careerResetHistory = [];
  };

  // 1. weeklyFlameTier milestones: [1, 2, 4, 8, 12, 24, 52]
  assert.equal(core.weeklyFlameTier(0), 0);
  assert.equal(core.weeklyFlameTier(1), 1);
  assert.equal(core.weeklyFlameTier(2), 2);
  assert.equal(core.weeklyFlameTier(4), 3);
  assert.equal(core.weeklyFlameTier(8), 4);
  assert.equal(core.weeklyFlameTier(12), 5);
  assert.equal(core.weeklyFlameTier(24), 6);
  assert.equal(core.weeklyFlameTier(52), 7);

  // 2. Rest day for 3x/tuần habit reduces weekly target to 2; consecutive day or met week blocks freeze
  const h3 = {
    id: 'w3',
    icon: '🏃',
    name: 'Chạy bộ',
    type: 'simple',
    difficulty: 2,
    weekly: 3,
    startDate: '2026-04-06',
    logs: {
      // Week 1 (2026-04-06..12): 3 done -> met
      '2026-04-06': { rank: null },
      '2026-04-08': { rank: null },
      '2026-04-10': { rank: null },
      // Week 2 (2026-04-13..19): 1 freeze + 2 done -> target reduced 3->2, met!
      '2026-04-13': { rank: null },
      '2026-04-15': { frozen: true },
      '2026-04-17': { rank: null }
    }
  };
  resetStore([h3]);

  const wsW2 = logic.weekStats(h3, new Date('2026-04-19T12:00:00'));
  assert.equal(wsW2.count, 2);
  assert.equal(wsW2.frozen, 1);
  assert.equal(wsW2.target, 2);
  assert.equal(wsW2.met, true);
  assert.equal(logic.isDue(h3, new Date('2026-04-19T12:00:00')), false);

  // Cannot freeze again in Week 2 (already met and max 1/week)
  const frzBlocked = logic.canFreeze(h3, '2026-04-19');
  assert.equal(frzBlocked.ok, false);

  // Streak is 2 consecutive weeks (Week 1 + Week 2)
  const s3 = logic.calc(h3);
  assert.equal(s3.weekly, true);
  assert.equal(s3.unit, 'week');
  assert.equal(s3.cur, 2);
  assert.equal(s3.best, 2);

  // 3. Consecutive rest day guard & unmet week reset vs 1x/tuần preserved protection
  const h1 = {
    id: 'w1',
    icon: '🧘',
    name: 'Thiền sâu',
    type: 'simple',
    difficulty: 1,
    weekly: 1,
    startDate: '2026-03-30',
    logs: {
      // Week 1 (2026-03-30..04-05): 1 done
      '2026-04-01': { rank: null },
      // Week 2 (2026-04-06..12): 0 done, 1 frozen -> target stays 1, preserved = true -> keeps chain 1
      '2026-04-08': { frozen: true },
      // Week 3 (2026-04-13..19): 1 done -> chain grows to 2!
      '2026-04-16': { rank: null }
    }
  };
  resetStore([h1]);
  const wsPreserved = logic.weekStats(h1, new Date('2026-04-10T12:00:00'));
  assert.equal(wsPreserved.target, 1);
  assert.equal(wsPreserved.preserved, true);
  assert.equal(wsPreserved.met, false);
  assert.equal(logic.calc(h1).cur, 2);

  // Consecutive day across week boundary or same week cannot freeze
  const hConsec = {
    id: 'wc',
    icon: '📖',
    name: 'Đọc sách tuần',
    type: 'simple',
    weekly: 3,
    startDate: '2026-04-13',
    logs: { '2026-04-18': { frozen: true } }
  };
  resetStore([hConsec]);
  assert.equal(logic.canFreeze(hConsec, '2026-04-19').ok, false);

  // 4. Global rest integrates cleanly with weekly habits without recursion
  const hGlobal = {
    id: 'wg',
    icon: '🏋️',
    name: 'Gym tuần',
    type: 'simple',
    weekly: 3,
    startDate: '2026-04-13',
    logs: { '2026-04-14': { rank: null }, '2026-04-16': { rank: null } }
  };
  resetStore([hGlobal], { '2026-04-17': true });
  assert.equal(logic.isFrozen(hGlobal, '2026-04-17'), true);
  const wsGlobal = logic.weekStats(hGlobal, new Date('2026-04-19T12:00:00'));
  assert.equal(wsGlobal.frozen, 1);
  assert.equal(wsGlobal.target, 2);
  assert.equal(wsGlobal.met, true);
  // Global rest eligibility rejects today since weekly quota is already met
  assert.equal(logic.canGlobalRest(new Date('2026-04-19T12:00:00')).ok, false);

  // 5. Career XP bonus uses weeklyFlameTier (+10% at 2 weeks) and protects merit when preserved
  resetStore([h3]);
  const career = logic.calcCareer();
  assert.ok(career.xp > 0);
  const smap = logic.streakByDay(h3);
  assert.equal(smap['2026-04-10'], 1);
  assert.equal(smap['2026-04-17'], 2);

  // 6. Dedicated weekly flame SVG + scoped CSS + dual Help modal assertions
  for (let tier = 1; tier <= 7; tier++) {
    const markup = svg.weeklyFlameSvg(tier);
    assert.ok(markup.includes('wk-flame') && markup.includes('class="fb"'), `Missing weekly flame SVG structure for tier ${tier}`);
  }
  const hViews = read('habit/js/views.js');
  const hUi = read('habit/js/ui.js');
  const hThemes = read('habit/css/themes.css');
  const hStats = read('habit/css/stats.css');
  assert.ok(hViews.includes('weeklyFlameSvg') && hViews.includes('fl-wk') && hViews.includes('wk-meter') && hViews.includes('card-freeze-bar') && hViews.includes('srow-kind is-wk'));
  assert.ok(hUi.includes('Lửa ngày') && hUi.includes('Lửa tuần') && hUi.includes('WEEK_FLAME_AT'));
  assert.ok(hThemes.includes('.hb-root .fl.fl-wk') && hThemes.includes('.hb-root .fl.fl-wk.wk-warm'));
  assert.ok(hStats.includes('.hb-root .habit-card.is-weekly') && hStats.includes('.hb-root .wk-meter') && hStats.includes('.hb-root .card-freeze-bar'));
});

test('Stats tab uses exact Habit flame badges and scheduled/countdown auto-tick enforces all safety guards', async () => {
  const core = await import('../habit/js/core.js');
  const logic = await import('../habit/js/logic.js');

  // 1. Time parsing and countdown formatting helpers
  assert.equal(core.isValidTimeStr('06:30'), true);
  assert.equal(core.isValidTimeStr('23:59'), true);
  assert.equal(core.isValidTimeStr('24:00'), false);
  assert.equal(core.isValidTimeStr('6:30'), false);
  assert.equal(core.formatTimerMs(0), '00:00');
  assert.equal(core.formatTimerMs(65_000), '01:05');
  assert.equal(core.formatTimerMs(3_661_000), '1:01:01');

  const refDate = new Date('2026-04-20T00:00:00'); // Monday
  core.refreshCurrentDates(new Date('2026-04-20T12:00:00'));
  const target0800 = core.autoTickTargetTs('08:00', refDate);
  const expected0800 = new Date(2026, 3, 20, 8, 0, 0, 0).getTime();
  assert.equal(target0800, expected0800);

  // 2. getAutoTickRank clamps / defaults cleanly
  assert.equal(logic.getAutoTickRank({ type: 'simple', autoTickRank: 4 }), null);
  assert.equal(logic.getAutoTickRank({ type: 'ranked' }), 1);
  assert.equal(logic.getAutoTickRank({ type: 'ranked', autoTickRank: 5 }), 5);
  assert.equal(logic.getAutoTickRank({ type: 'ranked', autoTickRank: 9 }), 1);

  // 3. shouldScheduledAutoTick behavior & safety guards
  const resetStore = (habits, globalRest = {}) => {
    core.store.habits = habits;
    core.store.globalRest = globalRest;
    core.store.careerStartKey = null;
    core.store.careerResetHistory = [];
  };

  const dailyHabit = {
    id: 'at-daily',
    name: 'Uống nước sáng',
    type: 'simple',
    time: '08:00',
    autoTick: true,
    autoTickArmedAt: expected0800 - 60_000,
    startDate: '2026-04-10',
    logs: {}
  };
  resetStore([dailyHabit]);

  // Before target time -> false; at/after target time -> true
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 - 1), false);
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800), true);

  // Armed after target time already passed today -> does not fire unexpectedly today, catches up next scheduled day
  dailyHabit.autoTickArmedAt = expected0800 + 3_600_000;
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 7_200_000), false);
  const nextDay = new Date('2026-04-21T00:00:00');
  const next0800 = core.autoTickTargetTs('08:00', nextDay);
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, nextDay, next0800 + 10_000), true);

  // Manual uncheck guard (autoTickDoneKey === tk) -> does not re-auto-tick same day
  dailyHabit.autoTickArmedAt = expected0800 - 60_000;
  dailyHabit.autoTickDoneKey = '2026-04-20';
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 60_000), false);
  dailyHabit.autoTickDoneKey = '';

  // Already done / frozen / skipped / globalRest -> skipped
  dailyHabit.logs['2026-04-20'] = { rank: null };
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 60_000), false);
  dailyHabit.logs['2026-04-20'] = { frozen: true };
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 60_000), false);
  dailyHabit.logs['2026-04-20'] = { skipped: true };
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 60_000), false);
  delete dailyHabit.logs['2026-04-20'];

  resetStore([dailyHabit], { '2026-04-20': true });
  assert.equal(logic.shouldScheduledAutoTick(dailyHabit, refDate, expected0800 + 60_000), false);

  // Off-schedule weekday -> skipped
  const monOnlyHabit = {
    ...dailyHabit,
    id: 'at-sched',
    days: [1] // Tuesday only in 0=Mon? Wait: DAYS index 0=Mon, 1=Tue
  };
  resetStore([monOnlyHabit]);
  assert.equal(logic.shouldScheduledAutoTick(monOnlyHabit, refDate, expected0800 + 60_000), false); // Monday 2026-04-20 off-schedule
  assert.equal(logic.shouldScheduledAutoTick(monOnlyHabit, nextDay, next0800 + 60_000), true); // Tuesday scheduled

  // Weekly habit skips auto-tick once weekly quota is already met
  const weeklyAuto = {
    id: 'at-wk',
    name: 'Chạy bộ',
    type: 'simple',
    weekly: 2,
    time: '08:00',
    autoTick: true,
    autoTickArmedAt: expected0800 - 86_400_000,
    startDate: '2026-04-13',
    logs: { '2026-04-20': { rank: null } }
  };
  resetStore([weeklyAuto]);
  assert.equal(logic.shouldScheduledAutoTick(weeklyAuto, nextDay, next0800 + 1000), true);
  weeklyAuto.logs['2026-04-21'] = { rank: null };
  const wedDay = new Date('2026-04-22T00:00:00');
  const wed0800 = core.autoTickTargetTs('08:00', wedDay);
  assert.equal(logic.shouldScheduledAutoTick(weeklyAuto, wedDay, wed0800 + 1000), false);

  // 4. Stats flame parity + Auto-tick UI & CSS wiring checks
  const hViews = read('habit/js/views.js');
  const hActions = read('habit/js/actions.js');
  const hStats = read('habit/css/stats.css');
  const hModals = read('habit/css/modals.css');
  const html = read('index.html');
  const mainApp = read('app.js');

  assert.ok(hViews.includes('export function buildFlameBadge') && hViews.includes('buildFlameBadge(h, s, { targetDate: today, wk: statWk, interactive: false })'));
  assert.ok(!hViews.includes('🔥 ${s.cur}'), 'Stats row must use buildFlameBadge SVG instead of raw fire emoji');
  assert.ok(hViews.includes('card-timer-bar') && hViews.includes('data-timerpause') && hViews.includes('time-tag${hasAutoClock ? " is-auto" : ""}') && hViews.includes('srow-auto'));
  assert.ok(hActions.includes('checkAutoTicks') && hActions.includes('openAutoTickModal') && hActions.includes('dataset.timerpause'));
  assert.ok(html.includes('id="autoTickModal"') && html.includes('id="addAutoTickBox"') && html.includes('id="editAutoTickBox"'));
  assert.ok(mainApp.includes('setAutoTickCheckFn(checkAutoTicks)') && mainApp.includes('checkAutoTicks()'));
  assert.ok(hStats.includes('.hb-root .srow-sub .fl') && hStats.includes('.hb-root .card-timer-bar') && hStats.includes('.hb-root .time-tag.is-auto'));
  assert.ok(hModals.includes('.hb-root .auto-tick-box') && hModals.includes('.hb-root .at-section') && hModals.includes('.hb-root .at-live-box'));

  // Focus Lịch & Nhiệm vụ: clear separation between Overdue (Quá hạn) and Today (Hôm nay)
  const fViews = read('focus/focus-views.js');
  const fCss = read('focus/focus.css');
  assert.ok(fViews.includes('task-sec is-over') && fViews.includes("k==='Hôm nay'?'today'") && fViews.includes('plan-cnts') && fViews.includes('grp-cnt'));
  assert.ok(fCss.includes('.task-sec.is-over') && fCss.includes('.grp.today') && fCss.includes('.plan-cnts'));

  // Focus Clock Studio & Mobile Dock redesign checks
  const fPomo = read('focus/focus-pomodoro.js');
  const fAct = read('focus/focus-actions.js');
  assert.ok(fPomo.includes('DIAL_TICKS') && fPomo.includes('pEtaText') && fPomo.includes('pmSoundSummary') && fPomo.includes('pm-studio') && fPomo.includes('pm-mode-sw') && fPomo.includes('dial-knob') && fPomo.includes('pm-mini-bar'));
  assert.ok(fPomo.includes('class="pp-time" data-a="pmo"') && fPomo.includes('class="pp-ib" data-a="pcustom"') && !fPomo.includes("ic('maximize')"));
  assert.ok(fAct.includes('pmpick:') && fAct.includes('pmsub:') && fAct.includes("e.target.id==='pm-sa'"));
  assert.ok(fAct.includes('applyPomoTimeFields') && !fAct.includes('<div class="fb"><span class="sp"></span><button type="button" data-a="close">Hủy</button><button type="submit" class="pri">Lưu</button></div></form>'));
  assert.ok(fCss.includes('.pm-surface') && fCss.includes('.pm-grid') && fCss.includes('.pm-mini-bar') && fCss.includes('.pm-mode-sw') && fCss.includes('.pp-meta') && fCss.includes('.pp-steps') && fCss.includes('.pp-read') && fCss.includes('.pp-dot'));

  // Desktop Windows Taskbar-docked Live Capsule parity & geometry checks
  const dMain = read('desktop/main.js');
  const dPreload = read('desktop/preload.js');
  const fWidget = read('focus/widget.html');
  const dWidget = read('desktop/widget.html');
  assert.equal(fWidget, dWidget, 'focus/widget.html and desktop/widget.html must stay synced');
  assert.ok(dMain.includes("dock: { width: 248, height: 42 }") && dMain.includes('computeTaskbarDockGeometry') && dMain.includes('clampDockedBounds') && dMain.includes('setWidgetDockSide') && !dMain.includes('setProgressBar(') && dMain.includes('modeVersion: 2'));
  assert.ok(dMain.includes('promoteWidgetTopmost') && dMain.includes('scheduleWidgetTopmostReassert') && dMain.includes('syncDockKeepTopWatchdog') && dMain.includes('moveTop()'));
  assert.ok(dPreload.includes('setDockSide'));
  assert.ok(fWidget.includes('dock-view') && fWidget.includes('dockHit') && fWidget.includes('bubSideBtn') && fWidget.includes('bubPinBtn') && fWidget.includes('dock: { width: 248, height: 42 }'));

  // Extract and unit-test computeTaskbarDockGeometry math (Windows 11 bottom 48px Taskbar, left/right, top Taskbar)
  const dockFnMatch = dMain.match(/function computeTaskbarDockGeometry[\s\S]*?\n\}\n/);
  assert.ok(dockFnMatch, 'computeTaskbarDockGeometry must exist in desktop/main.js');
  const dockCtx = {};
  vm.runInNewContext(`${dockFnMatch[0]};this.computeTaskbarDockGeometry = computeTaskbarDockGeometry;`, dockCtx);
  const win11Display = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1032 } };
  const geoLeft = dockCtx.computeTaskbarDockGeometry(win11Display, 248, 42, 'left', null);
  assert.equal(geoLeft.edge, 'bottom');
  assert.equal(geoLeft.dir, 'up');
  assert.equal(geoLeft.align, 'left');
  assert.equal(geoLeft.x, 10);
  assert.equal(geoLeft.y, 1035); // centered vertically inside 48px taskbar (1032 + (48-42)/2)
  const geoRight = dockCtx.computeTaskbarDockGeometry(win11Display, 248, 42, 'right', null);
  assert.equal(geoRight.align, 'right');
  assert.equal(geoRight.dir, 'up');
  assert.equal(geoRight.y, 1035);
  assert.ok(geoRight.x > 1200 && geoRight.x + 248 < 1920);
  const topTbDisplay = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 48, width: 1920, height: 1032 } };
  const geoTop = dockCtx.computeTaskbarDockGeometry(topTbDisplay, 248, 42, 'left', null);
  assert.equal(geoTop.edge, 'top');
  assert.equal(geoTop.dir, 'down');
  assert.equal(geoTop.y, 3);

  // Functional vm verification for redesigned bottom dock & auto-save Pomodoro settings
  const fCore = read('focus/focus-core.js');
  const fStore = new Map();
  let saveCalls = 0;
  let pSaveCalls = 0;
  let dlOpen = false;
  let dlHtml = '';
  const mInp = { name: 'm', value: '25', focus: () => {} };
  const mbInp = { name: 'mb', value: '5' };
  const mrInp = { name: 'mr', value: '5' };
  const formMock = {
    querySelector: sel => sel === 'input[name="m"]' ? mInp : sel === 'input[name="mb"]' ? mbInp : sel === 'input[name="mr"]' ? mrInp : null,
    querySelectorAll: () => []
  };
  const dlMock = {
    get open() { return dlOpen; },
    set innerHTML(v) { dlHtml = String(v); },
    get innerHTML() { return dlHtml; },
    showModal() { dlOpen = true; },
    close() { dlOpen = false; }
  };
  const docListeners = {};
  let ddOpenState = false;
  const openDdMock = { classList: { remove: cls => { if (cls === 'open') ddOpenState = false; } } };
  const dockVmCtx = {
    location: { search: '' },
    innerWidth: 1440,
    window: { FocusDesktop: { isDesktop: true }, innerWidth: 1440 },
    document: {
      querySelector: sel => sel === '#dl' ? dlMock : sel === '#pform' ? (dlOpen ? formMock : null) : sel === '#pform input[name="m"]' ? mInp : null,
      querySelectorAll: sel => (sel === '.dd.open' && ddOpenState) ? [openDdMock] : [],
      addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }
    },
    localStorage: { getItem: k => fStore.get(k) ?? null, setItem: (k, v) => fStore.set(k, String(v)) },
    cloudSave: () => { saveCalls++; },
    remind: () => {},
    gSync: () => {},
    pSave: () => { pSaveCalls++; },
    pSched: () => {},
    pUnsched: () => {},
    pNotify: () => {},
    render: () => {},
    pipOK: () => true,
    pipIsOn: () => false,
    pipRender: () => {},
    pipTick: () => {},
    toast: () => {},
    uiConfirm: async () => true,
    uiDialog: async () => null,
    FocusSound: undefined,
    SOUND_CFG_DEF: {},
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Date,
    Math,
    JSON,
    Set,
    Map,
    Array,
    Number,
    String,
    Boolean,
    FormData: class {},
    URLSearchParams
  };
  vm.runInNewContext(`${fCore}\n${fPomo}\n${fAct}\n;this.__out = { S, P, A, pmBar, openPomoCustom, applyPomoTimeFields };`, dockVmCtx);
  const { S: dS, P: dP, A: dA, pmBar: dPmBar, openPomoCustom: dOpenCfg, applyPomoTimeFields: dApply } = dockVmCtx.__out;
  dP.tot = 1500;
  dP.left = 1500;

  const barHtml = dPmBar();
  assert.ok(barHtml.includes('class="pp-time" data-a="pmo"'), 'Clicking clock readout must maximize Studio');
  assert.ok(barHtml.includes('class="pp-steps"') && barHtml.includes('class="pp-read"'), 'Bottom bar must render grouped steppers and stacked readout');
  assert.ok(barHtml.includes('class="pm-mode-sw compact"') && barHtml.includes('class="on" data-a="pmode" data-id="f">Tập trung</button>') && barHtml.includes('data-a="pmode" data-id="b">Nghỉ ngơi</button>'), 'Bottom bar must render Tập trung | Nghỉ ngơi segmented switcher');
  assert.ok(barHtml.includes('class="pp-ib" data-a="pcustom"'), 'Rightmost tool button must open Pomodoro settings');
  assert.equal(barHtml.includes('data-a="pmo" title="Phóng to'), false, 'Separate maximize icon button must be removed');

  dOpenCfg('t');
  assert.equal(dlOpen, true);
  assert.equal(dlHtml.includes('>Hủy<'), false, 'Settings modal must not render Cancel button');
  assert.equal(dlHtml.includes('>Lưu</button>'), false, 'Settings modal must not render Save button');

  const prevSaveCalls = saveCalls;
  dA.pstep(1);
  assert.equal(mInp.value, 30);
  assert.equal(dS.cfg.f, 30, 'Stepping minutes in settings must immediately save S.cfg.f');
  assert.equal(dP.tot, 1800, 'Idle timer total must immediately update to 30m');
  assert.equal(dP.left, 1800, 'Idle timer remaining must immediately update to 30m');
  assert.equal(dlOpen, true, 'Instant-save adjustment must keep settings dialog open');
  assert.ok(saveCalls > prevSaveCalls, 'Adjustment must persist immediately');
  assert.equal(JSON.parse(fStore.get('focus-v1') || '{}')?.cfg?.f, 30, 'Persisted state in localStorage must contain cfg.f = 30');

  // Verify adjusting while an active session is mid-countdown saves S.cfg.f without clobbering P.left
  dP.left = 900;
  dA.pstep(1);
  assert.equal(dS.cfg.f, 35, 'Active session setting change must still persist S.cfg.f');
  assert.equal(dP.left, 900, 'Active session remaining time must stay intact');

  mrInp.value = '8';
  dApply({ clamp: true });
  assert.equal(dS.cfg.minrec, 8, 'minrec field adjustment must immediately save');

  dlOpen = false;
  dP.tot = dS.cfg.f * 60;
  dP.left = dP.tot;
  await dA.pmode('b');
  assert.equal(dP.mode, 'b', 'Clicking Nghỉ button must switch timer to break mode');
  assert.equal(dP.tot, 300, 'Break mode must use configured break duration');
  const brkBarHtml = dPmBar();
  assert.ok(brkBarHtml.includes('class="on" data-a="pmode" data-id="b">Nghỉ ngơi</button>') && brkBarHtml.includes('class="" data-a="pmode" data-id="f">Tập trung</button>'), 'Break bottom bar must highlight Nghỉ ngơi tab in segmented switcher');

  await dA.pmode('f');
  assert.equal(dP.mode, 'f', 'Switching back from break must return to focus mode cleanly');
  assert.equal(dP.tot, dS.cfg.f * 60);

  // Verify outside click and Escape dismiss open dropdowns (.dd.open) while inside click preserves them
  const makeTarget = insideDd => ({
    id: '',
    classList: { contains: () => false },
    closest: sel => sel === '.dd' ? (insideDd ? openDdMock : null) : null
  });
  ddOpenState = true;
  (docListeners.click || []).forEach(fn => fn({ target: makeTarget(true) }));
  assert.equal(ddOpenState, true, 'Clicking inside .dd must not dismiss open dropdown');

  (docListeners.click || []).forEach(fn => fn({ target: makeTarget(false) }));
  assert.equal(ddOpenState, false, 'Clicking anywhere outside .dd must dismiss task selector dropdown');

  ddOpenState = true;
  let escPrevented = false;
  (docListeners.keydown || []).forEach(fn => fn({ key: 'Escape', target: makeTarget(false), preventDefault: () => { escPrevented = true; } }));
  assert.equal(ddOpenState, false, 'Pressing Escape must dismiss open dropdown');
  assert.equal(escPrevented, true);

  const cssNow = read('focus/focus.css');
  assert.ok(cssNow.includes('.pp-dd { flex: 1 1 200px; min-width: 120px; max-width: none; }'), 'Task dropdown in bottom bar must expand cleanly across available width');

  // Regression guard: ambient fallback buffer must never produce NaN/Infinity samples (fixes Math.pi -> Math.PI poison)
  const sndCode = read('focus/focus-sound.js');
  assert.equal(/Math\.pi\b/.test(sndCode), false, 'focus-sound.js must use Math.PI, never lowercase Math.pi');
  const createdBufs = [];
  const makeParam = v => ({ value: v, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} });
  const makeNode = () => ({ connect() {}, disconnect() {}, gain: makeParam(1), frequency: makeParam(440), Q: makeParam(0.707), threshold: makeParam(-3), knee: makeParam(10), ratio: makeParam(3.5), attack: makeParam(0.004), release: makeParam(0.14), start() {}, stop() {}, buffer: null, loop: false, type: '' });
  const audioMockCtx = {
    sampleRate: 44100, currentTime: 0, state: 'running', destination: makeNode(),
    createDynamicsCompressor: makeNode, createGain: makeNode, createBiquadFilter: makeNode, createBufferSource: makeNode,
    createBuffer: (ch, len, sr) => { const d = new Float32Array(len); const b = { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: () => d }; createdBufs.push(b); return b; },
    resume: () => Promise.resolve()
  };
  const ambCtx = {
    window: { AudioContext: function() { return audioMockCtx; }, addEventListener() {}, removeEventListener() {} },
    document: { addEventListener() {}, currentScript: null },
    location: { pathname: '/' },
    S: { cfg: { ambient: 'rain', ambientVol: 45, muted: false } },
    P: { run: false, mode: 'f' },
    fetch: () => new Promise(() => {}),
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Math, Date, JSON, Set, Array, Number, String, Boolean, Object, Promise, URL
  };
  vm.runInNewContext(sndCode, ambCtx);
  ambCtx.window.FocusSound.syncAmbient();
  assert.equal(ambCtx.window.FocusSound.isAmbientActive(), false, 'Focus ambient must stay off while timer is stopped');
  ambCtx.P.run = true;
  ambCtx.P.mode = 'f';
  for (const m of ['rain', 'wind', 'brown', 'pink', 'green', 'white', 'alpha', 'beta', 'gamma', 'off', 'brown']) {
    ambCtx.S.cfg.ambient = m;
    ambCtx.window.FocusSound.syncAmbient();
  }
  assert.equal(ambCtx.window.FocusSound.isAmbientActive(), true);
  ambCtx.S.cfg.ambientBreak = 'off';
  ambCtx.P.mode = 'b';
  ambCtx.window.FocusSound.syncAmbient();
  assert.equal(ambCtx.window.FocusSound.isAmbientActive(), false, 'Focus ambient must turn off during break mode');
  ambCtx.P.mode = 'f';
  ambCtx.P.run = false;
  ambCtx.window.FocusSound.syncAmbient();
  assert.equal(ambCtx.window.FocusSound.isAmbientActive(), false, 'Focus ambient must turn off when paused');
  assert.ok(createdBufs.length >= 2, 'Expected click noise + cached warm brown fallback buffers');
  for (const b of createdBufs) {
    const arr = b.getChannelData(0);
    for (let i = 0; i < arr.length; i++) {
      assert.ok(Number.isFinite(arr[i]) && arr[i] >= -1 && arr[i] <= 1, `Invalid sample ${arr[i]} at index ${i}`);
    }
  }
});

test('fixed-day habits with streakMode "week" calculate weekly flame chains, freeze preservation, and UI wiring', async () => {
  const html = read('index.html');
  const hLogic = read('habit/js/logic.js');
  const hViews = read('habit/js/views.js');
  const hActions = read('habit/js/actions.js');
  const hModals = read('habit/css/modals.css');

  // UI & wiring checks
  assert.ok(html.includes('id="editFlameWrap"') && html.includes('id="editFlameMode"') && html.includes('data-fm="week"'));
  assert.ok(html.includes('id="addFlameWrap"') && html.includes('id="addFlameMode"') && html.includes('data-fm="day"'));
  assert.ok(html.includes('class="modal hb-modal"') && html.includes('class="hb-m-body"') && html.includes('class="hb-m-foot"'));
  assert.ok(hModals.includes('.hb-root .modal.hb-modal') && hModals.includes('.hb-root .hb-modal .opts.hb-seg') && hModals.includes('.hb-root .hb-modal .att-sw'));
  assert.ok(hLogic.includes('export const usesWeeklyFlame') && hLogic.includes('export function calcFixedWeeklyFlame'));
  assert.ok(hViews.includes('usesWeeklyFlame(h)') && hViews.includes('fixedWeekFlameStats(h, targetDate)'));
  assert.ok(hActions.includes('renderFlameMode(') && hActions.includes('b.dataset.fm'));

  // Functional behavior test with isolated Date shim via vm
  const makeDate = (d) => new Date(d);
  const mockStore = { habits: [], globalRest: {}, careerStartKey: '' };
  const keyFn = d => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };
  const addFn = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOfFn = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; };
  const todayFixed = makeDate('2026-12-20T00:00:00'); // Sunday
  const tkFixed = keyFn(todayFixed);
  const ykFixed = keyFn(addFn(todayFixed, -1));

  const stripped = hLogic
    .replace(/import\s*\{[\s\S]*?\}\s*from\s*"\.\/core\.js";/, `
      const DAYS = ["T2","T3","T4","T5","T6","T7","CN"];
      const MAX_FREEZES_PER_WEEK = 1;
      const FLAME_BONUS = [0,0,0.05,0.1,0.15,0.2,0.25,0.3];
      const RANKS = ["Đồng","Bạc","Vàng","Kim Cương","Cao Thủ","Thách Đấu"];
      const RANK_XP = [10,15,20,30,45,60];
      const DIFF_NAMES = ["Thường","Khó","Rất khó"];
      const DIFF_XP = [5,15,30];
      const IMP_NAMES = ["Bình thường","Quan trọng","Cốt lõi"];
      const IMP_XP = [5,15,30];
      const STAMP_MIN_RANK = 3;
      const key = __deps.key;
      const add = __deps.add;
      const isDateKey = s => /^\\d{4}-\\d{2}-\\d{2}$/.test(String(s || ""));
      const isValidTimeStr = s => /^\\d{2}:\\d{2}$/.test(String(s || ""));
      const autoTickTargetTs = () => 0;
      const today = __deps.today;
      const tk = __deps.tk;
      const yk = __deps.yk;
      const mondayOf = __deps.mondayOf;
      const formatShortDate = s => s;
      const flameTier = n => n >= 30 ? 4 : n >= 14 ? 3 : n >= 7 ? 2 : n >= 1 ? 1 : 0;
      const weeklyFlameTier = n => n >= 52 ? 7 : n >= 24 ? 6 : n >= 12 ? 5 : n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0;
      const getLevelAt = i => ({ lv: i + 1, title: "T", sub: "", tier: 0, minXp: 0, nextXp: 100, nextLabel: "" });
      const maxLvIndexForXp = xp => Math.floor(xp / 100);
      const store = __deps.store;
    `)
    .replace(/\bexport\s+(?=(const|function)\b)/g, '');

  const logicCtx = {
    __deps: { key: keyFn, add: addFn, today: todayFixed, tk: tkFixed, yk: ykFixed, mondayOf: mondayOfFn, store: mockStore },
    Date, Math, Array, Object, Number, String, Boolean, Map, Set
  };
  vm.runInNewContext(`${stripped}\n;this.__out = { isWeekly, usesWeeklyFlame, calc, calcCareer, streakByDay, fixedWeekFlameStats };`, logicCtx);
  const L = logicCtx.__out;

  // Sunday-only habit completed 3 Sundays in a row (06/12, 13/12, 20/12)
  const sundayHabit = {
    id: 'h_sun',
    name: 'Lên kế hoạch tuần',
    startDate: '2026-12-01',
    days: [6], // CN
    weekly: 0,
    streakMode: 'week',
    type: 'simple',
    difficulty: 1,
    logs: {
      '2026-12-06': { done: true },
      '2026-12-13': { done: true },
      '2026-12-20': { done: true }
    }
  };
  mockStore.habits = [sundayHabit];
  assert.equal(L.isWeekly(sundayHabit), false, 'Fixed-day habit with streakMode=week must keep fixed-day scheduling');
  assert.equal(L.usesWeeklyFlame(sundayHabit), true);
  const s1 = L.calc(sundayHabit);
  assert.equal(s1.cur, 3);
  assert.equal(s1.best, 3);
  assert.equal(s1.unit, 'week');
  assert.equal(s1.weekly, true);
  assert.equal(s1.fixedWeekly, true);
  const sMap = L.streakByDay(sundayHabit);
  assert.equal(sMap['2026-12-06'], 1);
  assert.equal(sMap['2026-12-13'], 2);
  assert.equal(sMap['2026-12-20'], 3);
  const cWeek = L.calcCareer();
  assert.ok(cWeek.xp > 0);

  // Freeze on middle Sunday preserves chain at 2 weeks
  sundayHabit.logs = {
    '2026-12-06': { done: true },
    '2026-12-13': { frozen: true },
    '2026-12-20': { done: true }
  };
  const sFrozen = L.calc(sundayHabit);
  assert.equal(sFrozen.cur, 2);
  assert.equal(sFrozen.best, 2);

  // Missing middle Sunday resets chain to 1 week (current Sunday only)
  sundayHabit.logs = {
    '2026-12-06': { done: true },
    '2026-12-20': { done: true }
  };
  const sReset = L.calc(sundayHabit);
  assert.equal(sReset.cur, 1);
  assert.equal(sReset.best, 1);

  // Multi-day fixed habit (T2/T4/T6) with streakMode="week"
  const mwfHabit = {
    id: 'h_mwf',
    name: 'Tập thể dục',
    startDate: '2026-12-07',
    days: [0, 2, 4], // T2, T4, T6
    weekly: 0,
    streakMode: 'week',
    type: 'simple',
    difficulty: 1,
    logs: {
      '2026-12-07': { done: true },
      '2026-12-09': { done: true },
      '2026-12-11': { done: true },
      '2026-12-14': { done: true },
      '2026-12-16': { done: true },
      '2026-12-18': { frozen: true } // 2/2 after freeze reduces target by 1 -> met!
    }
  };
  mockStore.habits = [mwfHabit];
  const sMwf = L.calc(mwfHabit);
  assert.equal(sMwf.cur, 2);
  assert.equal(sMwf.best, 2);
  assert.equal(L.fixedWeekFlameStats(mwfHabit, makeDate('2026-12-16T00:00:00')).met, true);
});

test('difficulty + importance scoring maps all 9 combinations to exact XP, rank tiers, and emblem stamps', () => {
  const html = read('index.html');
  const hLogic = read('habit/js/logic.js');
  const hViews = read('habit/js/views.js');
  const hStats = read('habit/css/stats.css');
  assert.ok(html.includes('id="editImp"') && html.includes('id="addImp"') && html.includes('id="editScorePreview"') && html.includes('id="addScorePreview"'));
  assert.ok(hViews.includes('export function buildRankStamp') && hViews.includes('stamp-ico') && hViews.includes('${sh(sc.rank)}'));
  assert.ok(hStats.includes('.hb-root .diff-stamp.rs-3') && hStats.includes('.hb-root .diff-stamp.rs-4') && hStats.includes('.hb-root .diff-stamp.rs-5') && hStats.includes('.hb-root .diff-stamp.rs-6'));

  const stripped = hLogic
    .replace(/import\s*\{[\s\S]*?\}\s*from\s*"\.\/core\.js";/, `
      const DAYS = ["T2","T3","T4","T5","T6","T7","CN"];
      const MAX_FREEZES_PER_WEEK = 1;
      const FLAME_BONUS = [0,0,0.1,0.2,0.3,0.4,0.5,0.6];
      const RANKS = ["Đồng","Bạc","Vàng","Kim Cương","Cao Thủ","Thách Đấu"];
      const RANK_XP = [10,15,20,30,45,60];
      const DIFF_NAMES = ["Thường","Khó","Rất khó"];
      const DIFF_XP = [5,15,30];
      const IMP_NAMES = ["Bình thường","Quan trọng","Cốt lõi"];
      const IMP_XP = [5,15,30];
      const STAMP_MIN_RANK = 3;
      const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
      const isDateKey = s => /^\\d{4}-\\d{2}-\\d{2}$/.test(String(s || ""));
      const isValidTimeStr = s => /^\\d{2}:\\d{2}$/.test(String(s || ""));
      const autoTickTargetTs = () => 0;
      const today = new Date('2026-12-20T00:00:00');
      const tk = '2026-12-20';
      const yk = '2026-12-19';
      const mondayOf = d => d;
      const formatShortDate = s => s;
      const flameTier = () => 1;
      const weeklyFlameTier = () => 1;
      const getLevelAt = i => ({ lv: i + 1 });
      const maxLvIndexForXp = xp => Math.floor(xp / 100);
      const store = __store;
    `)
    .replace(/\bexport\s+(?=(const|function)\b)/g, '');

  const storeObj = { habits: [], globalRest: {}, careerStartKey: '' };
  const ctx = { __store: storeObj, Date, Math, Array, Object, Number, String, Boolean, Map, Set };
  vm.runInNewContext(`${stripped}\n;this.__out = { getSimpleHabitScore, rankFromXp, calcCareer };`, ctx);
  const { getSimpleHabitScore, calcCareer } = ctx.__out;

  const matrix = [
    [1, 1, 10, 1, 'Đồng', false],
    [1, 2, 20, 3, 'Vàng', true],
    [2, 1, 20, 3, 'Vàng', true],
    [2, 2, 30, 4, 'Kim Cương', true],
    [1, 3, 35, 4, 'Kim Cương', true],
    [3, 1, 35, 4, 'Kim Cương', true],
    [2, 3, 45, 5, 'Cao Thủ', true],
    [3, 2, 45, 5, 'Cao Thủ', true],
    [3, 3, 60, 6, 'Thách Đấu', true]
  ];
  for (const [d, imp, xp, rank, name, stamp] of matrix) {
    const res = getSimpleHabitScore({ difficulty: d, importance: imp });
    assert.equal(res.xp, xp, `d=${d}, imp=${imp}`);
    assert.equal(res.rank, rank, `rank d=${d}, imp=${imp}`);
    assert.equal(res.rankName, name);
    assert.equal(res.stamp, stamp);
  }

  // Legacy habits without importance preserve exact old XP (20 / 30 / 45)
  assert.equal(getSimpleHabitScore({ difficulty: 1 }).xp, 20);
  assert.equal(getSimpleHabitScore({ difficulty: 2 }).xp, 30);
  assert.equal(getSimpleHabitScore({ difficulty: 3 }).xp, 45);

  // calcCareer applies combined XP (60 + 15 perfect day bonus = 75 at ×1.0 merit=80)
  storeObj.habits = [{
    id: 'h_top',
    name: 'Lên kế hoạch quý',
    startDate: '2026-12-20',
    days: [],
    weekly: 0,
    type: 'simple',
    difficulty: 3,
    importance: 3,
    logs: { '2026-12-20': { done: true } }
  }];
  assert.equal(calcCareer().xp, 75);
});

test('simple habits support optional minimum condition note wired through modals and card footer', () => {
  const html = read('index.html');
  const actions = read('habit/js/actions.js');
  const views = read('habit/js/views.js');
  const cardsCss = read('habit/css/cards.css');

  assert.ok(html.includes('id="editNote"') && html.includes('id="addNote"'));
  assert.ok(actions.includes('note: ($("addNote")?.value || "").trim()'));
  assert.ok(actions.includes('h.note = ($("editNote")?.value || "").trim()'));
  assert.ok(actions.includes('$("editNote").value = typeof h.note === "string" ? h.note : ""'));
  assert.ok(views.includes('today-criterion is-min') && views.includes('Tối thiểu'));
  assert.ok(cardsCss.includes('.today-criterion.is-min'));
});

test('smart quick-add parser extracts Vietnamese dates, times, priority, list, repeat and guards titles', () => {
  const coreSrc = read('focus/focus-core.js');
  const start = coreSrc.indexOf('const foldVi=');
  assert.ok(start > 0, 'Quick-Add parser helpers must exist in focus-core.js');
  const helpersSrc = coreSrc.slice(start);
  const pad = n => String(n).padStart(2, '0');
  const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toD = s => new Date(`${s}T00:00:00`);
  const dstr = () => '2026-12-23';
  const api = new Function('pad', 'ds', 'toD', 'dstr', `${helpersSrc}\nreturn { foldVi, foldCompact, validYmd, detectQuickToken, parseQuickTask };`)(pad, ds, toD, dstr);

  const lists = [
    { id: 'l_hoa', n: 'Hóa', c: '#ef4444' },
    { id: 'l_jp', n: 'Tiếng Nhật', c: '#ec4899' },
    { id: 'l_bk', n: 'Books', c: '#10b981' },
  ];

  // Full combination with accented multi-word list, date, time, priority, repeat
  const r1 = api.parseQuickTask('Ôn chương 4 #Tiếng Nhật mai 19h30 !3 ~w', { lists, today: '2026-12-23' });
  assert.equal(r1.t, 'Ôn chương 4');
  assert.equal(r1.l, 'l_jp');
  assert.equal(r1.due, '2026-12-24');
  assert.equal(r1.dueSet, true);
  assert.equal(r1.tm, '19:30');
  assert.equal(r1.p, 3);
  assert.equal(r1.rep, 'w');

  // Accent-insensitive compact list & Vietnamese natural keywords
  const r2 = api.parseQuickTask('Anki #tiengnhat mốt lúc 8h !vừa mỗi ngày', { lists, today: '2026-12-23' });
  assert.equal(r2.t, 'Anki');
  assert.equal(r2.l, 'l_jp');
  assert.equal(r2.due, '2026-12-25');
  assert.equal(r2.tm, '08:00');
  assert.equal(r2.p, 2);
  assert.equal(r2.rep, 'd');

  // Specific date DD/MM rollover to next year if past
  const r3 = api.parseQuickTask('Nộp báo cáo #hoa 15/01 @14:00 !cao', { lists, today: '2026-12-23' });
  assert.equal(r3.t, 'Nộp báo cáo');
  assert.equal(r3.l, 'l_hoa');
  assert.equal(r3.due, '2027-01-15');
  assert.equal(r3.tm, '14:00');
  assert.equal(r3.p, 3);

  // Explicit "ko hạn" clears due
  const r4 = api.parseQuickTask('Đọc sách ko hạn #bo', { lists, today: '2026-12-23' });
  assert.equal(r4.t, 'Đọc sách');
  assert.equal(r4.due, '');
  assert.equal(r4.dueSet, true);
  assert.equal(r4.l, 'l_bk');

  // Weekday parsing (2026-12-23 is Wednesday → T2 is 2026-12-28, CN is 2026-12-27)
  assert.equal(api.parseQuickTask('Học từ t2', { lists, today: '2026-12-23' }).due, '2026-12-28');
  assert.equal(api.parseQuickTask('Lên kế hoạch cn', { lists, today: '2026-12-23' }).due, '2026-12-27');

  // Title safety guards: numbers/codes/unknown hashtags stay untouched
  const r5 = api.parseQuickTask('A Mind for Number: 5tr B4 Lý thuyết Bài 3 Issue #42', { lists, today: '2026-12-23' });
  assert.equal(r5.t, 'A Mind for Number: 5tr B4 Lý thuyết Bài 3 Issue #42');
  assert.equal(r5.l, null);
  assert.equal(r5.tm, null);
  assert.equal(r5.dueSet, false);
  assert.equal(r5.p, null);

  // Autocomplete token detection at cursor
  assert.deepEqual(api.detectQuickToken('Đọc #bo', 7), { trigger: '#', query: 'bo', start: 4, end: 7 });
  assert.deepEqual(api.detectQuickToken('Việc !', 6), { trigger: '!', query: '', start: 5, end: 6 });
  assert.deepEqual(api.detectQuickToken('Họp @14', 7), { trigger: '@', query: '14', start: 4, end: 7 });
  assert.deepEqual(api.detectQuickToken('Tập ~', 5), { trigger: '~', query: '', start: 4, end: 5 });
  assert.equal(api.detectQuickToken('Email a@b.com', 13), null);

  // Composer, Undo toast, shortcut & style wiring checks
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const ui = read('focus/focus-ui.js');
  const css = read('focus/focus.css');
  assert.ok(views.includes('quickAddHtml(') && views.includes('id="qa-box"') && views.includes('id="qa-ac"') && views.includes('id="qa-preview"'));
  assert.ok(actions.includes('qaOpen()') && actions.includes('qaApplyAc(') && actions.includes("actionLabel:'Hoàn tác'") && actions.includes('qahelp:'));
  assert.ok(ui.includes('t-act') && ui.includes('t-x') && ui.includes('t-bar') && ui.includes('opts.onAction'));
  assert.ok(css.includes('.qa-box.open') && css.includes('.qa-ac-i') && css.includes('.toast .t-act') && css.includes('.toast .t-bar') && css.includes('.row.just-added'));
});

test('redesigned task detail modal wires quick reschedule, segmented priority, subtask progress, and clean note area', () => {
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');

  assert.ok(views.includes('db-qdates') && views.includes('data-a="dbdue"') && views.includes('db-late-tag'));
  assert.ok(views.includes('pr db-pri') && views.includes('db-pdot'));
  assert.ok(views.includes('db-sk-cnt') && views.includes('db-sk-prog') && views.includes('db-sa-wrap'));
  assert.ok(actions.includes('dbdue:'));
  assert.ok(css.includes('.dbub .pr.db-pri') && css.includes('.db-qd.on') && css.includes('.db-sa-wrap:focus-within'));
});

test('left-click detail and right-click context menu merge into one unified anchored task panel without three-dot clutter', () => {
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const pickers = read('focus/focus-pickers.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');

  assert.ok(core.includes('selPos=null') && core.includes('selFocus=false'));
  assert.ok(!views.includes('pk-more') && !views.includes('data-a="rowmenu"'));
  assert.ok(views.includes('function positionDbub(') && views.includes('data-a="dup"') && views.includes('is-ctx'));
  assert.ok(views.includes('if(sel&&selFocus){selFocus=false;const ti=$(\'.dbub .dt\')'));
  assert.ok(!pickers.includes('cmOpen(r.dataset.id') && !pickers.includes("addEventListener('contextmenu'"));
  assert.ok(actions.includes('dup:id=>{'));
  assert.ok(actions.includes('open:(id,b,e)=>{') && actions.includes('edit:(id,b,e)=>{') && actions.includes('selFocus=true') && actions.includes('selPos=pt') && actions.includes('A.edit(k.tid,b,e)'));
  assert.ok(actions.includes("classList?.contains('dt')&&inDbub") && actions.includes("e.key==='?'") && actions.includes('Trong thẻ nhiệm vụ') && actions.includes("A.dup(sel)") && actions.includes("A.pri(e.key)") && actions.includes("&&!sel&&!popOpenNow&&!dragNow&&(view==='plan'||view==='today')"));
  assert.ok(css.includes('.dbub.is-ctx') && css.includes('.dbub-backdrop.is-ctx') && css.includes('.db-f button.db-icb') && css.includes('.qa-help-sec'));
});

test('habit streak rescue system warns on at-risk daily/weekly streaks with dopamine cues and dark-ink toasts', () => {
  const logic = read('habit/js/logic.js');
  const views = read('habit/js/views.js');
  const actions = read('habit/js/actions.js');
  const cardsCss = read('habit/css/cards.css');
  const modalsCss = read('habit/css/modals.css');
  const focusCss = read('focus/focus.css');

  // Logic exports & core behavior hooks
  assert.ok(logic.includes('export function formatCountdownVi('));
  assert.ok(logic.includes('export function getStreakRescueState('));
  assert.ok(logic.includes('minCue') && logic.includes('milestoneHint') && logic.includes('canFreeze'));

  // Banner markup & controls
  assert.ok(views.includes('streak-rescue urg-') && views.includes('data-rescue-clock'));
  assert.ok(views.includes('data-rescue-toggle="1"') && views.includes('data-rescue-done="1"') && views.includes('data-rescue-rank="1"') && views.includes('data-rescue-frz="1"'));

  // Ensure rescueToggle runs before the data-h lookup guard in bindHabitListActions
  const toggleIdx = actions.indexOf('if (t.dataset.rescueToggle)');
  const guardIdx = actions.indexOf('const idx = habits.findIndex(x => x.id === t.dataset.h);');
  assert.ok(toggleIdx > -1 && guardIdx > -1 && toggleIdx < guardIdx, 'rescueToggle handler must execute before habit ID lookup');

  // Evening/last-call reminders & dopamine celebration copy
  assert.ok(actions.includes('hr:rescue:2030') && actions.includes('hr:rescue:2230'));
  assert.ok(actions.includes('Cứu thành công chuỗi') && actions.includes('Kỷ lục mới'));
  assert.ok(cardsCss.includes('.hb-root .streak-rescue') && cardsCss.includes('.rescue-clock'));

  // Upgraded high-contrast dark-ink toast styling in both Habit & Focus
  assert.ok(modalsCss.includes('#141926') && modalsCss.includes('.hb-root .toast-action'));
  assert.ok(focusCss.includes('#141926') && focusCss.includes('toastbar'));

  // Cross-platform OS notifications: Web/PWA, Desktop Electron, Android AlarmManager
  const sw = read('sw.js');
  const mainDesktop = read('desktop/main.js');
  const preloadDesktop = read('desktop/preload.js');
  const androidReceiver = read('android/app/src/main/java/com/focus/app/HabitReminderReceiver.kt');
  const androidMain = read('android/app/src/main/java/com/focus/app/MainActivity.kt');
  const androidManifest = read('android/app/src/main/AndroidManifest.xml');
  const focusFloat = read('focus/focus-float.js');

  assert.ok(sw.includes('type: "openView"'));
  assert.ok(focusFloat.includes("d.type==='openView'") && focusFloat.includes("cmd==='openHabit'"));
  assert.ok(mainDesktop.includes("focus:show-notification") && preloadDesktop.includes('showNotification'));
  assert.ok(androidManifest.includes('HabitReminderReceiver') && androidReceiver.includes('scheduleAll') && androidReceiver.includes('showNow'));
  assert.ok(androidMain.includes('scheduleHabitReminders') && androidMain.includes('showHabitNotification') && androidMain.includes('cmd == "openHabit"'));
  assert.ok(views.includes('data-rescue-notif="1"') && views.includes('data-rescue-notif-test="1"'));
  assert.ok(actions.includes('showHabitNotificationNow') && actions.includes('enableHabitNotifications') && actions.includes('sendTestHabitNotification'));
});

test('Week Calendar capacity math, free-slot finder, waking-hour shading, and 12-Week bridge work together', () => {
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const quarter = read('focus/focus-quarter.js');
  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    EXT: [
      { t: 'Họp sáng', s: new Date('2026-12-08T08:00:00').getTime(), e: new Date('2026-12-08T09:30:00').getTime(), ad: false },
      { t: 'Quá khuya', s: new Date('2026-12-08T23:30:00').getTime(), e: new Date('2026-12-09T00:00:00').getTime(), ad: false }
    ],
    ST: {},
    A: {},
    dstr: () => '2026-12-08',
    playState: () => ({ on: false, run: false, title: '', label: 'Tập trung' }),
    pmFull: () => '',
    q12Render: () => '',
    extDay: () => '',
    title: () => 'Lịch',
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    setTimeout,
    clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-08T10:00:00'])); } static now() { return new Date('2026-12-08T10:00:00').getTime(); } },
    Math, JSON, Set, Map, Array, URLSearchParams, Number, String, Object, RegExp, isFinite,
    ensureQ12Task: null
  };
  vm.runInNewContext(`
    ${core}
    ${views}
    ${quarter}
    render = () => {};
    S.cfg.wkStartHr = 6;
    S.cfg.wkEndHr = 23;
    S.cfg.wkFreeMin = 60;
    S.cfg.wkShowFree = true;
    S.q12 = normQ12({
      cur: 'c1',
      cycles: [{
        id: 'c1', name: 'Quý 4 / 2026', start: '2026-12-07', end: '2026-12-27', status: 'active',
        goals: [{ id: 'g1', title: 'Đọc sách', c: '#4466f2', status: 'doing' }],
        actions: [
          { id: 'a1', t: 'Đọc chương 1', l: 'inbox', gid: 'g1', wk: 1, done: false, est: 90, tid: '' },
          { id: 'a2', t: 'Tóm tắt ý chính', l: 'inbox', gid: 'g1', wk: 1, done: false, tid: '' }
        ]
      }]
    });
    ensureQ12Task = (aid, opts = {}) => {
      const cyc = q12Cur();
      const a = cyc.actions.find(x => x.id === aid);
      if (!a) return null;
      const t = { id: 'tk_' + aid, t: a.t, done: false, l: 'inbox', p: 2, imp: true, u: false, tags: [], due: opts.due ?? '', est: a.est || 0, q12Aid: aid };
      S.tasks.push(t);
      a.tid = t.id;
      return t;
    };
    S.blocks = [
      { id: 'b1', tid: 't1', day: '2026-12-08', s: 540, d: 90 }, // 09:00-10:30 overlaps ext 08:00-09:30
      { id: 'b2', tid: 't1', day: '2026-12-08', s: 660, d: 30 }  // 11:00-11:30 leaves 30m gap (< 60m minFree)
    ];
    S.tasks = [{ id: 't1', t: 'Học sâu', done: false, l: 'inbox', p: 2, due: '2026-12-08', est: 90 }];
    const cfg = wkCfg();
    const st = wkDayStats('2026-12-08', { cfg });
    const wb = wkBounds('2026-12-08');
    const wsum = wkSummary(wb.days, { cfg });
    const wq = wkQ12ForRange(wb.mon, wb.sun);
    day = '2026-12-08';
    cmode = 'w';
    const html = V.weekCal();
    const qHtml = q12ActionsPanelHtml(q12Cur(), q12CycleSummary(q12Cur()));
    A.q12pushwk(1);
    this.__res = {
      st, wsum, wq, html, qHtml,
      afterView: view,
      afterCmode: cmode,
      afterRailOpen: wkRailOpen,
      afterRailTab: wkRailTab,
      pushedDue: S.tasks.find(t => t.q12Aid === 'a1')?.due
    };
  `, ctx);

  const { st, wsum, wq, html, qHtml, afterView, afterCmode, afterRailOpen, afterRailTab, pushedDue } = ctx.__res;
  assert.equal(st.availMin, 1020, '06:00-23:00 waking window should be 1020 min');
  assert.equal(st.fixedMin, 90, 'Fixed EXT event after 23:00 must be clipped out of waking window');
  assert.equal(st.plannedMin, 120, 'Planned blocks total 120 min');
  assert.equal(st.busyMin, 180, 'Overlapping 08:00-09:30 + 09:00-10:30 + 11:00-11:30 must merge to 180 busy min');
  assert.equal(st.freeMin, 840, 'Remaining free minutes must be 1020 - 180 = 840');
  assert.equal(JSON.stringify(st.freeSlots.map(x => [x.s, x.e])), JSON.stringify([[360, 480], [690, 1380]]), '30m gap between 10:30-11:00 must be excluded when minFree=60');
  assert.equal(wsum.bufferMin, Math.round(7 * 1020 * 0.2), 'Weekly buffer must be 20% of waking capacity');
  assert.equal(wq.wk, 1);
  assert.equal(wq.unschedCount, 2);
  assert.equal(wq.unschedEstMin, 150, '90m explicit + 60m default should sum to 150m');
  assert.ok(html.includes('wkc-cap') && html.includes('wkc-off') && html.includes('wkc-free') && html.includes('wkc-rail'), 'V.weekCal must render capacity bar, off-hours shading, free slots, and backlog rail');
  assert.ok(qHtml.includes('q12-wkcap') && qHtml.includes('q12pushwk'), '12-Week panel must render capacity strip and Lên lịch tuần button');
  assert.equal(afterView, 'plan');
  assert.equal(afterCmode, 'w');
  assert.equal(afterRailOpen, true);
  assert.equal(afterRailTab, 'q12');
  assert.equal(pushedDue, '', 'q12pushwk must leave due empty so items do not clutter Today view');
});

test('Scientific audit upgrades: duration parsing, day capacity, task detail est, stats PvA, Pomodoro progress, and q12send est', () => {
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const quarter = read('focus/focus-quarter.js');
  const pomo = read('focus/focus-pomodoro.js');
  const actions = read('focus/focus-actions.js');
  const store = new Map();
  const ctx = {
    location: { search: '' },
    window: {},
    innerWidth: 1280,
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    EXT: [{ t: 'Lớp học', s: new Date('2026-12-08T08:00:00').getTime(), e: new Date('2026-12-08T09:30:00').getTime(), ad: false }],
    A: {},
    dstr: () => '2026-12-08',
    playState: () => ({ on: false, run: false, title: '', label: 'Tập trung' }),
    pmFull: () => '',
    pmSoundSummary: () => ({ muted: false, on: false, txt: 'Tắt' }),
    ptDd: () => '',
    q12Render: () => '',
    extDay: () => '',
    title: () => 'Lịch',
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    save: () => {},
    isDirty: () => false,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-08T10:00:00'])); } static now() { return new Date('2026-12-08T10:00:00').getTime(); } },
    Math, JSON, Set, Map, Array, URLSearchParams, Number, String, Object, RegExp, isFinite, parseFloat, parseInt,
    P: { tid: 't1', run: false, mode: 'f', tot: 1500, left: 1500 }
  };
  vm.runInNewContext(`
    ${core}
    ${views}
    ${quarter}
    ${pomo}
    render = () => {};
    S.cfg.wkStartHr = 6;
    S.cfg.wkEndHr = 23;
    S.cfg.wkFreeMin = 60;
    S.cfg.wkShowFree = true;
    const p1 = parseQuickTask('Ôn giải tích 90p mai 19h30 !3', { today: '2026-12-08', lists: [] });
    const p2 = parseQuickTask('Viết báo cáo ~1g30 20/12', { today: '2026-12-08', lists: [] });
    const p3 = parseQuickTask('Học từ vựng 1.5h', { today: '2026-12-08', lists: [] });
    const p4 = parseQuickTask('Đọc sách 2 tiếng 15p', { today: '2026-12-08', lists: [] });
    const pGuard = parseQuickTask('A Mind for Number: 5tr B4 Lý thuyết Bài 3 Issue #42 8h', { today: '2026-12-08', lists: [] });

    S.tasks = [
      { id: 't1', t: 'Học sâu', done: false, l: 'inbox', p: 2, due: '2026-12-08', est: 90 },
      { id: 't2', t: 'Bài tập', done: false, l: 'inbox', p: 1, due: '2026-12-08', est: 60 }
    ];
    S.blocks = [{ id: 'b1', tid: 't1', day: '2026-12-08', s: 600, d: 90 }];
    S.log = [{ id: 'l1', tid: 't1', m: 45, ts: new Date('2026-12-08T10:15:00').getTime(), e: new Date('2026-12-08T11:00:00').getTime() }];
    day = '2026-12-08';
    cmode = 'd';
    sel = 't1';
    selPane = 'l';
    ST.rng = 'd';
    ST.off = 0;
    const dayHtml = V.planDay();
    const bubHtml = bubble(S.tasks[0]);
    const rowHtml = row(S.tasks[0]);
    const statsHtml = V.stats();
    P.tid = 't1';
    const pmCtx = pmContextHtml();
    S.q12 = normQ12({
      cur: 'c1',
      cycles: [{
        id: 'c1', name: 'Q4', start: '2026-12-07', end: '2026-12-27', status: 'active',
        goals: [],
        actions: [{ id: 'a9', t: 'Làm đề mẫu', l: 'inbox', gid: '', wk: 1, done: false, est: 75, tid: '' }]
      }]
    });
    A.q12send('a9');
    const sentTask = S.tasks.find(x => x.q12Aid === 'a9');
    this.__res = { p1, p2, p3, p4, pGuard, dayHtml, bubHtml, rowHtml, statsHtml, pmCtx, sentEst: sentTask?.est };
  `, ctx);

  const { p1, p2, p3, p4, pGuard, dayHtml, bubHtml, rowHtml, statsHtml, pmCtx, sentEst } = ctx.__res;
  assert.equal(p1.est, 90);
  assert.equal(p1.tm, '19:30');
  assert.equal(p1.t, 'Ôn giải tích');
  assert.equal(p2.est, 90);
  assert.equal(p2.tm, null, '~1g30 must be parsed as duration, not clock time');
  assert.equal(p3.est, 90);
  assert.equal(p4.est, 135);
  assert.equal(pGuard.est, null, 'Title numbers and bare 8h must not parse as duration');
  assert.equal(pGuard.tm, '08:00');
  assert.equal(pGuard.t, 'A Mind for Number: 5tr B4 Lý thuyết Bài 3 Issue #42');
  assert.ok(dayHtml.includes('day-cap') && dayHtml.includes('wkc-off') && dayHtml.includes('wkc-free'), 'V.planDay must render daily capacity ribbon, off-hours shading, and free slots');
  assert.ok(bubHtml.includes('data-a="dbest"') && bubHtml.includes('db-est'), 'Task detail bubble must include duration selector');
  assert.ok(rowHtml.includes('row-est') && rowHtml.includes('45p/1g30'), 'Task row must display spent/est ratio');
  assert.ok(statsHtml.includes('st-pva') && statsHtml.includes('Kế hoạch vs Thực tế') && statsHtml.includes('50%'), 'Stats must display Planned vs Actual ratio');
  assert.ok(pmCtx.includes('pm-est-bar') && pmCtx.includes('45p / 1g30'), 'Pomodoro context must display spent/est progress bar');
  assert.equal(sentEst, 75, 'q12send must preserve action est on the created task');
  assert.ok(actions.includes('syncQ12TaskEst') && actions.includes('dbest:'), 'focus-actions must wire dbest and syncQ12TaskEst');
  assert.ok(!core.includes('documentElement.classList.add(\'apk\');\nif(typeof window!==\'undefined\''), 'Duplicate apk class line must be removed');
});

test('Round-2 deep audit: q12 hasFocusData, overnight extDay clipping, dup cleanup, wkq12 preview, ringtone fade, block clamp, Habit Escape & Android login', () => {
  const core = read('focus/focus-core.js');
  const sync = read('focus/focus-sync.js');
  const cal = read('focus/focus-calendar.js');
  const pickers = read('focus/focus-pickers.js');
  const actions = read('focus/focus-actions.js');
  const dnd = read('focus/focus-dnd.js');
  const pomo = read('focus/focus-pomodoro.js');
  const sound = read('focus/focus-sound.js');
  const quarter = read('focus/focus-quarter.js');
  const hSync = read('habit/js/sync.js');
  const hActions = read('habit/js/actions.js');

  const store = new Map();
  const mkEl = () => ({ textContent: '', innerHTML: '', value: '', hidden: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = {
    location: { search: '' },
    window: {},
    innerWidth: 1280,
    document: { querySelector: () => mkEl(), querySelectorAll: () => [], addEventListener: () => {}, hidden: false, activeElement: null },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    navigator: {},
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    A: {},
    Date,
    Math, JSON, Set, Map, Array, URLSearchParams, Number, String, Object, RegExp, isFinite,
    Promise,
    parseFloat, parseInt, encodeURIComponent, decodeURIComponent,
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    gSync: () => {},
    save: () => {}
  };
  vm.runInNewContext(`
    ${core}
    ${cal}
    ${sync}
    const emptyRes = hasFocusData(norm({}));
    const withGoal = hasFocusData(norm({ q12: { cur: 'c1', cycles: [{ id: 'c1', name: 'Q4', start: '2026-10-01', end: '2026-12-31', goals: [{ id: 'g1', title: 'Đọc sách', status: 'doing' }], actions: [] }] } }));
    const withTwoCycles = hasFocusData(norm({ q12: { cur: 'c2', cycles: [{ id: 'c1', name: 'Q3', start: '2026-07-01' }, { id: 'c2', name: 'Q4', start: '2026-10-01' }] } }));
    const withReview = hasFocusData(norm({ q12: { cur: 'c1', cycles: [{ id: 'c1', name: 'Q4', start: '2026-10-01', review: { win: 'Tốt' } }] } }));
    EXT = [
      { t: 'Sự kiện qua đêm', s: new Date('2026-12-07T22:00:00').getTime(), e: new Date('2026-12-08T02:00:00').getTime(), ad: false },
      { t: 'Sự kiện sang hôm sau', s: new Date('2026-12-08T23:00:00').getTime(), e: new Date('2026-12-09T01:30:00').getTime(), ad: false },
      { t: 'Cả ngày', s: new Date('2026-12-08T00:00:00').getTime(), e: new Date('2026-12-09T00:00:00').getTime(), ad: true }
    ];
    const extHtml = extDay('2026-12-08');
    this.__res = { emptyRes, withGoal, withTwoCycles, withReview, extHtml };
  `, ctx);

  const { emptyRes, withGoal, withTwoCycles, withReview, extHtml } = ctx.__res;
  assert.equal(emptyRes, false, 'Empty default workspace must remain false for hasFocusData');
  assert.equal(withGoal, true, 'hasFocusData must detect 12-Week goals');
  assert.equal(withTwoCycles, true, 'hasFocusData must detect multiple 12-Week cycles');
  assert.equal(withReview, true, 'hasFocusData must detect 12-Week review notes');
  assert.ok(extHtml.includes('Sự kiện qua đêm') && extHtml.includes('00:00–02:00'), 'extDay must include overnight event extending into target day');
  assert.ok(extHtml.includes('Sự kiện sang hôm sau') && extHtml.includes('23:00–24:00'), 'extDay must clip event ending past midnight');
  assert.ok(!extHtml.includes('Cả ngày'), 'extDay must still exclude all-day events');

  // Verify targeted source invariants across patched modules
  assert.ok(pickers.includes('setTaskDue(t,d)') && pickers.includes('setTaskDue(t,v)') && pickers.includes("setTaskDue(t,'')"), 'cmOpen must use setTaskDue instead of mutating t.due directly');
  assert.ok(pickers.includes('delete n.q12Aid;delete n.doneAt;delete n.ord;'), 'cmOpen dup must strip q12Aid/doneAt/ord');
  assert.ok(actions.includes('delete n.q12Aid;delete n.doneAt;delete n.ord;'), 'A.dup must strip q12Aid/doneAt/ord');
  assert.ok(actions.includes('Math.min(1440-k.s,k.d+ +b.dataset.v)'), 'A.bm must clamp block resize to midnight');
  assert.ok(actions.includes('function tgPreview(tg,clientY,tid,q12Act)') && dnd.includes('tgPreview(T.tg,D.y,D.k===\'task\'?D.id:(q12a?.tid||null),q12a)'), 'tgPreview must receive wkq12 action metadata for drag preview');
  assert.ok(actions.includes("['30p · 1h30p · 45m','Ước lượng thời lượng việc']"), 'Shortcut help must document quick-add duration syntax');
  assert.ok(pomo.includes("view==='stats'||view==='today'||view==='plan'"), 'pEnd must re-render plan view as well as stats/today');
  assert.ok(pomo.includes('cancelDeferredFocusLog();FocusSound?.stopRingtone?.(true);'), 'pSetMin must cancel deferred log and ringtone');
  assert.ok(sound.includes('setTimeout(cleanup, fadeMs)'), 'stopRingtone must defer node stop/disconnect until fade-out finishes');
  assert.ok(quarter.includes('if (tk && tk.q12Aid === a.id) delete tk.q12Aid;'), 'q12adel must clear dangling task q12Aid');
  assert.ok(quarter.includes("if (t.done) { toast('Việc này đã hoàn thành', 'info'); return; }"), 'q12send must notify when action is already completed');
  assert.ok(quarter.includes('...(a.est >= 15 ? { est: Math.min(480, Math.round(+a.est)) } : {})'), 'Carry-over to next quarter must preserve action est');
  assert.ok(quarter.includes('tk.est = nextEst;'), 'q12-aform must clear linked task est when cleared');
  assert.ok(hSync.includes('window.FocusAndroid?.signInWithGoogle'), 'Habit sync must support native Android Google Sign-In bridge');
  assert.ok(hActions.includes('if (!$("addModal").hidden) closeAddModal();') && hActions.includes('if (!$("editModal").hidden)'), 'Habit Escape handler must close Add and Edit modals');
});

test('Day/Week cluster packing, overnight Week EXT clipping, hover-only resize handles, and scheduled tasks appear in Day task list', () => {
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const dnd = read('focus/focus-dnd.js');
  const css = read('focus/focus.css');

  // 1. CSS: resize handles hidden by default, revealed on hover/focus/drag, .blk.ext width scoped
  const rzAfter = css.match(/\.blk \.rz::after\s*\{[^}]+\}/)?.[0] || '';
  const rztAfter = css.match(/\.blk \.rzt::after\s*\{[^}]+\}/)?.[0] || '';
  const extRule = css.match(/\.blk\.ext\s*\{[^}]+\}/)?.[0] || '';
  assert.ok(/opacity:\s*0\b/.test(rzAfter), '.blk .rz::after must be hidden by default');
  assert.ok(/opacity:\s*0\b/.test(rztAfter), '.blk .rzt::after must be hidden by default');
  assert.ok(css.includes('.blk:hover .rz::after') && css.includes('.blk.dragging .rzt::after'), 'Resize handles must reveal on hover/focus/drag');
  assert.ok(!/right:\s*0/.test(extRule) && css.includes('.blk.ext:not([style*="width"]) { left: 0; right: 0; }'), '.blk.ext must not override inline packed left/width');

  // 2. JS: place() assigns due on undated non-repeating tasks, dnd syncs legacy !bt.due
  assert.ok(actions.includes('if(!t.due&&!t.rep)t.due=dKey;'), 'place() must assign due date when scheduling an undated non-repeating task');
  assert.ok(dnd.includes('(bt.due===oldDay||!bt.due)'), 'cross-day block drag must sync legacy undated task due date');

  // 3. VM test: V.planDay() cluster-packs non-overlapping blocks at 100%, overlapping pair + EXT side-by-side, and shows scheduled tasks in task list
  const store = new Map();
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    EXT: [
      { t: 'Họp trùng', s: new Date('2026-12-31T13:00:00').getTime(), e: new Date('2026-12-31T14:00:00').getTime(), ad: false },
      { t: 'Ca đêm', s: new Date('2026-12-30T23:00:00').getTime(), e: new Date('2026-12-31T01:30:00').getTime(), ad: false }
    ],
    A: {},
    dstr: () => '2026-12-30',
    playState: () => ({ on: false, run: false, title: '', label: 'Tập trung' }),
    pmFull: () => '',
    pmSoundSummary: () => ({ muted: false, on: false, txt: 'Tắt' }),
    ptDd: () => '',
    q12Render: () => '',
    extDay: () => '',
    title: () => 'Lịch',
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    save: () => {},
    isDirty: () => false,
    FocusSound: { play: () => {} },
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-30T10:00:00'])); } static now() { return new Date('2026-12-30T10:00:00').getTime(); } },
    Math, JSON, Set, Map, Array, URLSearchParams, Number, String, Object, RegExp, isFinite, parseFloat, parseInt,
    P: { tid: null, run: false, mode: 'f', tot: 1500, left: 1500 }
  };
  vm.runInNewContext(`
    ${core}
    ${views}
    day = '2026-12-31';
    S.lists = [{ id: 'inbox', n: 'Hộp thư', c: '#4466f2' }, { id: 'chem', n: 'Hóa', c: '#8b5cf6' }];
    S.tasks = [
      { id: 'solo', t: 'Hóa C7 BT', l: 'chem', p: 2, due: '', done: false, est: 60 },
      { id: 'ov1', t: 'C/C++ A1', l: 'inbox', p: 2, due: '2026-12-31', done: false, est: 30 },
      { id: 'ov2', t: 'Tiếng Nhật B4', l: 'inbox', p: 2, due: '2026-12-31', done: false, est: 30 },
      { id: 'extov', t: 'Đọc sách', l: 'inbox', p: 1, due: '2027-01-02', done: false, est: 60 },
      { id: 'doneLegacy', t: 'Việc cũ đã xong', l: 'inbox', p: 0, due: '', done: true, est: 30 }
    ];
    S.blocks = [
      { id: 'bSolo', tid: 'solo', day: '2026-12-31', s: 495, d: 60 },
      { id: 'bOv1', tid: 'ov1', day: '2026-12-31', s: 645, d: 30 },
      { id: 'bOv2', tid: 'ov2', day: '2026-12-31', s: 645, d: 30 },
      { id: 'bExtOv', tid: 'extov', day: '2026-12-31', s: 780, d: 60 },
      { id: 'bDone', tid: 'doneLegacy', day: '2026-12-31', s: 900, d: 30 }
    ];
    render = () => {};
    this.__dayHtml = V.planDay();
    this.__wkHtml = V.weekCal();
    this.__placed = (() => {
      const t = { id: 'u1', t: 'Chưa hạn', l: 'inbox', p: 1, due: '', done: false, est: 45 };
      S.tasks.push(t);
      const tRep = { id: 'r1', t: 'Lặp', l: 'inbox', p: 1, due: '', rep: 'd', done: false, est: 30 };
      S.tasks.push(tRep);
      const placeFn = ${actions.match(/const place=[^\n]+/)?.[0]?.replace(/^const place=/, '')};
      placeFn('u1', 600, '2027-01-03');
      placeFn('r1', 660, '2027-01-03');
      return { uDue: t.due, rDue: tRep.due };
    })();
  `, ctx);

  const dayHtml = ctx.__dayHtml;
  const wkHtml = ctx.__wkHtml;
  assert.ok(dayHtml.includes('data-id="bSolo" style="--c:') && /data-id="bSolo"[^>]*left:0\.00%;width:100%/.test(dayHtml), 'Non-overlapping block on Day view must take 100% width');
  assert.ok(/data-id="bOv1"[^>]*left:0\.00%;width:49\.00%/.test(dayHtml) && /data-id="bOv2"[^>]*left:50\.00%;width:49\.00%/.test(dayHtml), 'Overlapping pair on Day view must share width 50/50');
  assert.ok(/data-id="bExtOv"[^>]*width:49\.00%/.test(dayHtml) && /class="blk ext"[^>]*width:49\.00%/.test(dayHtml), 'Overlapping Google Calendar EXT event must pack side-by-side with Focus block');
  assert.ok(dayHtml.includes('Hóa C7 BT') && dayHtml.includes('data-grp="plan-todo"') && dayHtml.slice(dayHtml.indexOf('plan-left'), dayHtml.indexOf('plan-right')).includes('Hóa C7 BT'), 'Legacy undated scheduled task must appear in Day task list');
  assert.ok(!dayHtml.slice(dayHtml.indexOf('plan-left'), dayHtml.indexOf('plan-right')).includes('Đọc sách'), 'Task whose due date moved to another day must NOT stay stuck in the old Day task list');
  assert.ok(dayHtml.slice(dayHtml.indexOf('plan-right')).includes('Đọc sách'), 'Task whose due date moved to another day must still show its schedule block on the old Day timeline');
  assert.ok(dayHtml.slice(dayHtml.indexOf('plan-left'), dayHtml.indexOf('plan-right')).includes('Việc cũ đã xong'), 'Completed legacy undated scheduled task must appear in Day done list');
  assert.ok(wkHtml.includes('Ca đêm') && wkHtml.includes('00:00 – 01:30'), 'Week Calendar must clip overnight EXT events entering target day');
  assert.equal(ctx.__placed.uDue, '2027-01-03', 'place() must assign target day as due date for undated non-repeating task');
  assert.equal(ctx.__placed.rDue, '', 'place() must not overwrite empty due date on repeating task');
});

test('deep audit fixes: overnight wkDayStats, multi-day all-day EXT, quick-add lúc+duration, paused Pomodoro task switching, monthly repeat clamp, and null guards', async () => {
  const vm = await import('node:vm');
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const pomo = read('focus/focus-pomodoro.js');
  const dnd = read('focus/focus-dnd.js');
  const pickers = read('focus/focus-pickers.js');

  // Quick-add & wkDayStats in isolated VM
  const helpersSrc = core.slice(core.indexOf('const foldVi='));
  const pad = n => String(n).padStart(2, '0');
  const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toD = s => new Date(`${s}T00:00:00`);
  const dstr = () => '2026-12-30';
  const api = new Function('pad', 'ds', 'toD', 'dstr', `${helpersSrc}\nreturn { parseQuickTask, wkDayStats };`)(pad, ds, toD, dstr);

  // 1. "Chạy bộ lúc 6h 30 phút" must parse time 06:00 and duration 30p (NOT 390p!)
  const q1 = api.parseQuickTask('Chạy bộ lúc 6h 30 phút', { lists: [], today: '2026-12-30' });
  assert.equal(q1.tm, '06:00');
  assert.equal(q1.est, 30);
  assert.equal(q1.t, 'Chạy bộ');

  // 2. Overnight EXT event (23:00 Dec 30 → 08:00 Dec 31) must block 06:00–08:00 in wkDayStats on Dec 31
  const sOv = new Date('2026-12-30T23:00:00').getTime();
  const eOv = new Date('2026-12-31T08:00:00').getTime();
  const st31 = api.wkDayStats('2026-12-31', {
    cfg: { startHr: 6, endHr: 23, startMin: 360, endMin: 1380, minFree: 60, showFree: true },
    blocks: [],
    ext: [{ s: sOv, e: eOv, ad: false, t: 'Ca đêm' }],
    isActive: () => true
  });
  assert.equal(st31.fixedMin, 120);
  assert.equal(st31.freeSlots[0]?.s, 480);

  // 3. Paused Pomodoro pSwitchTask switches task properly (reassign & save-and-switch)
  const noop = () => {};
  const dlgCalls = [];
  let savedCount = 0, renderedCount = 0, uiChoice = {};
  const sandbox = {
    console, Date, Math, JSON, Object, Array, Set, Map, RegExp, Number, String, Boolean, Promise, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: noop, uid: (() => { let n = 0; return () => 'id' + (++n); })(),
    S: {
      cfg: { f: 45, b: 10, minrec: 5, recp: true },
      tasks: [
        { id: 't1', t: 'Mua quần áo', l: 'inbox', p: 0, due: '2026-12-30', done: false },
        { id: 't2', t: 'Đề thi giữa kỳ', l: 'inbox', p: 3, due: '', done: false }
      ],
      blocks: [],
      log: []
    },
    P: { tid: 't1', taskTitle: 'Mua quần áo', mode: 'f', run: false, tot: 2700, left: 2594, st: Date.now() - 106000, sid: 's1', remoteOwner: '' },
    view: 'today',
    uiDialog: async opts => { dlgCalls.push(opts); return uiChoice; },
    uiConfirm: async () => true,
    toast: noop,
    pSave: () => { savedCount++; },
    pUnsched: noop,
    pSched: noop,
    renderPomo: () => {},
    render: () => { renderedCount++; },
    task: id => sandbox.S.tasks.find(x => x.id === id) || null,
    lbl: t => t.t,
    save: () => { savedCount++; },
    FocusSound: { stopRingtone: noop, play: noop, syncAmbient: noop, AMBIENTS: [], AMBIENTS_BREAK: [], PACKS: [], RINGTONES: [] },
    $: () => null,
    $$: () => [],
    esc: s => String(s ?? ''),
    navigator: {},
    document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], body: { classList: { toggle: noop, add: noop, remove: noop } }, title: '' },
    window: {}
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(pomo, ctx, { filename: 'focus/focus-pomodoro.js' });
  sandbox.renderPomo = () => {};

  // Under minrec (106s elapsed, 43:14 left): ok = reassign immediately to t2
  uiChoice = true;
  const switched = await sandbox.pSwitchTask('t2');
  assert.equal(switched, true);
  assert.equal(sandbox.P.tid, 't2');
  assert.equal(sandbox.P.taskTitle, 'Đề thi giữa kỳ');
  assert.equal(sandbox.P.left, 2594, 'Reassign keeps remaining paused time');
  assert.ok(dlgCalls.length === 1 && renderedCount >= 1);

  // Over minrec (10m elapsed): ok = save old session & switch to t1
  sandbox.P.left = 2100;
  sandbox.P.st = Date.now() - 600000;
  sandbox.P.sid = 's2';
  uiChoice = true;
  const switched2 = await sandbox.pSwitchTask('t1');
  assert.equal(switched2, true);
  assert.equal(sandbox.P.tid, 't1');
  assert.equal(sandbox.S.log.length, 1, 'Save & switch must log the 10-minute session for t2');
  assert.equal(sandbox.S.log[0].tid, 't2');
  assert.equal(sandbox.P.left, 2700, 'Save & switch must reset timer for new task');

  // 4. Static invariants for remaining fixes
  assert.ok(views.includes('x.e>x.s?(x.e>dayS&&x.s<dayE):ds(new Date(x.s))===k'), 'Week all-day EXT must span multiple days');
  assert.ok(views.includes("Việc ${day===td?'hôm nay':dayLbl}"), 'Day mobile tab must reflect selected day');
  assert.ok(views.includes('undatedTotal>undatedTasks.length'), 'Week rail must show note when undated tasks exceed 24');
  assert.ok(actions.includes('Math.min(dom,new Date(d.getFullYear(),d.getMonth()+1,0).getDate())'), 'Monthly repeat must clamp Jan 31 to end of month');
  assert.ok(actions.includes('syncQ12TaskList(t.id,lid)'), 'setF list change must sync linked 12-Week action');
  assert.ok(actions.includes('${fmtDate(b.day)} · '), 'openBlock must display block date');
  assert.ok(actions.includes("if(k==='ptask'){if(typeof pSwitchTask==='function')pSwitchTask(id||null)"), 'Dropdown ptask must delegate to pSwitchTask');
  assert.ok(actions.includes("if(k==='ptask')") && actions.includes("pmpick:id=>{if(!id)return;if(typeof pSwitchTask==='function')pSwitchTask(id)"), 'pmpick must delegate to pSwitchTask');
  assert.ok(actions.includes('const t=task(sel);if(!t||!Array.isArray(t.sub))return;'), 'A.sd must guard missing task/sub');
  assert.ok(actions.includes('if(!dctx)return;const bid=dctx.id;'), 'A.bdel must guard and clear dctx');
  assert.ok(actions.includes("S.blocks.some(b=>b.tid===t.id&&b.day===day&&isActiveBlock(b))"), 'A.resort must include active block tasks on Day view');
  assert.ok(actions.includes("const t=task(id);if(t?.due&&t.due>=dstr())day=t.due;"), 'A.sched must jump to task due date if today or future');
  assert.ok(actions.includes('if(f&&sel){const t=task(sel);if(!t)return;setF(t,f,e.target)'), 'change listener must guard missing task');
  assert.ok(pomo.includes("if(view==='stats'||view==='today'||view==='plan')render()}"), 'pStop must re-render stats/today/plan');
  assert.ok(dnd.includes("!(e.pointerType==='touch'&&e.target.closest('.wkc-free'))"), 'Desktop drag-to-create must work inside free slots');
  assert.ok(pickers.includes("S.blocks.some(b=>b.day===k&&isActiveBlock(b))"), 'dpOpen must show dots for days with active blocks');
});

test('Calendar sync does not jitter or overwrite active block drags/resizes', async () => {
  const vm = await import('node:vm');
  const cal = read('focus/focus-calendar.js');
  const views = read('focus/focus-views.js');
  const dnd = read('focus/focus-dnd.js');

  assert.ok(views.includes('const isPtrBusy=') && views.includes("if(skip==='bg'&&(ae||isPtrBusy()))"), 'render(bg) must defer while dragging or resizing');
  assert.ok(dnd.includes('flushPendingRender()'), 'dnd abort/non-activating end must flush deferred background render');
  assert.ok(cal.includes('rz.nd=Math.max(15,') && !cal.includes('rz.b.d=Math.max(15,'), 'Resize must stage duration in rz.nd and commit only on pointerup');

  // Simulate gSync upload with unchanged EXT and a concurrent edit while put() is in flight
  const noop = () => {};
  let bgRenders = 0, saved = 0, putResolve = null;
  const blk = { id: 'b1', tid: 't1', day: '2026-12-31', s: 930, d: 45, mu: 1000, gu: 0, ev: '' };
  const extEv = { id: 'evExt', t: 'Ngủ Trưa', s: new Date('2026-12-31T11:45:00').getTime(), e: new Date('2026-12-31T12:15:00').getTime(), ad: false, u: 10 };
  const sandbox = {
    console, Date, Math, JSON, Object, Array, Set, Map, RegExp, Number, String, Boolean, Promise, setTimeout: () => 1, clearTimeout: noop,
    S: { gs: 'https://example.com/exec', gk: 'k', tasks: [{ id: 't1', t: 'Hóa C5', l: 'inbox', p: 2, done: false }], blocks: [blk], dead: [] },
    D: null, rz: null, gT: 0,
    ds: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    pad: n => String(n).padStart(2, '0'),
    lbl: t => t.t,
    priOf: t => t.p || 0,
    task: id => sandbox.S.tasks.find(x => x.id === id) || null,
    save: () => { saved++; },
    render: mode => { if (mode === 'bg') bgRenders++; },
    toast: noop, uiDialog: async () => true, ic: () => '', esc: s => String(s),
    $: () => null, A: { gset: noop },
    document: { addEventListener: noop },
    window: {},
    fetch: async (_url, opts) => {
      const body = JSON.parse(opts.body);
      if (body.op === 'list') return { json: async () => ({ ev: blk.ev ? [extEv, { id: blk.ev, t: 'Hóa C5', s: new Date('2026-12-31T16:00:00').getTime(), e: new Date('2026-12-31T16:45:00').getTime(), ad: false, u: blk.gu || 500 }] : [extEv] }) };
      if (body.op === 'put') return new Promise(res => { putResolve = () => res({ json: async () => ({ r: [{ b: 'b1', id: 'ev1', u: 500 }] }) }); });
      return { json: async () => ({}) };
    }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(cal, ctx, { filename: 'focus/focus-calendar.js' });

  // 1. Metadata-only upload (when lastExtSig already matches) must NOT call render('bg')
  const firstSync = sandbox.gSync(true);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  // Concurrent user edit while put() is in flight!
  blk.s = 960;
  blk.mu = 2000;
  putResolve();
  await firstSync;
  assert.equal(blk.ev, 'ev1', 'Uploaded event ID must still be linked');
  assert.equal(blk.mu, 2000, 'Concurrent local edit mu must NOT be clobbered by stale put response');
  assert.equal(blk.s, 960, 'Concurrent local start time must stay intact');
  assert.ok(saved >= 1, 'Metadata update must still persist');
  assert.equal(bgRenders, 1, 'Initial EXT load triggers one bg render');

  // 2. Subsequent upload with identical EXT (only metadata mu->0) must trigger ZERO bg renders
  const secondSync = sandbox.gSync(true);
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  putResolve();
  await secondSync;
  assert.equal(blk.mu, 0, 'Unchanged edit snapshot should clear mu cleanly');
  assert.equal(bgRenders, 1, 'Metadata-only sync must NOT force a jittery bg render');

  // 3. Quiet gSync while dragging must defer without calling fetch
  sandbox.D = { b: blk, on: true };
  let fetchCalled = false;
  sandbox.fetch = async () => { fetchCalled = true; return { json: async () => ({ ev: [] }) }; };
  await sandbox.gSync(true);
  assert.equal(fetchCalled, false, 'Quiet gSync must defer while user is dragging a block');
});

test('timeline 24h edit jitter fix: in-place patchPlanDom, overflow-anchor, dloop/rz scroll guards, and open dialog showModal guards', async () => {
  const vm = await import('node:vm');
  const views = read('focus/focus-views.js');
  const cal = read('focus/focus-calendar.js');
  const dnd = read('focus/focus-dnd.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');

  // 1. CSS invariants: overflow-anchor: none, midnight padding, dragging resize handle visibility
  assert.match(css, /\.wkc-card \.wkc-scroll\s*\{[^}]*overflow-anchor:\s*none/s);
  assert.match(css, /\.tl-wrap\s*\{[^}]*overflow-anchor:\s*none/s);
  assert.match(css, /\.wkc-cols\s*\{[^}]*overflow-anchor:\s*none/s);
  assert.match(css, /\.tl\s*\{[^}]*overflow-anchor:\s*none/s);
  assert.match(css, /\.wkc-sheet\s*\{[^}]*padding-bottom:\s*16px/s);
  assert.match(css, /\.wkc-col \.wk-blk\.dragging \.rz::after/);
  assert.match(css, /\.blk\.dragging\s*\{[^}]*transition:\s*none/s);

  // 2. dnd dloop() guards clamped scrollTop (no 60fps thrashing at 24:00), accounts for sticky .wkc-top, uses dnd-create for top handle
  assert.match(dnd, /topOff=D\.wrap\.querySelector\('\.wkc-top'\)\?\.offsetHeight\|\|0/);
  assert.match(dnd, /const prev=D\.wrap\.scrollTop;D\.wrap\.scrollTop=prev\+v;if\(D\.wrap\.scrollTop!==prev\)dupd\(\)/);
  assert.match(dnd, /D\.k==='create'\|\|D\.k==='top'\?'dnd-create':'dnd'/);

  // 3. rz resize handle tracks pointerId, scroll delta sc0, dragging/dnd-create classes, Escape cancel, and clamped rzLoop
  assert.match(cal, /sc0:wrap\?wrap\.scrollTop:0/);
  assert.match(cal, /bl\.classList\.add\('dragging'\)/);
  assert.match(cal, /document\.body\?\.classList\?\.add\('dnd-create'\)/);
  assert.match(cal, /e\.key==='Escape'&&rz/);
  assert.match(cal, /if\(rz\.wrap\.scrollTop!==prev\)rzUpd\(\)/);

  // 4. All #dl modal openers guard if (!dl.open) before showModal() so A.bm +/-15m never throws InvalidStateError
  assert.equal((actions.match(/\.showModal\(\)/g) || []).length, 5);
  assert.equal((actions.match(/if\(!dl\.open\)dl\.showModal\(\)/g) || []).length, 5);

  // 5. Simulate patchPlanDom in VM: exact .wkc-scroll & .tl-wrap elements and scrollTop/scrollLeft survive unchanged
  const mkNode = (cls = '', innerHTML = '') => {
    const kids = [];
    const n = {
      className: cls,
      innerHTML,
      scrollTop: 0,
      scrollLeft: 0,
      offsetHeight: 84,
      children: kids,
      classList: {
        contains: c => String(n.className).split(/\s+/).includes(c)
      },
      _map: new Map(),
      querySelector(sel) { return n._map.get(sel) || null; },
      querySelectorAll() { return []; },
      insertBefore(el) { kids.push(el); return el; },
      appendChild(el) { kids.push(el); return el; },
      remove() {}
    };
    return n;
  };
  const makeWeekTree = (colsHtml, adHtml = null) => {
    const root = mkNode('v');
    const bar = mkNode('plan-bar wkc-bar', 'bar');
    const cap = mkNode('wkc-cap', 'cap');
    const lay = mkNode('wkc-layout rail-open');
    const card = mkNode('wkc-card');
    const tw = mkNode('tl-wrap wkc-scroll');
    const top = mkNode('wkc-top');
    const head = mkNode('wkc-head', 'head');
    const cols = mkNode('wkc-cols', colsHtml);
    root._map.set('.tl-wrap', tw);
    root._map.set('.plan-bar.wkc-bar', bar);
    root._map.set('.wkc-cap', cap);
    root._map.set('.wkc-layout', lay);
    root._map.set('.wkc-top', top);
    root._map.set('.wkc-head', head);
    root._map.set('.wkc-cols', cols);
    lay._map.set('.wkc-card', card);
    tw._map.set('.wkc-top', top);
    top._map.set('.wkc-head', head);
    if (adHtml !== null) {
      const ad = mkNode('wkc-allday', adHtml);
      top._map.set('.wkc-allday', ad);
      root._map.set('.wkc-allday', ad);
    }
    tw._map.set('.wkc-cols', cols);
    return { root, tw, cols, top, head };
  };
  const makeDayTree = (tlHtml, lsHtml = 'tasks') => {
    const root = mkNode('v');
    const bar = mkNode('plan-bar', 'bar');
    const tabs = mkNode('plan-mtabs', 'tabs');
    const left = mkNode('plan-left m-on');
    const lh = mkNode('plan-lh', 'lh');
    const ls = mkNode('plan-left-scroll', lsHtml);
    const right = mkNode('plan-right m-on');
    const rh = mkNode('plan-rh', 'rh');
    const cap = mkNode('wkc-cap day-cap', 'cap');
    const tw = mkNode('tl-wrap');
    const tl = mkNode('tl', tlHtml);
    root._map.set('.tl-wrap', tw);
    root._map.set('.plan-bar', bar);
    root._map.set('.plan-mtabs', tabs);
    root._map.set('.plan-left', left);
    root._map.set('.plan-right', right);
    root._map.set('.plan-rh', rh);
    root._map.set('.wkc-cap.day-cap', cap);
    root._map.set('.tl', tl);
    left._map.set('.plan-lh', lh);
    left._map.set('.plan-left-scroll', ls);
    right._map.set('.plan-rh', rh);
    right._map.set('.wkc-cap.day-cap', cap);
    tw._map.set('.tl', tl);
    return { root, tw, tl, ls };
  };
  const cur = makeWeekTree('old-cols', null);
  cur.tw.scrollTop = 980;
  cur.tw.scrollLeft = 120;
  const nxt = makeWeekTree('new-cols', 'all-day');
  let nextTplRoot = nxt.root;
  const patchFnSrc = views.slice(views.indexOf('function patchPlanDom('), views.indexOf('\nfunction render('));
  const ctx = vm.createContext({
    document: {
      activeElement: null,
      createElement: () => ({ content: nextTplRoot, innerHTML: '' })
    },
    Array
  });
  vm.runInContext(patchFnSrc, ctx);
  const ok = ctx.patchPlanDom(cur.root, '<div>week</div>', true);
  assert.equal(ok, true, 'Week plan patchPlanDom must succeed when structure matches');
  assert.equal(cur.root.querySelector('.tl-wrap'), cur.tw, 'Exact same .wkc-scroll DOM element must stay mounted');
  assert.equal(cur.tw.scrollTop, 980, 'Week .wkc-scroll scrollTop must never be reset to 0');
  assert.equal(cur.tw.scrollLeft, 120, 'Week .wkc-scroll scrollLeft must stay intact');
  assert.equal(cur.cols.innerHTML, 'new-cols', 'Week grid columns must update in place');
  const mismatch = ctx.patchPlanDom(cur.root, '<div>day</div>', false);
  assert.equal(mismatch, false, 'Mode switch Week->Day must return false so render() remounts cleanly');

  const dCur = makeDayTree('old-tl', 'old-tasks');
  dCur.tw.scrollTop = 1040;
  dCur.ls.scrollTop = 180;
  const dNxt = makeDayTree('new-tl', 'new-tasks');
  nextTplRoot = dNxt.root;
  const okDay = ctx.patchPlanDom(dCur.root, '<div>day</div>', false);
  assert.equal(okDay, true, 'Day plan patchPlanDom must succeed when structure matches');
  assert.equal(dCur.root.querySelector('.tl-wrap'), dCur.tw, 'Exact same Day .tl-wrap element must stay mounted');
  assert.equal(dCur.tw.scrollTop, 1040, 'Day .tl-wrap scrollTop must never be reset to 0');
  assert.equal(dCur.ls.scrollTop, 180, 'Day .plan-left-scroll scrollTop must stay intact');
  assert.equal(dCur.tl.innerHTML, 'new-tl', 'Day timeline inner content must update in place');
  assert.equal(dCur.ls.innerHTML, 'new-tasks', 'Day task list inner content must update in place');
});

test('round-3 audit fixes: quarter showModal/IME guards, sync/storage defer while dragging, rz/pop shortcut guards, A.ck/qsform/qadd/widget cleanups', () => {
  const q12 = read('focus/focus-quarter.js');
  const sync = read('focus/focus-sync.js');
  const actions = read('focus/focus-actions.js');
  const flt = read('focus/focus-float.js');

  // 1. All 4 #dl.showModal() calls in focus-quarter.js guard if (!dl.open) (fixes InvalidStateError on "Quý mới" inside cycle settings)
  assert.equal((q12.match(/\.showModal\(\)/g) || []).length, 4);
  assert.equal((q12.match(/if\(!dl\.open\)dl\.showModal\(\)/g) || []).length, 4);
  // 2. Vietnamese IME composition guard on #q12-add-inp Enter keydown
  assert.match(q12, /e\.key === 'Enter' && !e\.isComposing && e\.target\.id === 'q12-add-inp'/);

  // 3. applyRemote() & applyStorageUpdate() defer while dragging or resizing a block
  assert.match(sync, /if\(typing\|\|\(typeof isPtrBusy==='function'&&isPtrBusy\(\)\)\)/);
  assert.match(sync, /function applyStorageUpdate\(raw\)\{\s*if\(typeof isPtrBusy==='function'&&isPtrBusy\(\)\)/s);

  // 4. Keyboard shortcuts respect active rz resize & open popovers
  assert.match(actions, /const dragNow=\(typeof D!=='undefined'&&!!D\)\|\|\(typeof rz!=='undefined'&&!!rz\)/);
  assert.match(actions, /if\(!inField&&!modalOpen&&!sel&&!popOpenNow&&!dragNow&&\(view==='plan'\|\|view==='today'\)\)/);
  assert.match(actions, /e\.target\.closest\('\.mq-add'\)\?\.classList\.remove\('open'\)/);

  // 5. A.ck deleted-task guard, qsform repeating-task due guard + rawS clamp, qadd Undo stale P.tid cleanup
  assert.match(actions, /const apply=\(\)=>\{if\(!task\(id\)\)return;/);
  assert.match(actions, /if\(!t\.due&&!t\.rep\)t\.due=dKey;/);
  assert.match(actions, /Math\.max\(0,Math\.min\(1439,\(\+stParts\[1\]\)\*60\+\(\+stParts\[2\]\)\)\)/);
  assert.match(actions, /if\(typeof P!=='undefined'&&P\.tid===o\.id&&!P\.run\)\{P\.tid=null;P\.taskTitle='';/);

  // 6. Desktop widget switchTask updates/clears P.taskTitle cleanly
  assert.match(flt, /const tNext=tid\?task\(tid\):null;\s*P\.tid=tid;\s*P\.taskTitle=tNext\?lbl\(tNext\):'';/s);
});

test('mobile & Android timer/notification hardening: token-validated alarms, no zombie service, ceiling left(), clock-skew guard, and anti-thrash IPC', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const receiverKt = read('android/app/src/main/java/com/focus/app/TimerAlertReceiver.kt');
  const liveKt = read('android/app/src/main/java/com/focus/app/LiveTimerService.kt');
  const mainKt = read('android/app/src/main/java/com/focus/app/MainActivity.kt');
  const habitKt = read('android/app/src/main/java/com/focus/app/HabitReminderReceiver.kt');
  const pomoJs = read('focus/focus-pomodoro.js');
  const coreJs = read('focus/focus-core.js');
  const floatJs = read('focus/focus-float.js');
  const syncJs = read('focus/focus-sync.js');

  // 1. AndroidManifest declares SCHEDULE_EXACT_ALARM for accurate timer wakeups on Android 12+
  assert.ok(manifest.includes('android.permission.SCHEDULE_EXACT_ALARM'));

  // 2. TimerAlertReceiver validates active flag, generation token, and remaining time before firing + consumes atomically
  assert.ok(receiverKt.includes('EXTRA_TOKEN') && receiverKt.includes('PREF_ALERT_ACTIVE') && receiverKt.includes('PREF_ALERT_END_ELAPSED'));
  assert.ok(receiverKt.includes('EARLY_TOLERANCE_MS') && receiverKt.includes('RESCHEDULE_THRESHOLD_MS'));
  assert.ok(receiverKt.includes('showAlertFromService') && receiverKt.includes('checkRemainingSecForToken'));
  assert.ok(receiverKt.includes('onlyIfOlderThanMs'));
  assert.ok(receiverKt.includes('intent?.action != ACTION_TIMER_ALERT'));

  // 3. LiveTimerService returns START_NOT_STICKY, guards null restart intent, anchors to authoritative endElapsedMs with ceiling math, and checks token before alerting
  assert.ok(liveKt.includes('if (intent == null)') && liveKt.includes('return START_NOT_STICKY'));
  assert.equal(liveKt.includes('return START_STICKY'), false, 'LiveTimerService must not zombie-restart as 25:00');
  assert.ok(liveKt.includes('EXTRA_ALERT_TOKEN') && liveKt.includes('EXTRA_END_ELAPSED_MS'));
  assert.ok(liveKt.includes('TimerAlertReceiver.showAlertFromService'));
  assert.ok(liveKt.includes('((remMs + 999L) / 1000L)'));

  // 4. MainActivity serializes bridge updates, preserves fresh end alerts on auto-break, guards startForegroundService, and flushes cold-launch commands + onResume
  assert.ok(mainKt.includes('bridgeGen') && mainKt.includes('timerStateLock'));
  assert.ok(mainKt.includes('onlyIfOlderThanMs = 5000L'));
  assert.ok(mainKt.includes('override fun onResume()') && mainKt.includes('__focusAndroidResumed'));
  assert.ok(mainKt.includes('pendingCommand') && mainKt.includes('flushPendingCommand()'));
  assert.ok(mainKt.includes('catch (_: Exception)') && mainKt.includes('startForegroundService(this, intent)'));

  // 5. HabitReminderReceiver avoids Int.MIN_VALUE abs overflow and guards premature / >6h stale deliveries
  assert.ok(habitKt.includes('and 0x7fffffff') && habitKt.includes('EXTRA_TARGET_TS'));
  assert.ok(habitKt.includes('nowMs < targetTs - 15_000L') && habitKt.includes('nowMs > targetTs + 6L * 3600_000L'));

  // 6. focus-core.js & focus-pomodoro.js sanitize P and use ceiling seconds so running timer never hits 0 early
  assert.ok(coreJs.includes('Number.isFinite(rawLeft)') && coreJs.includes('const run=!!r.run&&end>0'));
  assert.ok(pomoJs.includes('Math.ceil(rem/1000)') && pomoJs.includes('_pomoHealthOk'));

  // Simulate left() ceiling behavior at 400ms remaining (must still be 1s, not 0s)
  let fakeNow = 1_000_000;
  const leftFnSrc = pomoJs.match(/const left=[\s\S]*?;\n/)[0];
  const simCtx = vm.createContext({
    Date: { now: () => fakeNow },
    P: { run: true, end: 1_000_400, left: 25, mode: 'f' },
    Math,
    Number
  });
  vm.runInContext(`${leftFnSrc}this.left = left;`, simCtx);
  assert.equal(simCtx.left(), 1, '400ms remaining must report 1s instead of firing pEnd early at 0s');
  fakeNow = 1_000_000;
  simCtx.P.end = 1_290_000;
  assert.equal(simCtx.left(), 290, 'Exact 290_000ms remaining must report 290s');
  fakeNow = 1_290_000;
  assert.equal(simCtx.left(), 0, '0ms remaining must report 0s');

  // 7. focus-sync.js rejects stale doneSid when phone clock is behind server (>90s negative skew) or timestamp missing
  const syncFnSrc = syncJs.slice(syncJs.indexOf('function computeSyncedTimerState('), syncJs.indexOf('function applyRemoteTimer('));
  const syncCtx = vm.createContext({ Math, Number, String, Infinity });
  vm.runInContext(`${syncFnSrc}this.computeSyncedTimerState = computeSyncedTimerState;`, syncCtx);
  const oldDone = {
    mode: 'b', run: false, left: 300, tot: 300, remMs: 300_000,
    updatedAtMs: 1_750_500_000, sentAt: 1_750_500_000,
    doneSid: 'old-session-1', doneMode: 'f', seq: 10, writer: 'pc-1'
  };
  const behindPhone = syncCtx.computeSyncedTimerState({}, { seq: 1, lastDoneSid: '' }, oldDone, 1_750_000_000, 'phone-1');
  assert.equal(behindPhone.notifyEndMode, '', 'Phone clock >90s behind sender/server must NOT trigger fake belated end alert');
  const missingTs = syncCtx.computeSyncedTimerState({}, { seq: 1, lastDoneSid: '' }, { ...oldDone, updatedAtMs: 0, sentAt: 0 }, 1_750_000_000, 'phone-1');
  assert.equal(missingTs.notifyEndMode, '', 'Missing remote timestamp must NOT trigger fake end alert');
  assert.ok(syncJs.includes('if(res.overdueMs<=90000&&res.expiredSid'));

  // 8. focus-float.js skips redundant androidSync(true) IPC calls when nothing changed and ignores running=true left=0
  const calls = [];
  const secCalls = [];
  let curLeft = 600;
  let curRun = true;
  const fltCtx = vm.createContext({
    Date: { now: () => 2_000_000 },
    Math, Number, String, JSON,
    setTimeout: () => 0,
    navigator: { serviceWorker: null },
    document: { hidden: false, querySelector: () => null },
    window: {
      innerWidth: 390,
      addEventListener: () => {},
      matchMedia: () => ({ matches: true }),
      FocusAndroid: {
        isAndroid: true,
        setLiveAlertShowSeconds: v => secCalls.push(v),
        updateLiveTimer: (...args) => calls.push(args)
      }
    },
    A: {},
    S: { cfg: { liveAlert: true, liveAlertSec: true } },
    P: { mode: 'f', run: true, tot: 600, tid: null, taskTitle: '' },
    left: () => curLeft,
    pTotal: () => 600,
    isDirty: () => true,
    task: () => null,
    lbl: t => t?.t || '',
    pc: k => fltCtx.S.cfg[k],
    toast: () => {},
    render: () => {},
    renderPomo: () => {},
    pEnd: () => {},
    lock: () => {},
    tickPomo: () => {},
    pPause: () => {},
    pStart: () => {},
    pSkip: () => {}
  });
  vm.runInContext(`${floatJs}\n;this.__out = { pipRender, androidSync };`, fltCtx);
  fltCtx.__out.pipRender();
  assert.equal(calls.length, 1);
  assert.equal(secCalls.length, 1);
  // Repeated renderPomo() with unchanged state must NOT thrash AlarmManager/LiveTimerService IPC
  fltCtx.__out.pipRender();
  fltCtx.__out.pipRender();
  assert.equal(calls.length, 1, 'Repeated pipRender() with unchanged state must skip redundant updateLiveTimer IPC');
  assert.equal(secCalls.length, 1, 'Repeated pipRender() must skip redundant setLiveAlertShowSeconds IPC');
  // Sending running=true with left=0 before pEnd() must be skipped
  curLeft = 0;
  fltCtx.__out.androidSync(true);
  assert.equal(calls.length, 1, 'androidSync must not push running=true with left=0 right before pEnd');
});

test('Completed task blocks stay visible on Day/Week calendars and done lists default to open', async () => {
  const vm = await import('node:vm');
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const css = read('focus/focus.css');

  const activeLine = views.match(/const isActiveBlock=[^\n]+/)[0];
  const visibleLine = views.match(/const isVisibleBlock=[^\n]+/)[0];
  assert.ok(visibleLine, 'isVisibleBlock helper must exist in focus-views.js');
  assert.ok(views.includes('wkSummary(days,{cfg,isActive:isVisibleBlock})'), 'weekCal must pass isVisibleBlock to wkSummary');
  assert.ok(views.includes('wkDayStats(day,{cfg,isActive:isVisibleBlock})'), 'planDay must pass isVisibleBlock to wkDayStats');
  assert.ok(views.includes('const has=S.tasks.some(t=>t.due===k&&!t.done)||S.blocks.some(b=>b.day===k&&isActiveBlock(b));'), 'Week-strip dot must only appear for days with incomplete tasks or active blocks');
  assert.ok(views.includes('const doneSecOpen={plan:true,today:true,wkc:true};'), 'doneSecOpen must default all completed lists to open');
  assert.ok(actions.includes("details[data-done-sec]>summary"), 'focus-actions.js must persist manual toggle of completed sections');
  assert.ok(css.includes('.blk.is-done') && css.includes('.wk-blk.is-done') && css.includes('.blk-ck'), 'focus.css must style completed calendar blocks');

  const td = '2026-12-31';
  const yest = '2026-12-30';
  const tasks = [
    { id: 'tDone', t: 'C7: BT', done: true, l: 'l1', p: 2, due: td, est: 60 },
    { id: 'tDoneMoved', t: 'Moved Done', done: true, l: 'l1', p: 1, due: td, est: 30 },
    { id: 'tRepDone', t: 'Daily Done', done: false, rep: 'd', l: 'l1', p: 1, due: td },
    { id: 'tOtherDue', t: 'Other Due Done', done: true, l: 'l1', p: 1, due: yest, est: 45 },
    { id: 'tTodo', t: 'Active Task', done: false, l: 'l1', p: 2, due: td, est: 30 }
  ];
  const ctx = vm.createContext({
    dstr: () => td,
    task: id => tasks.find(x => x.id === id) || null
  });
  vm.runInContext(`${activeLine}\n${visibleLine}\nthis.__out={isActiveBlock,isVisibleBlock};`, ctx);
  const { isActiveBlock, isVisibleBlock } = ctx.__out;

  const bDoneToday = { id: 'b1', tid: 'tDone', day: td, s: 495, d: 60 };
  const bDeleted = { id: 'b2', tid: 'missing', day: td, s: 600, d: 30 };
  const bStalePast = { id: 'b3', tid: 'tDoneMoved', day: yest, s: 600, d: 30 };
  const bPreDueRep = { id: 'b4', tid: 'tRepDone', day: yest, s: 600, d: 30 };
  const bDonePastDue = { id: 'b5', tid: 'tOtherDue', day: td, s: 720, d: 45 };

  // Reminders/incomplete logic still treat done blocks as inactive
  assert.equal(isActiveBlock(bDoneToday), false);
  // Visible helper keeps done, moved-past, and pre-due recurring blocks visible while filtering deleted tasks
  assert.equal(isVisibleBlock(bDoneToday), true);
  assert.equal(isVisibleBlock(bDonePastDue), true);
  assert.equal(isVisibleBlock(bDeleted), false);
  assert.equal(isVisibleBlock(bStalePast), true);
  assert.equal(isVisibleBlock(bPreDueRep), true);

  // Full render check for V.planDay(), V.weekCal(), and V.today()
  const noop = () => {};
  const lsMap = new Map();
  const renderCtx = vm.createContext({
    console, Date, Math, JSON, Object, Array, Set, Map, RegExp, Number, String, Boolean, URLSearchParams,
    innerWidth: 1280,
    location: { search: '', href: 'http://localhost/' },
    localStorage: { getItem: k => lsMap.get(k) ?? null, setItem: (k, v) => lsMap.set(k, String(v)), removeItem: k => lsMap.delete(k) },
    document: { body: { classList: { toggle: noop, contains: () => false } }, documentElement: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop },
    window: { addEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }) },
    navigator: {},
    setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
    EXT: [], D: null, rz: null,
    ic: () => '', renderNav: noop, renderPomo: noop, title: () => '',
    toast: noop, syncSoundButtons: noop,
    playState: () => ({ on: false, run: false, label: 'Tập trung' }),
    FocusSound: { shouldAmbientPlay: () => false },
    A: {}
  });
  vm.runInContext(`${core}\n${views}\n;
    const _td=dstr(), _yest=dstr(-1);
    day=_td; flt='all'; tmode='list'; cmode='d'; sel=null; selPane='l';
    S.lists=[{id:'inbox',n:'Hộp thư',c:'#4466f2'},{id:'l1',n:'Hóa',c:'#7c3aed'}];
    S.tasks=[
      {id:'tDone',t:'C7: BT',done:true,l:'l1',p:2,due:_td,est:60},
      {id:'tOtherDue',t:'Bài cũ đã xong',done:true,l:'l1',p:1,due:_yest,est:45},
      {id:'tTodo',t:'C8: LT',done:false,l:'l1',p:2,due:_td,est:30}
    ];
    S.blocks=[
      {id:'b1',tid:'tDone',day:_td,s:495,d:60},
      {id:'b2',tid:'tOtherDue',day:_td,s:720,d:45}
    ];
    S.q12={cur:'c1',cycles:[{id:'c1',name:'Chu kỳ 1',start:_td,goals:[{id:'g1',title:'G1',c:'#4466f2'}],actions:[{id:'a1',t:'Hoàn thành đề',gid:'g1',wk:1,done:true,est:30}]}]};
    wkRailOpen=true; wkRailTab='q12';
    this.__dayHtml=V.planDay();
    this.__wkHtml=V.weekCal();
    this.__todayHtml=V.today();
  `, renderCtx);

  // Day view shows completed blocks with is-done + check badge and default-open Đã xong list including cross-day block task
  assert.ok(renderCtx.__dayHtml.includes('class="blk is-done" data-a="blk" data-id="b1"'), 'Day view must keep completed task block visible with is-done class');
  assert.ok(renderCtx.__dayHtml.includes('class="blk is-done" data-a="blk" data-id="b2"'), 'Day view must keep cross-day completed block visible');
  assert.ok(renderCtx.__dayHtml.includes('class="blk-ck"'), 'Completed blocks must show checkmark badge');
  assert.ok(renderCtx.__dayHtml.includes('<details class="done-wrap" data-done-sec="plan" open>'), 'Day view Đã xong list must be expanded by default');
  assert.ok(renderCtx.__dayHtml.includes('Bài cũ đã xong'), 'Day view Đã xong list must include completed task scheduled on this day');
  // Completed block must be counted in occupied time so free-slot box does NOT overlap 08:15–09:15 (495..555)
  assert.ok(!renderCtx.__dayHtml.includes('data-s="495"'), 'Free slot must not overlap completed block');

  // Week view keeps completed block visible with is-done and expands rail Đã xong by default
  assert.ok(renderCtx.__wkHtml.includes('class="blk wk-blk is-done" data-a="blk" data-id="b1"'), 'Week view must keep completed task block visible with is-done class');
  assert.ok(renderCtx.__wkHtml.includes('<details class="wkc-rdone" data-done-sec="wkc" open>'), 'Week rail Đã xong list must be expanded by default');

  // Tasks view expands Đã hoàn thành by default
  assert.ok(renderCtx.__todayHtml.includes('<details class="done-wrap" data-done-sec="today" open>'), 'Tasks view Đã hoàn thành list must be expanded by default');
});

test('Deep web audit: moved-task leftover block archiving, reminders, dots, Week rail, taskDayInfo, openBlock, mobile edit, and Today CSS hierarchy', () => {
  const core = read('focus/focus-core.js');
  const views = read('focus/focus-views.js');
  const actions = read('focus/focus-actions.js');
  const dnd = read('focus/focus-dnd.js');
  const cal = read('focus/focus-calendar.js');
  const css = read('focus/focus.css');

  const store = new Map();
  const td = '2027-01-01';
  const tmr = '2027-01-02';
  const FixedDate = class extends Date {
    constructor(...a) { super(...(a.length ? a : ['2027-01-01T08:00:00'])); }
    static now() { return new Date('2027-01-01T08:00:00').getTime(); }
  };
  const ctx = {
    location: { search: '' },
    innerWidth: 1280,
    innerHeight: 800,
    document: { querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    EXT: [],
    A: {},
    dstr: () => td,
    playState: () => ({ on: false, run: false, title: '', label: 'Tập trung' }),
    pmFull: () => '',
    pmSoundSummary: () => ({ muted: false, on: false, txt: 'Tắt' }),
    ptDd: () => '',
    q12Render: () => '',
    extDay: () => '',
    title: () => 'Lịch',
    render: () => {},
    toast: () => {},
    cloudSave: () => {},
    remind: () => {},
    gSync: () => {},
    save: () => {},
    isDirty: () => false,
    FocusSound: { play: () => {} },
    window: {},
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Date: FixedDate,
    Math, JSON, Set, Map, Array, URLSearchParams, Number, String, Object, RegExp, isFinite, parseFloat, parseInt,
    P: { tid: null, run: false, mode: 'f', tot: 1500, left: 1500 }
  };

  const setTaskDueFn = actions.match(/function setTaskDue\(t,newDue\)\{[\s\S]*?\n\}/)[0];
  const openBlockFn = actions.match(/function openBlock\(id\)\{[\s\S]*?\n\}/)?.[0] || actions.match(/function openBlock\(id\)\{[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\n[^\n]*\}/)[0];
  const remFn = cal.match(/function focusBlockReminderPlan\(\)\{[\s\S]*?\n\}/)[0];

  vm.runInNewContext(`
    ${core}
    ${views}
    ${setTaskDueFn}
    ${remFn}
    day = '${td}';
    S.cfg.rm = true;
    S.lists = [{ id: 'inbox', n: 'Hộp thư', c: '#4466f2' }, { id: 'chem', n: 'Hóa', c: '#8b5cf6' }];
    S.tasks = [
      { id: 'tMove', t: 'Hóa C6 BT', l: 'chem', p: 2, due: '${td}', done: false, est: 60 },
      { id: 'tDone', t: 'Việc xong', l: 'inbox', p: 1, due: '${td}', done: true, est: 30 }
    ];
    S.blocks = [
      { id: 'bMove', tid: 'tMove', day: '${td}', s: 600, d: 60 },
      { id: 'bDone', tid: 'tDone', day: '${td}', s: 720, d: 30 },
      { id: 'bGhost', tid: 'deletedId', day: '${td}', s: 780, d: 30 }
    ];

    // Before moving: active, triggers reminder, shows in Today list, taskDayInfo = Hôm nay
    this.__beforeAct = isActiveBlock(S.blocks[0]);
    this.__beforeRem = focusBlockReminderPlan().length;
    this.__beforeInfo = taskDayInfo(S.tasks[0]).text;

    // Move task from Today to Tomorrow
    setTaskDue(S.tasks[0], '${tmr}');
    this.__afterArch = S.blocks[0].arch;
    this.__afterAct = isActiveBlock(S.blocks[0]);
    this.__afterVis = isVisibleBlock(S.blocks[0]);
    this.__afterRem = focusBlockReminderPlan().length;
    this.__afterInfo = taskDayInfo(S.tasks[0]).text;

    // Render Day Today, Day Tomorrow, Week Calendar
    wkRailOpen = true; wkRailTab = 'tasks';
    this.__todayHtml = V.planDay();
    this.__wkHtml = V.weekCal();
    day = '${tmr}';
    this.__tmrHtml = V.planDay();

    // Move task back to Today -> block reactivates cleanly
    setTaskDue(S.tasks[0], '${td}');
    this.__backArch = S.blocks[0].arch;
    this.__backAct = isActiveBlock(S.blocks[0]);
  `, ctx);

  // Before moving
  assert.equal(ctx.__beforeAct, true);
  assert.equal(ctx.__beforeRem, 1);
  assert.equal(ctx.__beforeInfo, 'Hôm nay');

  // After moving to Tomorrow
  assert.equal(ctx.__afterArch, 1, 'setTaskDue must archive leftover block on old due day');
  assert.equal(ctx.__afterAct, false, 'Archived leftover block must be inactive');
  assert.equal(ctx.__afterVis, true, 'Archived leftover block must remain visible on timeline');
  assert.equal(ctx.__afterRem, 0, 'Leftover moved block must NOT fire reminders on old day');
  assert.equal(ctx.__afterInfo, 'Ngày mai', 'taskDayInfo must report Ngày mai, not Hôm nay');

  // Today view: task gone from plan-left, block kept on plan-right, NO blue dot on T6 Today strip button
  const tdLeft = ctx.__todayHtml.slice(ctx.__todayHtml.indexOf('plan-left'), ctx.__todayHtml.indexOf('plan-right'));
  const tdRight = ctx.__todayHtml.slice(ctx.__todayHtml.indexOf('plan-right'));
  assert.ok(!tdLeft.includes('Hóa C6 BT'), 'Moved task must leave Today task list');
  assert.ok(tdRight.includes('data-id="bMove"'), 'Moved task old block must stay visible on Today timeline');
  assert.ok(/data-id="2027-01-01"[^>]*>[\s\S]*?<i class="dot off"><\/i><\/button>/.test(ctx.__todayHtml), 'Today week-strip button must NOT show a dot when all tasks moved out');

  // Tomorrow view: task appears in plan-left
  const tmrLeft = ctx.__tmrHtml.slice(ctx.__tmrHtml.indexOf('plan-left'), ctx.__tmrHtml.indexOf('plan-right'));
  assert.ok(tmrLeft.includes('Hóa C6 BT'), 'Moved task must appear in Tomorrow task list');

  // Week Calendar rail: moved task appears in Chưa xếp (dueWeekTasks) since its Tomorrow date has no active block
  const wkRail = ctx.__wkHtml.slice(ctx.__wkHtml.indexOf('class="wkc-rail"'), ctx.__wkHtml.indexOf('class="wkc-card"'));
  assert.ok(wkRail.includes('Hóa C6 BT'), 'Moved task must appear in Week rail Chưa xếp for its new day');

  // Moving back to Today clears arch flag and reactivates block
  assert.equal(ctx.__backArch, undefined);
  assert.equal(ctx.__backAct, true);

  // Dragging a block onto another day clears b.arch
  assert.ok(dnd.includes('delete d.b.arch;'), 'Dragging a block to a new day must clear b.arch');

  // openBlock guards deleted/done tasks, A.edit reveals tasks tab on mobile Day timeline
  assert.ok(openBlockFn.includes('${t&&!t.done?`') && openBlockFn.includes('${t?`'), 'openBlock must hide play for done/deleted tasks and edit for deleted tasks');
  assert.ok(actions.includes("if(!task(id))return;$('#dl').open&&$('#dl').close();if(view==='plan'&&cmode==='d'&&innerWidth<900)ptab='tasks';"), 'A.edit must guard missing task and switch ptab to tasks on mobile');

  // Today unselected CSS must not blast full blue background or bottom bar
  const wkTdRule = css.match(/\.wk > button\.td\s*\{[^}]+\}/)?.[0] || '';
  const wkcTdRule = css.match(/\.wkc-dh\.td\s*\{[^}]+\}/)?.[0] || '';
  assert.ok(!/background:/.test(wkTdRule) && !/box-shadow:/.test(wkTdRule), 'Unselected Today button in week strip must stay transparent without bottom stripe');
  assert.ok(!wkcTdRule, 'Unselected Today header in Week Calendar must not have a background wash or bottom stripe');
  assert.ok(css.includes('.wk .dot {\n  position: absolute;') && css.includes('padding: 1px 0 0;'), 'Circular badge centering and absolute week-strip dot must remain intact');
});

