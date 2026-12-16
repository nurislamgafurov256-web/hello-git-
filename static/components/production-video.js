import { motionMedia } from '../utils/media.js';

export function productionVideo() {
  return `<div class="video-box production-video">
    <video autoplay muted loop playsinline preload="metadata" poster="/static/video/production_poster.jpg" aria-label="Видео с производства: рулоны металла, линия, обработка и готовые панели. Без звука.">
    </video>
    <template><source src="/static/video/production_loop.webm" type="video/webm"><source src="/static/video/production_loop.mp4" type="video/mp4"></template>
    <button class="b-pause production-pause" type="button" aria-label="Воспроизвести видео" aria-pressed="false">▶ Смотреть</button>
    <p class="production-status" role="status" hidden>Видео недоступно. Попробуйте обновить страницу позже.</p>
  </div>`;
}

export function mountProductionVideo(root) {
  const host = root.querySelector('.production-video');
  if (!host) return () => {};
  const video = host.querySelector('video');
  const button = host.querySelector('button');
  const sources = [];
  const events = new AbortController();
  const options = { signal: events.signal };
  let visible = false;
  let wanted = !motionMedia.matches;
  let loaded = false;
  let failed = false;
  let attempt = 0;
  let observer;
  video.muted = true;
  video.autoplay = !motionMedia.matches;

  function updateButton() {
    const playing = !video.paused && !video.ended && !failed;
    button.textContent = failed ? 'Видео недоступно' : playing ? 'Ⅱ Пауза' : '▶ Смотреть';
    button.setAttribute(
      'aria-label',
      failed ? 'Видео недоступно' : playing ? 'Приостановить видео' : 'Воспроизвести видео',
    );
    button.setAttribute('aria-pressed', String(playing));
    button.disabled = failed;
  }

  function sync() {
    const current = ++attempt;
    if (!visible || document.hidden || !wanted || failed) {
      video.pause();
      updateButton();
      return;
    }
    if (!loaded) {
      loaded = true;
      const fragment = host.querySelector('template').content.cloneNode(true);
      sources.push(...fragment.querySelectorAll('source'));
      sources.forEach((source) =>
        source.addEventListener(
          'error',
          () => {
            source.dataset.failed = 'true';
            if (sources.every((item) => item.dataset.failed)) fail();
          },
          options,
        ),
      );
      video.append(fragment);
      video.load();
    }
    video.play().catch(() => {
      if (current !== attempt || events.signal.aborted) return;
      wanted = false;
      updateButton();
    });
  }

  function fail() {
    failed = true;
    wanted = false;
    host.querySelector('[role="status"]').hidden = false;
    sync();
  }
  video.addEventListener('error', fail, options);
  video.addEventListener('play', updateButton, options);
  video.addEventListener('pause', updateButton, options);
  button.addEventListener(
    'click',
    () => {
      wanted = video.paused;
      sync();
    },
    options,
  );
  motionMedia.addEventListener(
    'change',
    () => {
      video.autoplay = !motionMedia.matches;
      if (motionMedia.matches) wanted = false;
      sync();
    },
    options,
  );
  document.addEventListener('visibilitychange', sync, options);

  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        sync();
      },
      { threshold: [0, 0.15] },
    );
    observer.observe(host);
  } else {
    const measure = () => {
      const box = host.getBoundingClientRect();
      visible = box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
      sync();
    };
    window.addEventListener('scroll', measure, { ...options, passive: true });
    window.addEventListener('resize', measure, options);
    measure();
  }
  updateButton();
  return () => {
    ++attempt;
    observer?.disconnect();
    events.abort();
    video.pause();
    sources.forEach((source) => source.removeAttribute('src'));
    video.removeAttribute('src');
    video.load();
  };
}
