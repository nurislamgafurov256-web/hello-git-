import { layer } from '../utils/dom.js';
import { motionMedia, mobileVideo, allowsHeroVideo } from '../utils/media.js';
import { gateViews, gateOptions, loadGate, allows3d } from '../services/gate-loader.js';

const slides = [...document.querySelectorAll('.slide')],
  tabsB = [...document.querySelectorAll('.b-tab')];
const banner = document.getElementById('banner');
const pauseButton = banner.querySelector('.b-pause');
let bannerVisible = false;
const visibleFilms = new Set();
let heroFilms = [];
function failHeroVideo(figure, video) {
  figure.dataset.failed = 'true';
  figure.classList.remove('video-ready');
  video.pause();
}
function prefersHero3D(figure) {
  return !mobileVideo.matches && allowsHeroVideo() && !figure.dataset.glbFailed && allows3d();
}
function heroCanLoad(figure) {
  return (
    prefersHero3D(figure) &&
    bannerVisible &&
    visibleFilms.has(figure) &&
    !banner.hidden &&
    figure.closest('.slide').classList.contains('on')
  );
}
function heroCanPlay(figure) {
  return (
    allowsHeroVideo() &&
    bannerVisible &&
    visibleFilms.has(figure) &&
    !banner.hidden &&
    !banner.classList.contains('paused') &&
    figure.closest('.slide').classList.contains('on') &&
    !figure.dataset.failed
  );
}
function updateHeroVideo() {
  const small = mobileVideo.matches;
  for (const { figure, video } of heroFilms) {
    const model = prefersHero3D(figure);
    if (heroCanLoad(figure)) {
      figure.removeAttribute('aria-hidden');
      figure.setAttribute('role', 'group');
      figure.setAttribute('aria-label', 'Интерактивная модель ворот');
      const type = figure.dataset.video;
      gateOptions.set(figure, {
        type,
        width: type === 'garage' ? 3000 : 4000,
        height: type === 'garage' ? 2200 : 2000,
        color: '#383e42',
        automation: true,
      });
      loadGate(figure);
    } else {
      const view = gateViews.get(figure);
      if (view) {
        view.dispose();
        gateViews.delete(figure);
      }
      figure.setAttribute('aria-hidden', 'true');
      figure.removeAttribute('role');
      figure.removeAttribute('aria-label');
    }
    const prefix = `/static/video/blender_${figure.dataset.video}`;
    video.poster = `${prefix}_poster${small ? '_720' : ''}.jpg`;
    const variant = small ? '720' : '1280';
    if (
      model ||
      !allowsHeroVideo() ||
      (video.dataset.variant && video.dataset.variant !== variant)
    ) {
      video.pause();
      video.replaceChildren();
      video.removeAttribute('src');
      delete video.dataset.variant;
      delete figure.dataset.failed;
      figure.classList.remove('video-ready');
      video.load();
    }
    if (model || !heroCanPlay(figure)) {
      video.pause();
      video.preload = 'none';
      continue;
    }
    if (!video.dataset.variant) {
      for (const format of ['webm', 'mp4']) {
        const source = document.createElement('source');
        source.type = `video/${format}`;
        source.src = `${prefix}_loop${small ? '_720' : ''}.${format}`;
        source.addEventListener('error', () => {
          if (source.parentElement !== video) return;
          source.dataset.failed = 'true';
          if ([...video.querySelectorAll('source')].every((item) => item.dataset.failed))
            failHeroVideo(figure, video);
        });
        video.append(source);
      }
      video.dataset.variant = variant;
      video.load();
    }
    video.play().catch(() => {
      if (video.paused) figure.classList.remove('video-ready');
    });
  }
}
let cur = 0,
  timer = null,
  userPaused = false,
  pointerInBanner = false;
function show(i) {
  cur = (i + slides.length) % slides.length;
  banner.classList.add('has-rotated');
  slides.forEach((s, k) => s.classList.toggle('on', k === cur));
  tabsB.forEach((t, k) => {
    t.classList.toggle('on', k === cur);
    t.setAttribute('aria-pressed', k === cur);
    const b = t.querySelector('i');
    b.style.animation = 'none';
    b.offsetWidth;
    b.style.animation = '';
  });
  startBanner();
}
function startBanner() {
  stopBanner();
  const paused =
    motionMedia.matches ||
    userPaused ||
    pointerInBanner ||
    banner.contains(document.activeElement) ||
    !!layer.firstElementChild ||
    document.hidden ||
    !bannerVisible;
  banner.classList.toggle('paused', paused);
  updateHeroVideo();
  if (slides.length > 1 && !paused && !banner.hidden) timer = setTimeout(() => show(cur + 1), 7000);
}
function stopBanner() {
  clearTimeout(timer);
}

export function init() {
  heroFilms = [...banner.querySelectorAll('[data-video]')].map((figure) => {
    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    video.addEventListener('playing', () => {
      if (heroCanPlay(figure)) figure.classList.add('video-ready');
      else video.pause();
    });
    video.addEventListener('error', () => failHeroVideo(figure, video));
    figure.append(video);
    figure.addEventListener('gateerror', () => {
      figure.dataset.glbFailed = 'true';
      updateHeroVideo();
    });
    return { figure, video };
  });
  pauseButton.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseButton.setAttribute('aria-pressed', userPaused);
    pauseButton.textContent = userPaused ? '▶' : 'Ⅱ';
    startBanner();
  });
  tabsB.forEach((t) => t.addEventListener('click', () => show(+t.dataset.i)));
  banner.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') {
      pointerInBanner = true;
      startBanner();
    }
  });
  banner.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') {
      pointerInBanner = false;
      startBanner();
    }
  });
  banner.addEventListener('focusin', startBanner);
  banner.addEventListener('focusout', () => queueMicrotask(startBanner));
  motionMedia.addEventListener('change', startBanner);
  document.addEventListener('visibilitychange', startBanner);

  if (typeof IntersectionObserver === 'function') {
    const filmObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === banner) bannerVisible = entry.isIntersecting;
          else if (entry.isIntersecting) visibleFilms.add(entry.target);
          else visibleFilms.delete(entry.target);
        }
        startBanner();
      },
      { threshold: 0.05 },
    );
    filmObserver.observe(banner);
    heroFilms.forEach(({ figure }) => filmObserver.observe(figure));
  }
  mobileVideo.addEventListener('change', updateHeroVideo);
  navigator.connection?.addEventListener('change', startBanner);
}
export { startBanner, stopBanner, show, heroCanLoad, updateHeroVideo };
