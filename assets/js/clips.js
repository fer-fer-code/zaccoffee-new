/* ZACCOFFEE — a moving tile in the gallery (20.12.2026: the client's clip of the black cup, tools/build_cup_clip.sh).
 * The clip (silent, a few seconds on a loop) loads only once its tile is on screen, and not at all for people who ask
 * for less motion or less data; it plays only while the tile is in view and the tab is open, comes in over the photo
 * once it runs, and the button in its corner pauses it for good (and plays it again). The scenes at the top of the
 * other pages work the same way (scenes.js). Without this script the tile shows the photo. */
(() => {
  "use strict";

  const tiles = document.querySelectorAll(".gallery__moving");
  if (!tiles.length || !("IntersectionObserver" in window)) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const net = navigator.connection;
  const lean = Boolean(net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || "")));
  if (calm.matches || lean) return;

  tiles.forEach((tile) => {
    const video = tile.querySelector(".gallery__clip");
    const pause = tile.querySelector(".gallery__pause");
    if (!video || !pause) return;
    let loaded = false;
    let inView = false;
    let stopped = false; // paused with the button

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
      if (playing) playing.catch(() => {}); // refused (a phone saving power): the photo stays
    };

    video.addEventListener("playing", () => {
      tile.classList.add("is-playing");
      pause.hidden = false;
    });

    pause.addEventListener("click", () => {
      stopped = !stopped;
      pause.classList.toggle("is-paused", stopped);
      pause.setAttribute("aria-label", stopped ? "Play the video" : "Pause the video");
      run();
    });

    new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        run();
      },
      { threshold: 0.25 },
    ).observe(tile);

    document.addEventListener("visibilitychange", run);

    // motion turned off while the page is open: back to the photo
    calm.addEventListener("change", () => {
      if (!calm.matches) return run();
      video.pause();
      tile.classList.remove("is-playing");
      pause.hidden = true;
    });
  });
})();
