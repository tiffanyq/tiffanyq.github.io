const WASH = 0.8;
const RISO_SETS = 6;

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let projects = [];
let selected = 0;
let pageLoaded = false;
addEventListener("load", () => {
  pageLoaded = true;
  showPreview(hovered ?? selected);
  loadOtherRisoLayers();
  startRiso();
  startAnimatedThumbnails();
});

document.addEventListener("DOMContentLoaded", async () => {
  setUpBackground();
  fillMarquee();
  setUpMoreInfo();
  const res = await fetch("content.json");
  projects = (await res.json()).projects;
  buildList();
  buildTabs();
  buildFeed();
  showPreview(selected);
  updateScrollBars();
});

const isPhone = () => document.body.clientWidth <= 700;

/* Marquee */

const MARQUEE_TEXT = "THANK YOU FOR OPENING ANOTHER BROWSER TAB <3";
const MARQUEE_SPEED = 16; // px per second

function fillMarquee() {
  const copies = document.querySelectorAll(".marquee-copy");
  const gap = "&nbsp;".repeat(8);
  const phrase = `${esc(MARQUEE_TEXT)}${gap}<img src="assets/bear-marquee.png" width="44" height="32" alt="">${gap}`;
  copies[0].innerHTML = phrase;
  const html = phrase.repeat(Math.ceil(innerWidth / copies[0].offsetWidth));
  copies.forEach((copy) => (copy.innerHTML = html));
  $("marquee-text").style.animationDuration = copies[0].offsetWidth / MARQUEE_SPEED + "s";
}

let marqueeWidth = innerWidth;
addEventListener("resize", () => {
  if (innerWidth <= marqueeWidth) return; // update upon resize
  marqueeWidth = innerWidth;
  fillMarquee();
});

/* Riso crossfade */

function risoUrl(i) {
  const orientation = innerWidth >= innerHeight ? "l" : "p";
  return `assets/riso/v6-${orientation}-${i}.webp`;
}

function setUpBackground() {
  const bg = $("background");
  bg.innerHTML = Array.from({ length: RISO_SETS }, () => '<div class="layer"></div>').join("") + '<div class="wash"></div>';
  document.documentElement.style.setProperty("--wash", WASH);
  bg.children[0].style.backgroundImage = `url(${risoUrl(0)})`; // load first reso
  paintRiso(0);
}

function loadOtherRisoLayers() {
  [...$("background").querySelectorAll(".layer")].forEach((layer, i) => (layer.style.backgroundImage = `url(${risoUrl(i)})`));
}

// the riso loops through the ink sets forever; scrolling speeds it up
const RISO_SECONDS = 8; // time to fade from one ink set to the next
const SCROLL_BOOST = 3; // ink sets added by scrolling from one end to the other (also the most that can queue up)
const RISO_MAX_SPEED = 2; // most ink sets per second added by scrolling
let risoNow = 0; // 0 to RISO_SETS, then wraps around
let risoBoost = 0; // ink sets still to add from scrolling

function paintRiso(position) {
  const current = Math.floor(position), mix = position - current;
  $("background").querySelectorAll(".layer").forEach((layer, i) => {
    let opacity = i === current ? 1 : i === current + 1 ? mix : 0;
    // last set back to the first: the first sits underneath, so fade the last one out
    if (current === RISO_SETS - 1) opacity = i === current ? 1 - mix : i === 0 ? 1 : 0;
    layer.style.opacity = opacity;
  });
}

