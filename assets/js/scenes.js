/* ZACCOFFEE — the scene at the top of the inner pages (new design, 20.12.2026).
 * The header is clear over the scene and turns solid once the page's title has gone up to it (on a short page the
 * scene never leaves the screen, and the title would slide under the clear header).
 * The scene's moving picture (silent, a few seconds on a loop) loads only when the scene is on screen, and not at all
 * for people who ask for less motion or less data; it plays only while the scene is in view and the tab is open,
 * comes in over the photo once it runs, and "Pause" stops it for good. Without this script the page shows the photo
 * under a solid header. */
(() => {
  "use strict";

  const scene = document.querySelector(".scene");
  if (!scene) return;

  const head = document.querySelector(".site-head--scene");
  if (head) {
    const title = scene.querySelector(".scene__heading") || scene;
    let queued = false;
    const update = () => {
      queued = false;
      head.classList.toggle("is-solid", title.getBoundingClientRect().top < head.offsetHeight + 8);
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  }

  const video = scene.querySelector(".scene__video");
  const pause = scene.querySelector(".scene__pause");
  if (!video || !("IntersectionObserver" in window)) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const net = navigator.connection;
  const lean = Boolean(net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || "")));
  if (calm.matches || lean) return;

  let loaded = false;
  let inView = false;
  let stopped = false;                       // "Pause" pressed

  const run = () => {
    if (stopped || !inView || document.hidden || calm.matches) {
      if (loaded) video.pause();
      return;
    }
    if (!loaded) {
      video.querySelectorAll("source[data-src]").forEach((source) => {
        source.src = source.dataset.src;
        source.removeAttribute("data-src");
      });
      video.load();
      loaded = true;
    }
    const playing = video.play();
    if (playing) playing.catch(() => {});    // blocked (a phone saving power): the photo stays
  };

  video.addEventListener("playing", () => {
    scene.classList.add("is-playing");
    if (pause) pause.hidden = false;
  });

  if (pause) {
    const label = pause.querySelector(".btn__label");
    pause.addEventListener("click", () => {
      stopped = !stopped;
      pause.classList.toggle("is-paused", stopped);
      label.textContent = stopped ? "Play" : "Pause";
      run();
    });
  }

  new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      run();
    },
    { threshold: 0.1 },
  ).observe(scene);

  document.addEventListener("visibilitychange", run);

  // motion turned off while the page is open: back to the photo
  calm.addEventListener("change", () => {
    if (!calm.matches) return run();
    video.pause();
    scene.classList.remove("is-playing");
    if (pause) pause.hidden = true;
  });
})();
