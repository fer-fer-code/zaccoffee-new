/* ZACCOFFEE — home page: the client's film, then their logo video, then the start screen (the gold logo and its menu).
 *
 * - The script in <head> decides before the first paint whether the intro shows (class "intro-on"): not when the
 *   start screen is reached from the site itself (#start: Back from a section, a reload, the logo in a page's header;
 *   the same address opened from outside still shows it), not when the admin set it to "off", and with "first" only
 *   on someone's first visit. ?intro always shows it.
 * - Where the film may not start by itself (the browser refuses: an iPhone in Low Power Mode, Safari set never to
 *   play videos by itself, some apps' built-in browsers) or motion is turned down ("intro-still"), it waits on its
 *   first frame with "Watch the film" where "Sound on" stands: that, or a tap on the picture, starts it with sound.
 * - The film always tries to start with its sound. Opening by itself, only some browsers allow it (Chrome and Edge,
 *   for someone who has already listened to it on this site); the others allow sound only after a tap or a click on
 *   the page, and no site can change that (21.12 the user asked for the sound from the start). Refused, it starts
 *   muted, and "Sound on" is the gold button in focus: it, or a tap anywhere on the picture (on phones people tap a
 *   silent video), turns the sound on, and it stays on for the logo video. "Watch the film" is a tap itself, so the
 *   film it starts has its sound at once. On iPhone a video may start with sound only from a tap of its own: the tap
 *   that gives the film its sound also starts and stops the logo video, and if a browser still won't start that one
 *   with sound, it plays without (rather than being skipped).
 * - When the film ends, the logo video plays in its place: out of the film's dark end the light grey comes up, the
 *   screen round the picture with it, the logo settles and the menu rises. Its last frame is the start screen, so when
 *   it ends the intro melts away and the home page is there, its menu clickable.
 * - "Skip intro" or Esc: straight to the home page. If the browser can't play the film (no file it plays) it goes to
 *   the logo video; if it can't play that either, the home page is there at once.
 * - "Watch the film" on the start screen plays it all again, from the start.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const intro = document.getElementById("intro");
  if (!intro) return;
  const SEEN_KEY = "zac:film-seen";

  const film = intro.querySelector(".intro__film");
  const video = intro.querySelector(".intro__video");
  const soundBtn = intro.querySelector(".intro__sound");
  const soundLabel = soundBtn.querySelector(".btn__label");
  const skipBtn = intro.querySelector(".intro__skip");
  const playBtn = intro.querySelector(".intro__play");
  const still = root.classList.contains("intro-still");
  const bar = intro.querySelector(".intro__bar span");
  const mode = intro.dataset.mode;
  const fps = Number(intro.dataset.fps) || 24;
  const fade = Number(intro.dataset.fade) || 1;
  const page = () => Array.from(document.body.children).filter((el) => el !== intro && el.tagName !== "SCRIPT");
  let active = false;
  let cur = film; // the film while it plays, then the logo video
  let frame = 0;
  let fadeFrame = 0;
  let leaving = 0;

  // the picture's shape: the screen's until a video has loaded, then the file the browser picked
  const setShape = (tall) => {
    intro.dataset.shape = tall ? "tall" : "wide";
  };
  setShape(matchMedia("(orientation: portrait)").matches);
  [film, video].forEach((v) => v.addEventListener("loadedmetadata", () => {
    if (v === cur) setShape(v.videoHeight > v.videoWidth);
  }));

  const markSeen = () => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode: the film may show again next time */
    }
  };

  const fadeVolume = (to, ms, done) => {
    cancelAnimationFrame(fadeFrame);
    const v = cur;
    const from = v.volume;
    const t0 = performance.now();
    const step = (now) => {
      // a frame's timestamp can be a little earlier than t0, and volume outside 0..1 throws
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      v.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else if (done) done();
    };
    fadeFrame = requestAnimationFrame(step);
  };

  // "Sound on" while there is none (gold, main.css: the thing to press), "Sound off" while there is
  const updateSound = (on = !cur.muted) => {
    soundBtn.classList.toggle("is-on", on);
    soundBtn.setAttribute("aria-pressed", String(on));
    soundLabel.textContent = on ? "Sound off" : "Sound on";
  };

  // iPhone lets each video start with sound only from a tap: the logo video comes after the film, so the tap that
  // gives the film its sound also starts and stops it at once (muted, hidden), which counts
  const prime = () => {
    if (cur !== film || !video.paused || video.dataset.primed) return;
    video.dataset.primed = "1";
    load(video);
    const started = video.play();
    video.pause();
    if (started) started.catch(() => {});
  };

  const soundOn = () => {
    const v = cur;
    v.volume = 0;
    v.muted = false;
    if (v.paused && !v.ended) v.play().catch(() => {});
    fadeVolume(1, 1200);
    prime();
    updateSound();
  };

  const waiting = () => intro.classList.contains("is-waiting");

  // the film may not start by itself, or motion is turned down: its first frame, and "Watch the film" in focus
  const wait = () => {
    if (!active || cur !== film) return;
    film.pause();
    film.poster = intro.dataset.shape === "tall" ? film.dataset.posterTall : film.dataset.poster;
    intro.classList.add("is-waiting");
    playBtn.focus({ preventScroll: true });
  };

  // "Watch the film", or a tap on the picture while it waits: a tap, so the film starts with its sound
  const begin = () => {
    if (!active || !waiting()) return;
    intro.classList.remove("is-waiting");
    load(film);
    film.volume = 1;
    film.muted = false;
    updateSound();
    skipBtn.focus({ preventScroll: true });
    film.play().catch(() => toVideo()); // refused even now (no file it can play): the logo video, or the home page
    prime();
  };

  // the screen round the logo video comes up from espresso with the video's own fade-in (the same curve as
  // tools/video/intro_menu.py), and the buttons turn dark once it is light
  const setLight = (light) => {
    intro.style.setProperty("--light", light.toFixed(3));
    intro.classList.toggle("is-light", light > 0.5);
  };

  const tick = () => {
    if (!active) return;
    if (cur === video) {
      const k = Math.min(1, Math.max(0, (video.currentTime * fps + 1) / fade));
      setLight(k * k * (3 - 2 * k));
    }
    if (cur.duration > 0) {
      bar.style.transform = `scaleX(${Math.min(1, cur.currentTime / cur.duration)})`;
    }
    frame = requestAnimationFrame(tick);
  };

  const load = (v) => {
    const list = v.querySelectorAll("source");
    if (list[0].getAttribute("src")) return;
    list.forEach((s) => s.setAttribute("src", s.dataset.src));
    v.preload = "auto";
    v.load();
  };

  // the film has ended: the logo video in its place, with the sound as it was
  async function toVideo() {
    if (!active || cur === video) return;
    cancelAnimationFrame(frame);
    film.pause();
    video.muted = film.muted;
    video.volume = film.volume;
    cur = video;
    intro.classList.remove("is-film");
    if (video.videoWidth) setShape(video.videoHeight > video.videoWidth);
    bar.style.transform = "scaleX(0)";
    load(video);
    if (video.currentTime > 0) video.currentTime = 0;
    try {
      await video.play();
    } catch {
      // a browser that won't start it with sound: without sound, rather than not at all
      if (video.muted || !active || cur !== video) return finish();
      video.muted = true;
      updateSound();
      try {
        await video.play();
      } catch {
        finish();
      }
    }
  }

  async function show(withSound = false) {
    if (active) return;
    active = true;
    clearTimeout(leaving);
    intro.classList.remove("is-leaving");
    root.classList.add("intro-on");
    page().forEach((el) => {
      el.inert = true;
    });
    cur = film;
    intro.classList.add("is-film");
    intro.classList.remove("is-waiting");
    setLight(0);
    // motion turned down: it waits for a tap, and nothing downloads until then
    if (still && !withSound) {
      [film, video].forEach((v) => {
        v.muted = true;
      });
      updateSound();
      bar.style.transform = "scaleX(0)";
      wait();
      return;
    }
    load(film);
    if (film.currentTime > 0) film.currentTime = 0;
    video.muted = true;
    // with its sound wherever the browser allows it: after a tap ("Watch the film") every browser does, opening by
    // itself only some. Until the browser answers, the buttons are as most will answer: "Sound on" offered and in
    // focus (after a tap: "Sound off", and the way out in focus)
    film.volume = 1;
    film.muted = false;
    updateSound(withSound);
    bar.style.transform = "scaleX(0)";
    (withSound ? skipBtn : soundBtn).focus({ preventScroll: true });
    const started = film.play();
    if (withSound) prime();
    try {
      await started;
      if (!active || cur !== film) return;
      updateSound();
      // it started with its sound by itself: the way out in focus, as after a tap
      if (!film.muted && document.activeElement === soundBtn) skipBtn.focus({ preventScroll: true });
    } catch (refused) {
      if (!active || cur !== film) return;
      let error = refused;
      // not allowed with sound: without it, and "Sound on" the button to press
      if (!film.muted) {
        film.muted = true;
        updateSound();
        if (document.activeElement === skipBtn) soundBtn.focus({ preventScroll: true });
        try {
          await film.play();
          return;
        } catch (again) {
          error = again;
        }
      }
      // not allowed to start by itself at all: its first frame and "Watch the film"; any other failure (no file it
      // can play): on to the logo video, or the home page
      if (error && error.name === "NotAllowedError") wait();
      else toVideo();
    }
  }

  function finish() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(frame);
    if (mode === "first") markSeen();
    if (!cur.muted && !cur.paused) fadeVolume(0, 700);
    intro.classList.add("is-leaving");
    page().forEach((el) => {
      el.inert = false;
    });
    leaving = setTimeout(() => {
      [film, video].forEach((v) => {
        v.pause();
        v.muted = true;
      });
      intro.classList.remove("is-waiting");
      root.classList.remove("intro-on");
      document.getElementById("start-title")?.focus({ preventScroll: true });
    }, 900);
  }

  [film, video].forEach((v) => v.addEventListener("playing", () => {
    if (v !== cur) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
    if (v === film) load(video); // the logo video ready by the time the film ends
  }));
  film.addEventListener("ended", toVideo);
  video.addEventListener("ended", finish);
  // the browser tries the <source> list in order; give up only when the last one fails. Before load() sets their
  // src the browser also reports each source as failed: those don't count
  const onLastFails = (v, then) => {
    const list = v.querySelectorAll("source");
    const last = list[list.length - 1];
    last.addEventListener("error", () => {
      if (last.getAttribute("src") && v === cur) then();
    });
  };
  onLastFails(film, toVideo);
  onLastFails(video, finish);

  skipBtn.addEventListener("click", finish);
  // leaving for a section: this page's place in the history becomes #start, so "Back" returns to the start screen
  // and not to the film, even where the browser doesn't keep the page as it was left
  document.querySelectorAll(".start__link").forEach((link) => {
    link.addEventListener("click", () => {
      if (!location.hash) history.replaceState(null, "", `${location.pathname}${location.search}#start`);
    });
  });
  // "Watch the film" on the start screen: it all again, without reloading (the link itself is ?intro)
  document.querySelectorAll("[data-intro-replay]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      show(true);
    });
  });
  soundBtn.addEventListener("click", () => {
    if (cur.muted) {
      soundOn();
      return;
    }
    const v = cur;
    fadeVolume(0, 400, () => {
      v.muted = true;
      updateSound();
    });
    updateSound();
  });
  playBtn.addEventListener("click", begin);
  // a tap on the picture starts the film that waits for one, or gives the playing one its sound (on phones people
  // tap a silent video); the button takes the sound away again
  intro.addEventListener("click", (event) => {
    if (!active || event.target.closest("button, a")) return;
    if (waiting()) begin();
    else if (cur.muted) soundOn();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && active) finish();
  });
  // back from another page: the page as it was left; a video stopped halfway goes on
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || !active || waiting() || !cur.paused || cur.ended) return;
    cur.play().catch(finish);
  });

  if (root.classList.contains("intro-on")) {
    // remove ?intro from the address, so a reload follows the normal rule again
    const url = new URL(location.href);
    if (url.searchParams.has("intro")) {
      url.searchParams.delete("intro");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    show();
  }
})();