function startRiso() {
  let last = performance.now(), painted = risoNow;
  const step = (now) => {
    const seconds = Math.min(0.1, Math.max(0, now - last) / 1000); // no jump after the tab was hidden
    last = now;
    const boost = Math.min(risoBoost * (1 - Math.exp(-2 * seconds)), RISO_MAX_SPEED * seconds);
    risoBoost -= boost;
    risoNow = (risoNow + boost + (reduceMotion ? 0 : seconds / RISO_SECONDS)) % RISO_SETS;
    if (Math.abs(risoNow - painted) > 0.003) paintRiso((painted = risoNow));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// scrolling either way moves the loop forward
const scrollSeen = new Map();
function boostRiso(el, f) {
  risoBoost = Math.min(SCROLL_BOOST, risoBoost + Math.abs(f - (scrollSeen.get(el) ?? 0)) * SCROLL_BOOST);
  scrollSeen.set(el, f);
}

/* desktop list */

function buildList() {
  $("tab-list-items").innerHTML = projects
    .map((p, i) => `<li><button type="button" data-i="${i}"><span class="number">${String(i + 1).padStart(2, "0")}</span>${esc(p.title)}</button></li>`)
    .join("");
  markSelected();
}

/* desktop tabs */

function buildTabs() {
  $("tabs").innerHTML = projects
    .map((p, i) => `<button class="tab" type="button" tabindex="-1" data-i="${i}" style="background-image:url(${p.thumbnail})"></button>`)
    .join("");
  markSelected();
}

function markSelected() {
  document.querySelectorAll("#tab-list-items button, .tab").forEach((el) => {
    const on = +el.dataset.i === selected;
    el.classList.toggle("selected", on);
    if (el.closest("#tab-list-items")) on ? el.setAttribute("aria-current", "true") : el.removeAttribute("aria-current");
  });
}

function select(i, from) {
  selected = i;
  markSelected();
  showPreview(i);
  const tab = document.querySelector(`.tab[data-i="${i}"]`);
  const item = document.querySelector(`#tab-list-items button[data-i="${i}"]`);
  if (from === "list" && tab) scrollIntoViewWithin($("tabs"), tab, "x");
  if (from === "tab" && item) scrollIntoViewWithin($("tab-list-items"), item, "y");
}

function scrollIntoViewWithin(container, el, axis) {
  const c = container.getBoundingClientRect(), r = el.getBoundingClientRect();
  syncLock = Date.now();
  if (axis === "x") {
    if (r.left < c.left) container.scrollLeft -= c.left - r.left + 8;
    else if (r.right > c.right) container.scrollLeft += r.right - c.right + 8;
  } else {
    if (r.top < c.top) container.scrollTop -= c.top - r.top + 8;
    else if (r.bottom > c.bottom) container.scrollTop += r.bottom - c.bottom + 8;
  }
}

document.addEventListener("click", (e) => {
  const item = e.target.closest("#tab-list-items button, .tab");
  if (item) select(+item.dataset.i, item.classList.contains("tab") ? "tab" : "list");
});

let hovered = null;
document.addEventListener("mouseover", (e) => {
  const item = e.target.closest("#tab-list-items button, .tab");
  const i = item ? +item.dataset.i : null;
  if (i === hovered) return;
  hovered = i;
  document.querySelectorAll("#tab-list-items button, .tab").forEach((el) => el.classList.toggle("hover", +el.dataset.i === i));
  showPreview(i ?? selected);
});

// leaving the window from a tab or list item ends the hover too
document.documentElement.addEventListener("mouseleave", () => {
  if (hovered === null) return;
  hovered = null;
  document.querySelectorAll("#tab-list-items button, .tab").forEach((el) => el.classList.remove("hover"));
  showPreview(selected);
});

document.addEventListener("wheel", (e) => {
  const tabs = e.target.closest("#tabs");
  if (!tabs || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  tabs.scrollLeft += e.deltaY;
}, { passive: false });

/* load large preview */

let videoTimer;
function showPreview(i) {
  const p = projects[i];
  if (!p) return;
  const box = $("preview-img");
  if (box.dataset.i !== String(i)) {
    box.dataset.i = i;
    box.classList.remove("video-on");
    box.style.setProperty("--ratio", `${p.width} / ${p.height}`);
    box.innerHTML = `<img src="${p.image}" alt="${esc(p.alt || p.title)}" decoding="async"><video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>`;
    const title = p.link
      ? `<a class="project-link" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.title)}<span aria-hidden="true">&nbsp;↗</span></a>`
      : `<span>${esc(p.title)}</span>`;
    $("preview-title").innerHTML = `${title}<span class="year">${esc(p.year)}</span>`;
    $("preview-description").innerHTML = p.description;
  }
  clearTimeout(videoTimer);
  if (!p.video || !pageLoaded || reduceMotion || isPhone()) return;
  videoTimer = setTimeout(() => {
    const video = box.querySelector("video");
    if (!video || video.src) return;
    video.addEventListener("canplay", () => { box.classList.add("video-on"); video.play().catch(() => {}); }, { once: true });
    video.src = p.video;
    video.play().catch(() => {});
  }, 150); // adjust video latency here
}

/* synchronize scrolling between background, list, tabs */

let syncLock = 0;
function fraction(el, axis) {
  const max = axis === "x" ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
  return max > 0 ? (axis === "x" ? el.scrollLeft : el.scrollTop) / max : 0;
}

// .no-scroll / .at-end turn off the fade that hints at more content
function markEnds(el, noScroll, atEnd) {
  el.classList.toggle("no-scroll", noScroll);
  el.classList.toggle("at-end", atEnd);
}
function updateModalFade() {
  const box = $("more-info-box");
  markEnds(box, box.scrollHeight <= box.clientHeight + 2, box.scrollTop + box.clientHeight >= box.scrollHeight - 4);
}

function updateScrollBars() {
  const tabs = $("tabs"), bar = $("scroll-bar").firstElementChild;
  bar.style.width = (tabs.clientWidth / tabs.scrollWidth) * 100 + "%";
  bar.style.left = (tabs.scrollLeft / tabs.scrollWidth) * 100 + "%";
  markEnds($("tab-container"), tabs.scrollWidth <= tabs.clientWidth + 2, tabs.scrollLeft + tabs.clientWidth >= tabs.scrollWidth - 4);

  const list = $("tab-list-items"), wrap = $("tab-list"), thumb = $("tab-list-scroll-bar").firstElementChild;
  wrap.classList.toggle("no-scroll", list.scrollHeight <= list.clientHeight + 2);
  wrap.classList.toggle("at-end", list.scrollTop + list.clientHeight >= list.scrollHeight - 4);
  thumb.style.height = (list.clientHeight / list.scrollHeight) * 100 + "%";
  thumb.style.top = (list.scrollTop / list.scrollHeight) * 100 + "%";
}

document.addEventListener("scroll", (e) => {
  const t = e.target;
  if (t.id === "tabs" || t.id === "tab-list-items") {
    const f = fraction(t, t.id === "tabs" ? "x" : "y");
    boostRiso(t, f);
    updateScrollBars();
    if (Date.now() - syncLock < 250) return; // synchronize scroll bars
    syncLock = Date.now();
    const other = t.id === "tabs" ? $("tab-list-items") : $("tabs");
    scrollSeen.set(other, f); // the synced scroll shouldn't count twice
    if (t.id === "tabs") other.scrollTop = f * (other.scrollHeight - other.clientHeight);
    else other.scrollLeft = f * (other.scrollWidth - other.clientWidth);
  } else if (t.id === "more-info-box") {
    updateModalFade();
  } else if (isPhone()) {
    boostRiso(t, fraction(document.scrollingElement, "y"));
  }
}, true);
addEventListener("resize", () => { updateScrollBars(); updateModalFade(); });

/* load animated thumbnail versions */

function startAnimatedThumbnails() {
  if (reduceMotion) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      io.unobserve(target);
      const p = projects[+target.dataset.i];
      const img = new Image();
      img.onload = () => (target.style.backgroundImage = `url(${p.animatedThumbnail})`);
      img.src = p.animatedThumbnail;
    });
  }, { root: $("tabs"), rootMargin: "0px 200px" });
  document.querySelectorAll(".tab").forEach((tab) => projects[+tab.dataset.i].animatedThumbnail && io.observe(tab));
}

