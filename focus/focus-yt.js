'use strict';
/* focus-yt.js — Nhúng Playlist YouTube (IFrame Player API) tự đồng bộ với YouTube và đồng hồ tập trung.
   Lưu ý: playlist YouTube cần đặt ở chế độ Không công khai (Unlisted) hoặc Công khai (Public) mới nhúng được. */
(function initFocusYT(global) {
  const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
  const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
  const RAW_PLAYLIST_PREFIX_RE = /^(PL|UU|FL|OLAK5uy_|RD|LP|EC)[A-Za-z0-9_-]{6,60}$/;
  const YT_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
    'www.youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com'
  ]);
  const BLOCKED_LIST_IDS = new Set(['WL', 'LL', 'HL', 'LM']);

  const YT_CFG_DEF = {
    ytUrl: '',
    ytListId: '',
    ytVideoId: '',
    ytAutoFocus: true,
    ytVol: 45
  };

  function clampPct(v, fb) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function parseYoutubeInput(raw) {
    const text = String(raw ?? '').trim();
    if (!text) return { kind: 'empty', listId: '', videoId: '', canonical: '', error: '' };

    // Raw ID shortcut
    if (RAW_PLAYLIST_PREFIX_RE.test(text)) {
      return {
        kind: 'playlist',
        listId: text,
        videoId: '',
        canonical: `https://www.youtube.com/playlist?list=${text}`,
        error: ''
      };
    }
    if (VIDEO_ID_RE.test(text)) {
      return {
        kind: 'video',
        listId: '',
        videoId: text,
        canonical: `https://www.youtube.com/watch?v=${text}`,
        error: ''
      };
    }

    let u = null;
    try {
      const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
      u = new URL(withScheme);
    } catch {
      return { kind: 'invalid', listId: '', videoId: '', canonical: '', error: 'Link không hợp lệ. Hãy dán link playlist YouTube (youtube.com/playlist?list=...).' };
    }

    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return { kind: 'invalid', listId: '', videoId: '', canonical: '', error: 'Chỉ hỗ trợ link https:// từ YouTube.' };
    }
    const host = u.hostname.toLowerCase();
    if (!YT_HOSTS.has(host)) {
      return { kind: 'invalid', listId: '', videoId: '', canonical: '', error: 'Hãy dán đường dẫn từ YouTube hoặc YouTube Music.' };
    }

    const listParam = String(u.searchParams.get('list') || '').trim();
    let videoParam = String(u.searchParams.get('v') || '').trim();
    if (host.endsWith('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (!videoParam && VIDEO_ID_RE.test(seg)) videoParam = seg;
    } else if (/^\/(embed|shorts|live)\//.test(u.pathname)) {
      const seg = u.pathname.split('/')[2] || '';
      if (!videoParam && seg !== 'videoseries' && VIDEO_ID_RE.test(seg)) videoParam = seg;
    }

    if (listParam) {
      if (BLOCKED_LIST_IDS.has(listParam.toUpperCase())) {
        return {
          kind: 'invalid',
          listId: '',
          videoId: '',
          canonical: '',
          error: 'YouTube chặn nhúng danh sách Xem sau (WL) hoặc Video đã thích (LL). Hãy tạo playlist riêng và đặt Không công khai.'
        };
      }
      if (!PLAYLIST_ID_RE.test(listParam)) {
        return { kind: 'invalid', listId: '', videoId: '', canonical: '', error: 'Mã playlist YouTube không hợp lệ.' };
      }
      const validVid = VIDEO_ID_RE.test(videoParam) ? videoParam : '';
      return {
        kind: 'playlist',
        listId: listParam,
        videoId: validVid,
        canonical: `https://www.youtube.com/playlist?list=${listParam}`,
        error: ''
      };
    }

    if (VIDEO_ID_RE.test(videoParam)) {
      return {
        kind: 'video',
        listId: '',
        videoId: videoParam,
        canonical: `https://www.youtube.com/watch?v=${videoParam}`,
        error: ''
      };
    }

    return { kind: 'invalid', listId: '', videoId: '', canonical: '', error: 'Không tìm thấy mã playlist hoặc video trong link này.' };
  }

  function normYoutubeCfg(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const listId = typeof src.ytListId === 'string' && PLAYLIST_ID_RE.test(src.ytListId.trim()) ? src.ytListId.trim() : '';
    const videoId = typeof src.ytVideoId === 'string' && VIDEO_ID_RE.test(src.ytVideoId.trim()) ? src.ytVideoId.trim() : '';
    const ytUrl = listId
      ? `https://www.youtube.com/playlist?list=${listId}`
      : (videoId ? `https://www.youtube.com/watch?v=${videoId}` : '');
    return {
      ytUrl,
      ytListId: listId,
      ytVideoId: videoId,
      ytAutoFocus: src.ytAutoFocus !== undefined ? !!src.ytAutoFocus : YT_CFG_DEF.ytAutoFocus,
      ytVol: clampPct(src.ytVol, YT_CFG_DEF.ytVol)
    };
  }

  function hasYoutubeSource(cfg) {
    const c = normYoutubeCfg(cfg);
    return !!(c.ytListId || c.ytVideoId);
  }

  function shouldYoutubePlay(cfg, pomoRun, pomoMode = 'f') {
    if (!cfg || cfg.muted) return false;
    const c = normYoutubeCfg(cfg);
    if (!c.ytListId && !c.ytVideoId) return false;
    if (!c.ytAutoFocus) return false;
    if (!pomoRun || (pomoMode || 'f') !== 'f') return false;
    return c.ytVol > 0;
  }

  function mapYoutubeError(code) {
    switch (Number(code)) {
      case 2:
        return 'Mã playlist/video không hợp lệ. Hãy kiểm tra lại đường dẫn YouTube.';
      case 5:
        return 'Trình phát không giải mã được video này. Hãy bấm chuyển bài khác.';
      case 100:
        return 'Không tìm thấy playlist/video. Nếu đang để Riêng tư, hãy đổi sang Không công khai (Unlisted) trên YouTube.';
      case 101:
      case 150:
        return 'Video hoặc playlist đang chặn nhúng (hoặc ở chế độ Riêng tư). Hãy đổi playlist sang Không công khai trên YouTube.';
      default:
        return 'Không phát được lúc này. Kiểm tra kết nối mạng hoặc quyền Không công khai của playlist.';
    }
  }

  function buildPlayerConfig(rawCfg, originStr = '', videoIds = null) {
    const cfg = normYoutubeCfg(rawCfg);
    const playerVars = {
      rel: 0,
      playsinline: 1,
      enablejsapi: 1,
      fs: 1
    };
    if (originStr && /^https?:\/\//.test(originStr)) {
      playerVars.origin = originStr;
    }
    const opts = {
      host: 'https://www.youtube.com',
      width: '100%',
      height: '100%',
      playerVars
    };
    const validIds = Array.isArray(videoIds)
      ? videoIds.filter(id => typeof id === 'string' && VIDEO_ID_RE.test(id))
      : [];
    if (validIds.length === 1) {
      opts.videoId = validIds[0];
    } else if (validIds.length > 1) {
      playerVars.playlist = validIds.join(',');
    } else if (cfg.ytListId) {
      playerVars.listType = 'playlist';
      playerVars.list = cfg.ytListId;
    } else if (cfg.ytVideoId) {
      opts.videoId = cfg.ytVideoId;
    }
    return opts;
  }

  function buildFallbackEmbedUrl(rawCfg) {
    const cfg = normYoutubeCfg(rawCfg);
    if (cfg.ytListId) {
      return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(cfg.ytListId)}&playsinline=1&rel=0`;
    }
    if (cfg.ytVideoId) {
      return `https://www.youtube.com/embed/${encodeURIComponent(cfg.ytVideoId)}?playsinline=1&rel=0`;
    }
    return '';
  }

  function extractVideoIdsFromRssJson(json) {
    if (!json || typeof json !== 'object' || json.status !== 'ok') return { title: '', ids: [] };
    const title = typeof json.feed?.title === 'string' ? json.feed.title.trim() : '';
    const seen = new Set();
    const ids = [];
    const items = Array.isArray(json.items) ? json.items : [];
    for (const it of items) {
      let id = '';
      if (typeof it?.guid === 'string' && it.guid.startsWith('yt:video:')) {
        id = it.guid.slice('yt:video:'.length).trim();
      }
      if (!VIDEO_ID_RE.test(id) && typeof it?.link === 'string') {
        const parsed = parseYoutubeInput(it.link);
        if (parsed.videoId) id = parsed.videoId;
      }
      if (VIDEO_ID_RE.test(id) && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
        if (ids.length >= 100) break;
      }
    }
    return { title, ids };
  }

  // Runtime player state
  let apiLoading = null;
  let player = null;
  let playerReady = false;
  let loadedSig = '';
  let resolvedSig = '';
  let resolvedIds = [];
  let resolvedTitle = '';
  let resolvedSkipped = 0;
  let resolveAttemptedSig = '';
  let resolvingActive = false;
  let autoSkipCount = 0;
  let mountToken = 0;
  let fallbackActive = false;
  let dockOpen = false;
  let dockMin = false;
  let ytPlaying = false;
  let ytBuffering = false;
  let ytTitle = '';
  let ytIndex = 0;
  let ytCount = 0;
  let ytShuffle = false;
  let ytLoop = true;
  let ytError = '';
  let lastAutoWant = false;
  let manualOverridePlay = false;

  const escFn = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const icFn = (k, c = '') => (typeof ic === 'function' ? ic(k, c) : '');

  function currentCfg() {
    const base = typeof S !== 'undefined' && S?.cfg ? S.cfg : {};
    return {
      ...base,
      ...normYoutubeCfg(base)
    };
  }

  function currentSig(cfg = currentCfg()) {
    if (cfg.ytListId) return `pl:${cfg.ytListId}`;
    if (cfg.ytVideoId) return `v:${cfg.ytVideoId}`;
    return '';
  }

  function externalUrl(cfg = currentCfg()) {
    if (cfg.ytListId) return `https://www.youtube.com/playlist?list=${cfg.ytListId}`;
    if (cfg.ytVideoId) return `https://www.youtube.com/watch?v=${cfg.ytVideoId}`;
    return 'https://www.youtube.com/';
  }

  function persistVol() {
    if (typeof saveLocalAudioVols === 'function') saveLocalAudioVols();
    else if (typeof safeStorageSet === 'function' && typeof KEY !== 'undefined' && typeof S !== 'undefined') {
      safeStorageSet(KEY, JSON.stringify(S));
    }
  }

  function ensureApi() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return Promise.resolve(false);
    if (window.YT && typeof window.YT.Player === 'function') return Promise.resolve(true);
    if (apiLoading) return apiLoading;
    apiLoading = new Promise(resolve => {
      const prev = window.onYouTubeIframeAPIReady;
      const done = ok => resolve(!!ok);
      const timer = setTimeout(() => {
        if (window.YT && typeof window.YT.Player === 'function') done(true);
        else { apiLoading = null; done(false); }
      }, 12000);
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        if (typeof prev === 'function') { try { prev(); } catch (_) {} }
        done(true);
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        s.onerror = () => { clearTimeout(timer); apiLoading = null; done(false); };
        document.head.appendChild(s);
      }
    });
    return apiLoading;
  }

  function ensureDock() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('yt-dock');
    if (el) return el;
    el = document.createElement('aside');
    el.id = 'yt-dock';
    el.className = 'yt-dock';
    el.setAttribute('aria-label', 'Trình phát Playlist YouTube');
    el.hidden = true;
    el.innerHTML = `
      <div class="yt-hd">
        <div class="yt-hd-l">
          <span class="yt-badge" aria-hidden="true"><span class="yt-eq"><i></i><i></i><i></i></span></span>
          <div class="yt-meta">
            <b class="yt-title">Playlist YouTube</b>
            <small class="yt-sub">Tự đồng bộ từ YouTube</small>
          </div>
        </div>
        <div class="yt-hd-r">
          <a class="yt-ib yt-ext" href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" title="Mở trên YouTube" aria-label="Mở trên YouTube">${icFn('externalLink') || '↗'}</a>
          <button type="button" class="yt-ib" data-yt="min" title="Thu gọn" aria-label="Thu gọn">${icFn('chevronDown') || '–'}</button>
          <button type="button" class="yt-ib" data-yt="hide" title="Ẩn trình phát" aria-label="Ẩn trình phát">${icFn('x') || '×'}</button>
        </div>
      </div>
      <div class="yt-stage">
        <div id="yt-frame-slot"></div>
        <div class="yt-err" hidden></div>
      </div>
      <div class="yt-ctl">
        <div class="yt-tr">
          <button type="button" class="yt-cb" data-yt="prev" title="Bài trước" aria-label="Bài trước">${icFn('skipBack') || '⏮'}</button>
          <button type="button" class="yt-cb yt-pp" data-yt="toggle" title="Phát / Tạm dừng" aria-label="Phát hoặc tạm dừng">${icFn('play') || '▶'}</button>
          <button type="button" class="yt-cb" data-yt="next" title="Bài tiếp" aria-label="Bài tiếp">${icFn('skip') || '⏭'}</button>
          <span class="yt-sp"></span>
          <button type="button" class="yt-cb sm" data-yt="shuffle" title="Trộn bài" aria-label="Trộn bài">${icFn('shuffle') || '🔀'}</button>
          <button type="button" class="yt-cb sm" data-yt="loop" title="Lặp playlist" aria-label="Lặp playlist">${icFn('repeat') || '↻'}</button>
          <button type="button" class="yt-cb sm" data-yt="edit" title="Đổi link playlist" aria-label="Đổi link playlist">${icFn('settings') || '⚙'}</button>
        </div>
        <label class="gr vol yt-vol">
          <span><b>Âm lượng YouTube</b><small class="vol-v yt-vol-v">45%</small></span>
          <input type="range" class="vol-r yt-vol-r" data-vol="yt" min="0" max="100" step="5" value="45" style="--p:45%">
        </label>
      </div>`;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-yt]');
      if (!b) return;
      const act = b.dataset.yt;
      if (act === 'min') toggleMinimize();
      else if (act === 'hide') hidePanel();
      else if (act === 'prev') prev();
      else if (act === 'next') next();
      else if (act === 'toggle') togglePlay();
      else if (act === 'shuffle') toggleShuffle();
      else if (act === 'loop') toggleLoop();
      else if (act === 'edit') openModal();
    });
    document.body.appendChild(el);
    return el;
  }

  function refreshMeta() {
    if (!player || !playerReady) return;
    try {
      const data = typeof player.getVideoData === 'function' ? player.getVideoData() : null;
      if (data && data.title) ytTitle = String(data.title);
      if (typeof player.getPlaylistIndex === 'function') {
        const idx = player.getPlaylistIndex();
        if (Number.isInteger(idx) && idx >= 0) ytIndex = idx;
      }
      if (typeof player.getPlaylist === 'function') {
        const pl = player.getPlaylist();
        if (Array.isArray(pl)) ytCount = pl.length;
      }
    } catch (_) {}
  }

  function summaryText() {
    const cfg = currentCfg();
    if (!hasYoutubeSource(cfg)) return { on: false, playing: false, txt: 'Chưa thêm link' };
    if (cfg.muted) return { on: false, playing: false, txt: 'Tắt tiếng' };
    if (ytError) return { on: false, playing: false, txt: 'Bị chặn nhúng' };
    if (ytPlaying) {
      const pos = ytCount > 0 ? ` ${ytIndex + 1}/${ytCount}` : '';
      return { on: true, playing: true, txt: `Đang phát${pos}` };
    }
    if (cfg.ytAutoFocus) {
      return { on: true, playing: false, txt: ytCount > 0 ? `${ytIndex + 1}/${ytCount} · Chờ` : 'Chờ tập trung' };
    }
    return { on: true, playing: false, txt: cfg.ytListId ? 'Sẵn sàng' : 'Video sẵn sàng' };
  }

  function syncUi() {
    if (typeof document === 'undefined') return;
    const cfg = currentCfg();
    const hasSrc = hasYoutubeSource(cfg);
    const el = document.getElementById('yt-dock');
    if (el) {
      const show = hasSrc && dockOpen;
      el.hidden = !show;
      el.classList.toggle('is-min', dockMin);
      el.classList.toggle('is-playing', ytPlaying);
      el.classList.toggle('is-err', !!ytError);

      const titleEl = el.querySelector('.yt-title');
      if (titleEl) titleEl.textContent = ytTitle || resolvedTitle || (cfg.ytListId ? 'Playlist YouTube' : 'Video YouTube');

      const subEl = el.querySelector('.yt-sub');
      if (subEl) {
        const skipNote = resolvedSkipped > 0 ? ` · bỏ ${resolvedSkipped} bài chặn` : '';
        if (resolvingActive) subEl.textContent = 'Đang đồng bộ danh sách bài…';
        else if (ytError) subEl.textContent = 'Lỗi nhúng · xem bên dưới';
        else if (fallbackActive) subEl.textContent = 'Nhúng trực tiếp · điều khiển trong video';
        else if (ytPlaying) subEl.textContent = `${ytCount > 0 ? `Bài ${ytIndex + 1}/${ytCount} · ` : ''}Đang phát${skipNote}`;
        else if (ytBuffering) subEl.textContent = 'Đang tải…';
        else if (cfg.ytAutoFocus) subEl.textContent = `${ytCount > 0 ? `Bài ${ytIndex + 1}/${ytCount} · ` : ''}Tự bật khi tập trung${skipNote}`;
        else subEl.textContent = `${ytCount > 0 ? `${ytCount} bài · ` : ''}Tự đồng bộ từ YouTube${skipNote}`;
      }

      const extA = el.querySelector('.yt-ext');
      if (extA) extA.href = externalUrl(cfg);

      const minBtn = el.querySelector('[data-yt="min"]');
      if (minBtn) {
        minBtn.innerHTML = icFn(dockMin ? 'maximize' : 'chevronDown') || (dockMin ? '□' : '–');
        minBtn.title = dockMin ? 'Mở rộng' : 'Thu gọn';
        minBtn.setAttribute('aria-label', dockMin ? 'Mở rộng' : 'Thu gọn');
      }

      const ppBtn = el.querySelector('[data-yt="toggle"]');
      if (ppBtn) {
        ppBtn.innerHTML = icFn(ytPlaying ? 'pause' : 'play') || (ytPlaying ? '❚❚' : '▶');
        ppBtn.disabled = fallbackActive;
      }

      const shBtn = el.querySelector('[data-yt="shuffle"]');
      if (shBtn) {
        shBtn.classList.toggle('on', !fallbackActive && ytShuffle);
        shBtn.setAttribute('aria-pressed', String(!fallbackActive && ytShuffle));
      }
      const lpBtn = el.querySelector('[data-yt="loop"]');
      if (lpBtn) {
        lpBtn.classList.toggle('on', !fallbackActive && ytLoop);
        lpBtn.setAttribute('aria-pressed', String(!fallbackActive && ytLoop));
      }

      const isPl = !!cfg.ytListId;
      ['prev', 'next', 'shuffle', 'loop'].forEach(k => {
        const b = el.querySelector(`[data-yt="${k}"]`);
        if (b) b.disabled = fallbackActive || !isPl;
      });

      const errEl = el.querySelector('.yt-err');
      if (errEl) {
        errEl.hidden = !ytError;
        if (ytError) {
          const nextAct = cfg.ytListId && ytCount > 1
            ? `<button type="button" class="yt-err-b" data-yt="next">Bài tiếp</button>`
            : '';
          errEl.innerHTML = `${icFn('alert')}<span>${escFn(ytError)}</span><div class="yt-err-acts">${nextAct}<a class="yt-err-b" href="${escFn(externalUrl(cfg))}" target="_blank" rel="noopener noreferrer">Mở YouTube</a><button type="button" class="yt-err-b" data-yt="edit">Đổi link</button></div>`;
        }
      }

      const vol = cfg.muted ? 0 : cfg.ytVol;
      const volInp = el.querySelector('.yt-vol-r');
      const volLbl = el.querySelector('.yt-vol-v');
      if (volInp) {
        volInp.value = String(cfg.ytVol);
        volInp.style.setProperty('--p', `${cfg.ytVol}%`);
        volInp.disabled = fallbackActive;
      }
      if (volLbl) volLbl.textContent = fallbackActive ? 'Trong video' : (cfg.muted ? 'Tắt tiếng' : `${vol}%`);
    }

    // Update integrated YouTube row inside Tiếng nền tập trung (popover, settings grid, guide bubble & Pomodoro Studio summary)
    const sum = summaryText();
    const hasSrcNow = hasYoutubeSource(cfg);
    document.querySelectorAll('.snd-pop-amb-yt').forEach(elY => {
      elY.classList.toggle('on', sum.on);
      elY.classList.toggle('playing', sum.playing);
    });
    document.querySelectorAll('.snd-amb-yt').forEach(elY => {
      elY.classList.toggle('on', hasSrcNow);
    });
    document.querySelectorAll('.snd-guide-yt').forEach(elY => {
      elY.classList.toggle('cur', hasSrcNow || sum.playing);
    });
    document.querySelectorAll('.snd-yt-val').forEach(elV => {
      elV.textContent = sum.txt;
    });
    if (typeof pmSoundSummary === 'function') {
      const pSum = pmSoundSummary();
      document.querySelectorAll('.pm-snd-row').forEach(row => {
        row.classList.toggle('muted', !!pSum.muted);
        row.classList.toggle('on', !pSum.muted && !!pSum.on);
        const span = row.querySelector('.pm-snd-v > span');
        if (span) span.textContent = pSum.txt;
      });
    }
  }

  function applyPlayerVolume() {
    if (!player || !playerReady) return;
    const cfg = currentCfg();
    try {
      if (cfg.muted || cfg.ytVol <= 0) {
        if (typeof player.mute === 'function') player.mute();
      } else {
        if (typeof player.unMute === 'function') player.unMute();
        if (typeof player.setVolume === 'function') player.setVolume(cfg.ytVol);
      }
    } catch (_) {}
  }

  function destroyPlayer() {
    try { player?.destroy?.(); } catch (_) {}
    player = null;
    playerReady = false;
    loadedSig = '';
    fallbackActive = false;
    ytPlaying = false;
    ytBuffering = false;
    ytTitle = '';
    ytIndex = 0;
    ytCount = 0;
    ytError = '';
    const slot = typeof document !== 'undefined' ? document.getElementById('yt-frame-slot') : null;
    if (slot) {
      if (slot.tagName === 'IFRAME') {
        const div = document.createElement('div');
        div.id = 'yt-frame-slot';
        slot.replaceWith(div);
      } else {
        slot.innerHTML = '';
      }
    }
  }

  function mountFallbackIframe(dock, cfg, sig) {
    const url = buildFallbackEmbedUrl(cfg);
    if (!url || !dock) return false;
    const stage = dock.querySelector('.yt-stage');
    if (!stage) return false;
    destroyPlayer();
    const oldSlot = document.getElementById('yt-frame-slot');
    const iframe = document.createElement('iframe');
    iframe.id = 'yt-frame-slot';
    iframe.src = url;
    iframe.width = '100%';
    iframe.height = '100%';
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.title = cfg.ytListId ? 'Playlist YouTube' : 'Video YouTube';
    if (oldSlot) oldSlot.replaceWith(iframe);
    else stage.prepend(iframe);
    loadedSig = sig;
    fallbackActive = true;
    ytError = '';
    syncUi();
    return true;
  }

  async function fetchPlaylistViaApi(listId) {
    try {
      const r = await fetch(`/api/yt-playlist?list=${encodeURIComponent(listId)}`);
      if (!r.ok) return null;
      const ct = r.headers?.get?.('content-type') || '';
      if (ct && !ct.includes('json')) return null;
      const data = await r.json();
      const validIds = Array.isArray(data?.videoIds)
        ? data.videoIds.filter(id => typeof id === 'string' && VIDEO_ID_RE.test(id))
        : [];
      if (!validIds.length) return null;
      return {
        title: typeof data.title === 'string' ? data.title.trim() : '',
        videoIds: validIds,
        skippedCount: Number(data.skippedCount) || 0
      };
    } catch {
      return null;
    }
  }

  async function isVideoEmbeddableClient(videoId) {
    if (!VIDEO_ID_RE.test(videoId)) return false;
    try {
      const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
      const opts = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? { signal: AbortSignal.timeout(4500) }
        : undefined;
      const r = await fetch(url, opts);
      return r.ok;
    } catch {
      return true;
    }
  }

  async function fetchPlaylistViaClientRss(listId) {
    try {
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(listId)}`;
      const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
      const opts = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? { signal: AbortSignal.timeout(7000) }
        : undefined;
      const r = await fetch(apiUrl, opts);
      if (!r.ok) return null;
      const json = await r.json();
      const { title, ids } = extractVideoIdsFromRssJson(json);
      if (!ids.length) return null;
      const checks = await Promise.all(ids.map(id => isVideoEmbeddableClient(id)));
      const playable = ids.filter((_, idx) => checks[idx]);
      if (!playable.length) return null;
      return {
        title,
        videoIds: playable,
        skippedCount: ids.length - playable.length
      };
    } catch {
      return null;
    }
  }

  async function tryResolveAndMountPlaylist(cfg, sig, autoPlayAfterLoad) {
    if (!cfg.ytListId || typeof fetch !== 'function') return false;
    if (resolveAttemptedSig === sig) return false;
    resolveAttemptedSig = sig;
    resolvingActive = true;
    ytError = '';
    syncUi();
    try {
      // 1) Same-origin Express route when available (handles up to 100 videos)
      // 2) Pure client-side RSS + YouTube oEmbed fallback for static hosts (GitHub Pages / Desktop app)
      const resolvedData =
        (await fetchPlaylistViaApi(cfg.ytListId)) ||
        (await fetchPlaylistViaClientRss(cfg.ytListId));
      if (!resolvedData || currentSig(currentCfg()) !== sig) {
        resolvingActive = false;
        return false;
      }
      resolvedSig = sig;
      resolvedIds = resolvedData.videoIds;
      resolvedTitle = resolvedData.title;
      resolvedSkipped = resolvedData.skippedCount;
      autoSkipCount = 0;
      resolvingActive = false;
      destroyPlayer();
      return await mountOrLoad(autoPlayAfterLoad);
    } catch (err) {
      console.warn('[FocusYT] playlist resolver failed:', err);
      resolvingActive = false;
      return false;
    }
  }

  async function mountOrLoad(autoPlayAfterLoad = false) {
    const cfg = currentCfg();
    const sig = currentSig(cfg);
    if (!sig) {
      mountToken++;
      resolvedSig = '';
      resolvedIds = [];
      resolvedTitle = '';
      resolvedSkipped = 0;
      resolveAttemptedSig = '';
      resolvingActive = false;
      autoSkipCount = 0;
      destroyPlayer();
      syncUi();
      return false;
    }
    const dock = ensureDock();
    if (!dock) return false;
    dockOpen = true;
    syncUi();

    if (player && playerReady && loadedSig === sig) {
      applyPlayerVolume();
      if (autoPlayAfterLoad) {
        try { player.playVideo(); } catch (_) {}
      }
      return true;
    }
    if (fallbackActive && loadedSig === sig) return true;

    const myToken = ++mountToken;
    const ok = await ensureApi();
    if (myToken !== mountToken) return false;
    if (!ok || !window.YT || typeof window.YT.Player !== 'function') {
      return mountFallbackIframe(dock, cfg, sig);
    }

    ytError = '';
    if (player && playerReady && loadedSig !== sig) {
      loadedSig = sig;
      resolvedSig = '';
      resolvedIds = [];
      resolvedTitle = '';
      resolvedSkipped = 0;
      resolveAttemptedSig = '';
      autoSkipCount = 0;
      ytTitle = '';
      ytIndex = 0;
      ytCount = 0;
      try {
        if (cfg.ytListId) {
          const plObj = { listType: 'playlist', list: cfg.ytListId, index: 0 };
          if (autoPlayAfterLoad) player.loadPlaylist(plObj);
          else player.cuePlaylist(plObj);
        } else if (cfg.ytVideoId) {
          if (autoPlayAfterLoad) player.loadVideoById(cfg.ytVideoId);
          else player.cueVideoById(cfg.ytVideoId);
        }
        applyPlayerVolume();
        syncUi();
        return true;
      } catch (err) {
        console.warn('[FocusYT] switch source failed, remounting:', err);
        destroyPlayer();
      }
    }

    // Ensure clean <div> slot before mounting a fresh YT.Player instance
    if (player || fallbackActive || document.getElementById('yt-frame-slot')?.tagName === 'IFRAME') {
      destroyPlayer();
    }
    const stage = dock.querySelector('.yt-stage');
    if (stage && !document.getElementById('yt-frame-slot')) {
      const div = document.createElement('div');
      div.id = 'yt-frame-slot';
      stage.prepend(div);
    }

    const useResolved = resolvedSig === sig && resolvedIds.length > 0 ? resolvedIds : null;
    const originStr = typeof location !== 'undefined' ? location.origin : '';
    const pConfig = buildPlayerConfig(cfg, originStr, useResolved);
    if (useResolved) ytCount = useResolved.length;
    pConfig.events = {
      onReady: () => {
        if (myToken !== mountToken) return;
        playerReady = true;
        fallbackActive = false;
        ytError = '';
        try { player.setLoop(ytLoop); } catch (_) {}
        try { player.setShuffle(ytShuffle); } catch (_) {}
        applyPlayerVolume();
        refreshMeta();
        if (useResolved && ytCount === 0) ytCount = useResolved.length;
        let vdata = null;
        try { vdata = typeof player.getVideoData === 'function' ? player.getVideoData() : null; } catch (_) {}
        if (vdata && vdata.isPlayable === false && (vdata.errorCode === 'auth' || (!vdata.title && ytCount === 0))) {
          if (cfg.ytListId && !useResolved && resolveAttemptedSig !== sig) {
            void tryResolveAndMountPlaylist(cfg, sig, autoPlayAfterLoad).then(resolved => {
              if (!resolved && myToken === mountToken) {
                ytError = mapYoutubeError(150);
                syncUi();
              }
            });
            return;
          }
          ytError = mapYoutubeError(150);
          syncUi();
          return;
        }
        const wantNow = shouldYoutubePlay(
          currentCfg(),
          typeof P !== 'undefined' && !!P?.run,
          typeof P !== 'undefined' && P?.mode ? P.mode : 'f'
        );
        if (autoPlayAfterLoad || wantNow || manualOverridePlay) {
          try { player.playVideo(); } catch (_) {}
        }
        syncUi();
      },
      onStateChange: ev => {
        if (myToken !== mountToken) return;
        const st = ev?.data;
        // 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING, 0 = ENDED
        ytPlaying = st === 1;
        ytBuffering = st === 3;
        if (st === 1) {
          ytError = '';
          autoSkipCount = 0;
        }
        refreshMeta();
        syncUi();
      },
      onError: ev => {
        if (myToken !== mountToken) return;
        const code = Number(ev?.data);
        ytPlaying = false;
        ytBuffering = false;
        if (cfg.ytListId && !useResolved && resolveAttemptedSig !== sig && (code === 100 || code === 101 || code === 150)) {
          void tryResolveAndMountPlaylist(cfg, sig, autoPlayAfterLoad).then(resolved => {
            if (!resolved && myToken === mountToken) {
              ytError = mapYoutubeError(code);
              syncUi();
            }
          });
          return;
        }
        if (useResolved && useResolved.length > 1 && autoSkipCount < Math.min(useResolved.length - 1, 5) && (code === 100 || code === 101 || code === 150 || code === 5)) {
          autoSkipCount++;
          try { player.nextVideo(); } catch (_) {}
          return;
        }
        ytError = mapYoutubeError(code);
        syncUi();
      }
    };

    loadedSig = sig;
    try {
      player = new window.YT.Player('yt-frame-slot', pConfig);
    } catch (err) {
      console.warn('[FocusYT] YT.Player init failed, falling back to direct embed:', err);
      if (mountFallbackIframe(dock, cfg, sig)) return true;
      destroyPlayer();
      ytError = 'Không khởi tạo được trình phát YouTube.';
      syncUi();
      return false;
    }
    syncUi();
    return true;
  }

  function syncWithTimer() {
    const cfg = currentCfg();
    const pomoRun = typeof P !== 'undefined' && !!P?.run;
    const pomoMode = typeof P !== 'undefined' && P?.mode ? P.mode : 'f';
    const want = shouldYoutubePlay(cfg, pomoRun, pomoMode);

    if (!hasYoutubeSource(cfg)) {
      if (player) destroyPlayer();
      dockOpen = false;
      lastAutoWant = false;
      manualOverridePlay = false;
      syncUi();
      return false;
    }

    if (want) {
      manualOverridePlay = false;
      if (!lastAutoWant) {
        dockOpen = true;
        mountOrLoad(true);
      } else if (player && playerReady) {
        applyPlayerVolume();
        if (!ytPlaying) {
          try { player.playVideo(); } catch (_) {}
        }
      }
      lastAutoWant = true;
      syncUi();
      return true;
    }

    // Focus timer stopped/paused, switched to break, or muted
    if (lastAutoWant || cfg.muted || (!pomoRun && playerReady && ytPlaying && !manualOverridePlay) || (pomoMode === 'b' && cfg.ytAutoFocus)) {
      manualOverridePlay = false;
      if (player && playerReady) {
        applyPlayerVolume();
        try { player.pauseVideo(); } catch (_) {}
      }
    } else if (player && playerReady) {
      applyPlayerVolume();
    }
    lastAutoWant = false;
    syncUi();
    return false;
  }

  function setSource(rawUrl, opts = {}) {
    const parsed = parseYoutubeInput(rawUrl);
    if (parsed.kind === 'invalid') return { ok: false, error: parsed.error };
    if (parsed.kind === 'empty') {
      clearSource();
      return { ok: true, cleared: true };
    }
    if (typeof S !== 'undefined' && S?.cfg) {
      S.cfg.ytUrl = parsed.canonical;
      S.cfg.ytListId = parsed.listId;
      S.cfg.ytVideoId = parsed.videoId;
      if (opts.autoFocus !== undefined) S.cfg.ytAutoFocus = !!opts.autoFocus;
      if (typeof save === 'function') save(1);
    }
    ytError = '';
    resolvedSig = '';
    resolvedIds = [];
    resolvedTitle = '';
    resolvedSkipped = 0;
    resolveAttemptedSig = '';
    resolvingActive = false;
    autoSkipCount = 0;
    dockOpen = true;
    dockMin = false;
    const autoNow = shouldYoutubePlay(
      currentCfg(),
      typeof P !== 'undefined' && !!P?.run,
      typeof P !== 'undefined' && P?.mode ? P.mode : 'f'
    );
    if (opts.playNow && !autoNow) manualOverridePlay = true;
    void mountOrLoad(autoNow || !!opts.playNow);
    syncUi();
    return { ok: true, parsed };
  }

  function clearSource() {
    if (typeof S !== 'undefined' && S?.cfg) {
      S.cfg.ytUrl = '';
      S.cfg.ytListId = '';
      S.cfg.ytVideoId = '';
      if (typeof save === 'function') save(1);
    }
    dockOpen = false;
    dockMin = false;
    lastAutoWant = false;
    manualOverridePlay = false;
    resolvedSig = '';
    resolvedIds = [];
    resolvedTitle = '';
    resolvedSkipped = 0;
    resolveAttemptedSig = '';
    resolvingActive = false;
    autoSkipCount = 0;
    destroyPlayer();
    syncUi();
  }

  function togglePlay() {
    const cfg = currentCfg();
    if (!hasYoutubeSource(cfg)) return openModal();
    if (!player || !playerReady) {
      manualOverridePlay = true;
      void mountOrLoad(true);
      return;
    }
    try {
      if (ytPlaying) {
        manualOverridePlay = false;
        player.pauseVideo();
      } else {
        const pomoFocusRun = typeof P !== 'undefined' && !!P?.run && (P.mode || 'f') === 'f';
        manualOverridePlay = !pomoFocusRun;
        applyPlayerVolume();
        player.playVideo();
      }
    } catch (_) {}
  }

  function prev() {
    if (!player || !playerReady) return;
    try { player.previousVideo(); } catch (_) {}
  }
  function next() {
    if (!player || !playerReady) return;
    try { player.nextVideo(); } catch (_) {}
  }
  function toggleShuffle() {
    ytShuffle = !ytShuffle;
    if (player && playerReady) {
      try { player.setShuffle(ytShuffle); } catch (_) {}
    }
    syncUi();
  }
  function toggleLoop() {
    ytLoop = !ytLoop;
    if (player && playerReady) {
      try { player.setLoop(ytLoop); } catch (_) {}
    }
    syncUi();
  }

  function setVolume(pct) {
    const v = clampPct(pct, YT_CFG_DEF.ytVol);
    if (typeof S !== 'undefined' && S?.cfg) S.cfg.ytVol = v;
    applyPlayerVolume();
    persistVol();
    syncUi();
  }

  function openPanel() {
    const cfg = currentCfg();
    if (!hasYoutubeSource(cfg)) {
      void openModal();
      return;
    }
    dockOpen = true;
    dockMin = false;
    void mountOrLoad(false);
    syncUi();
  }

  function hidePanel() {
    dockOpen = false;
    syncUi();
  }

  function toggleMinimize() {
    dockMin = !dockMin;
    syncUi();
  }

  async function openModal() {
    if (typeof uiDialog !== 'function') return;
    const cfg = currentCfg();
    const hasSrc = hasYoutubeSource(cfg);
    const res = await uiDialog({
      icon: 'music',
      title: hasSrc ? 'Playlist YouTube' : 'Thêm playlist YouTube',
      msg: 'Dán link playlist (để chế độ Không công khai hoặc Công khai). Mỗi lần bạn thêm/xóa bài bên YouTube, app tự cập nhật theo.',
      fields: [
        {
          name: 'url',
          label: 'Link playlist hoặc video YouTube',
          type: 'url',
          value: cfg.ytUrl || '',
          ph: 'https://www.youtube.com/playlist?list=PL...'
        }
      ],
      ok: hasSrc ? 'Lưu & mở trình phát' : 'Kết nối playlist',
      cancel: 'Hủy',
      extra: hasSrc ? 'Gỡ playlist' : ''
    });
    if (!res) return;
    if (res.__x) {
      clearSource();
      if (typeof toast === 'function') toast('Đã gỡ playlist YouTube', 'info');
      return;
    }
    const r = setSource(res.url || '');
    if (!r.ok) {
      if (typeof toast === 'function') toast(r.error, 'warn', 4600);
      return;
    }
    if (r.cleared) {
      if (typeof toast === 'function') toast('Đã gỡ playlist YouTube', 'info');
    } else if (typeof toast === 'function') {
      toast(
        r.parsed.kind === 'playlist'
          ? 'Đã kết nối playlist YouTube (tự đồng bộ khi sửa trên YouTube)'
          : 'Đã kết nối video YouTube',
        'ok',
        3800
      );
    }
  }

  global.FocusYT = {
    DEF: YT_CFG_DEF,
    parseYoutubeInput,
    normYoutubeCfg,
    hasYoutubeSource,
    shouldYoutubePlay,
    mapYoutubeError,
    buildPlayerConfig,
    buildFallbackEmbedUrl,
    extractVideoIdsFromRssJson,
    summaryText,
    syncWithTimer,
    setSource,
    clearSource,
    togglePlay,
    prev,
    next,
    toggleShuffle,
    toggleLoop,
    setVolume,
    openPanel,
    hidePanel,
    toggleMinimize,
    openModal,
    syncUi,
    isOpen: () => dockOpen,
    isPlaying: () => ytPlaying
  };
})(typeof window !== 'undefined' ? window : globalThis);
