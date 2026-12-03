const motionStorageKey = 'barberherman-reduce-motion';
const stageSources = {
  desktop: {
    video: '/assets/hero-desktop-v2.mp4?v=20260815-perf1',
    poster: '/assets/hero.jpg?v=20261013-poster',
  },
  mobile: {
    video: '/assets/hero-mobile.mp4?v=20260815-perf1',
    poster: '/assets/hero-mobile.jpg?v=20261013-poster',
  },
};

export function createMotionPreference() {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const preview = new URLSearchParams(location.search).get('qa-motion');
  let saved = false;

  function readPreference() {
    try {
      saved = localStorage.getItem(motionStorageKey) === 'true';
    } catch { /* Keep the preference already in use for this page. */ }
  }
  readPreference();

  const isReduced = () => preview === 'reduce' || (preview !== 'full' && (system.matches || saved));

  function toggle() {
    if (system.matches) return null;
    saved = !saved;
    try {
      if (saved) localStorage.setItem(motionStorageKey, 'true');
      else localStorage.removeItem(motionStorageKey);
    } catch { /* The preference still applies for this page. */ }
    return saved;
  }

  function syncControl(button, t) {
    const reduced = isReduced();
    document.documentElement.dataset.reduceMotion = String(reduced);
    if (!button) return;
    button.setAttribute('aria-pressed', String(reduced));
    button.setAttribute('aria-disabled', String(system.matches));
    if (t) {
      const label = system.matches ? t('Движение уменьшено в настройках системы')
        : reduced ? t('Включить движение') : t('Уменьшить движение');
      button.title = label;
      button.setAttribute('aria-label', label);
    }
  }

  function watch(onChange) {
    system.addEventListener('change', onChange);
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      readPreference();
      onChange();
    });
  }

  return { isReduced, toggle, syncControl, watch };
}

export function createStageVideo({ mobileQuery, prefersReducedMotion }) {
  const stage = document.querySelector('.stage');
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const phases = new Map([['start', .02], ['middle', .5], ['end', .96]]);
  const phase = phases.get(params.get('hero-phase'));
  const loadMode = params.get('qa-video-load');
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  let ready = loadMode === 'ready' || Boolean(phase);
  let scheduled = false;
  const pendingPhases = new WeakSet();

  const videos = Object.entries(stageSources).map(([kind, source]) => {
    const video = document.createElement('video');
    video.className = `stage-video stage-video--${kind}`;
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = phase ? 'auto' : 'none';
    video.poster = source.poster;
    video.tabIndex = -1;
    video.setAttribute('aria-hidden', 'true');
    return { kind, video, source: source.video };
  });
  stage.prepend(...videos.map(({ video }) => video));

  function canLoad() {
    return !prefersReducedMotion() && connection?.saveData !== true
      && !['slow-2g', '2g'].includes(connection?.effectiveType);
  }

  function sync() {
    const allowed = canLoad();
    const activeKind = mobileQuery.matches ? 'mobile' : 'desktop';
    root.dataset.saveData = String(connection?.saveData === true);
    root.dataset.videoLoad = !allowed ? 'blocked' : ready ? 'ready' : 'pending';

    for (const { kind, video, source } of videos) {
      if (kind !== activeKind || !allowed || !ready) {
        if (video.hasAttribute('src')) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
        continue;
      }

      if (!video.hasAttribute('src')) video.src = source;
      if (phase) lockPhase(video);
      else if (document.hidden) video.pause();
      else video.play().catch(() => {});
    }
  }

  function lockPhase(video) {
    const seek = () => {
      pendingPhases.delete(video);
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      video.pause();
      video.currentTime = Math.min(video.duration - .05, video.duration * phase);
    };
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) seek();
    else if (!pendingPhases.has(video)) {
      pendingPhases.add(video);
      video.addEventListener('loadeddata', seek, { once: true });
    }
  }

  function activateStageVideoLoad() {
    scheduled = false;
    if (!document.hidden && canLoad()) ready = true;
    sync();
  }

  function refresh() {
    sync();
    if (ready || scheduled || loadMode === 'manual' || document.hidden || !canLoad()) return;
    scheduled = true;

    const scheduleWhenIdle = () => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(activateStageVideoLoad, { timeout: 4000 });
      } else {
        window.setTimeout(activateStageVideoLoad, 1500);
      }
    };
    if (document.readyState === 'complete') scheduleWhenIdle();
    else window.addEventListener('load', scheduleWhenIdle, { once: true });
  }

  mobileQuery.addEventListener('change', sync);
  document.addEventListener('visibilitychange', refresh);
  connection?.addEventListener?.('change', refresh);

  return { refresh };
}