/* mobile */

function buildFeed() {
  $("feed").innerHTML = projects
    .map((p, i) => {
      const title = p.link
        ? `<a class="project-link" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.title)}<span aria-hidden="true">&nbsp;↗</span></a>`
        : `${esc(p.title)}<span class="description">${p.description}</span>`;
      return `<figure data-i="${i}">
        <img src="${p.imageSmall}" srcset="${p.imageSmall} 800w, ${p.image} 1600w" sizes="(max-width: 700px) 92vw, 400px" width="${p.width}" height="${p.height}" alt="${esc(p.alt || p.title)}" loading="lazy" decoding="async">
        ${p.video ? '<video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>' : ""}
        <figcaption>${title}</figcaption>
      </figure>`;
    })
    .join("");

  if (reduceMotion) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      const video = target.querySelector("video");
      if (!isIntersecting) return video.pause();
      if (!video.src) {
        video.addEventListener("canplay", () => target.classList.add("video-on"), { once: true });
        video.src = projects[+target.dataset.i].video;
      }
      video.play().catch(() => {});
    });
  }, { rootMargin: "200px 0px" });
  document.querySelectorAll("#feed figure").forEach((f) => f.querySelector("video") && io.observe(f));
}

/* About */

function setUpMoreInfo() {
  const modal = $("more-info-content"), opener = $("more-info"), close = $("more-info-close");
  const open = () => { modal.hidden = false; close.focus(); updateModalFade(); };
  const shut = () => { modal.hidden = true; opener.focus(); };
  opener.addEventListener("click", open);
  close.addEventListener("click", shut);
  modal.addEventListener("click", (e) => { if (e.target === modal) shut(); });
  document.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") shut();
    if (e.key === "Tab") { e.preventDefault(); close.focus(); }
  });
}
