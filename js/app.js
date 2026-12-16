// Aronetiv — client-side rendering of CMS-managed JSON content.
// No build step: each page fetches its data file and renders into the DOM.

async function getJSON(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("Failed to load " + url);
  return res.json();
}

// Split a plain-text/markdown body into paragraphs.
function paragraphs(body) {
  const frag = document.createDocumentFragment();
  (body || "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      frag.appendChild(p);
    });
  return frag;
}

async function applySiteTitle() {
  try {
    const site = await getJSON("data/site.json");
    if (site.title) {
      document
        .querySelectorAll("[data-site-title]")
        .forEach((el) => (el.textContent = site.title));
    }
  } catch (_) {
    /* keep fallback title from HTML */
  }
}

async function renderTextPage(source) {
  const root = document.getElementById("text");
  const data = await getJSON(source);
  const isAbout = (source || "").indexOf("about") !== -1;
  const heading = root.querySelector("h1");
  heading.textContent = data.title || heading.textContent;
  root.replaceChildren(heading);

  const body = document.createElement("div");
  body.className = isAbout ? "text-body is-about" : "text-body";
  body.appendChild(paragraphs(data.body));
  root.appendChild(body);

  // Underline the first word of each text link.
  if (Array.isArray(data.links) && data.links.length) {
    const links = document.createElement("div");
    links.className = "text-links";

    data.links.forEach((l) => {
      const a = document.createElement("a");
      a.href = l.url || "#";
      if (a.href !== "#") {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }

      const parts = (l.label || l.url || "").split(" ");
      const u = document.createElement("span");
      u.className = "u";
      u.textContent = parts[0];
      a.appendChild(u);
      if (parts.length > 1) {
        a.appendChild(document.createTextNode(" " + parts.slice(1).join(" ")));
      }

      links.appendChild(a);
    });

    root.appendChild(links);
  }

  if (data.email) {
    const c = document.createElement("p");
    c.className = "contact";
    c.appendChild(document.createTextNode("To get in touch, write to: "));
    const a = document.createElement("a");
    a.href = "mailto:" + data.email;
    a.textContent = data.email;
    c.appendChild(a);
    root.appendChild(c);
  }

  if (Array.isArray(data.socials) && data.socials.length) {
    const socials = document.createElement("div");
    socials.className = "socials";

    data.socials.forEach((s) => {
      const a = document.createElement("a");
      a.href = s.url || "#";
      a.className = s.fit === "ig" ? "ig" : "full";
      a.setAttribute("aria-label", s.platform || "social");
      if (a.href !== "#") {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }

      if (s.icon) {
        const img = document.createElement("img");
        img.src = relativeAsset(s.icon);
        img.alt = s.platform || "";
        a.appendChild(img);
      } else {
        a.textContent = s.platform || "link";
      }

      socials.appendChild(a);
    });

    root.appendChild(socials);
  }

  const sig = document.createElement("div");
  sig.className = "signature";
  const sigImg = document.createElement("img");
  sigImg.src = relativeAsset(data.colorcode || "images/works/logo-colorcode.webp");
  sigImg.alt = "Color code";
  sig.appendChild(sigImg);
  root.appendChild(sig);
}

function relativeAsset(path) {
  return path.startsWith('/') && !path.startsWith('//') ? path.slice(1) : path;
}

function describeWork(work) {
  const media = work.medium || work.material;
  const size = typeof work.size === 'string' ? work.size.trim() : '';
  const dimensions = size && !/cm$/i.test(size) ? size + ' cm' : size;
  return [media, dimensions, work.year].filter(Boolean).join(' · ');
}

async function renderGallery(onHome) {
  const gallery = document.querySelector('#gallery');
  const status = document.querySelector('#gallery-status');
  const { works } = await getJSON('data/works.json');
  if (!Array.isArray(works)) throw new Error('Invalid works list');

  const displayed = works.filter(
    work => typeof work?.image === 'string' && work.image.trim()
  );
  const featured = onHome ? displayed.findIndex(work => work.featured === true) : -1;

  if (featured > 0) displayed.unshift(...displayed.splice(featured, 1));
  if (!displayed.length) {
    status.textContent = 'No works to display yet.';
    return;
  }

  const viewer = document.querySelector('#viewer');
  const image = document.querySelector('#large-art');
  const viewerTitle = document.querySelector('#art-title');
  const viewerDetails = document.querySelector('#art-details');
  const inquiry = document.querySelector('#inquire');
  const viewerActions = viewer.querySelector('.viewer-actions');

  const filters = document.createElement('div');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter works by material');
  filters.style.cssText = 'display:flex; flex-wrap:wrap; gap:12px';
  gallery.closest('.works').querySelector('.section-head').append(filters);

  const cards = [];
  const buttons = [];
  let visibleWorks = [];
  let current = 0;

  function showWork(index) {
    current = index;
    const work = displayed[index];
    const title = work.title || 'Untitled';

    image.src = relativeAsset(work.image);
    image.alt = work.alt || title;
    viewerTitle.textContent = title;
    viewerDetails.textContent = describeWork(work);
    inquiry.href = 'mailto:hello@aronetiv.com?subject='
      + encodeURIComponent('Color Script — ' + title);
  }

  function moveWork(offset) {
    if (visibleWorks.length < 2) return;

    const position = visibleWorks.indexOf(current);
    const next = (position + offset + visibleWorks.length) % visibleWorks.length;
    showWork(visibleWorks[next]);
  }

  for (const [index, work] of displayed.entries()) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'art-button';
    card.setAttribute('aria-haspopup', 'dialog');

    const frame = document.createElement('span');
    frame.className = 'art-frame';

    const picture = new Image();
    picture.src = relativeAsset(work.image);
    picture.alt = work.alt || work.title || 'Painting';
    picture.loading = index < 3 ? 'eager' : 'lazy';
    frame.append(picture);

    const title = document.createElement('span');
    title.className = 'art-name';
    title.textContent = work.title || 'Untitled';

    const caption = document.createElement('span');
    caption.className = 'art-meta';
    caption.textContent = describeWork(work);
    caption.hidden = !caption.textContent;

    card.append(frame, title, caption);
    card.addEventListener('click', () => {
      showWork(index);
      viewer.showModal();
    });

    cards.push(card);
    gallery.append(card);
  }

  function applyFilter(selected) {
    for (const { button, value } of buttons) {
      const active = value === selected;
      button.setAttribute('aria-pressed', String(active));
      button.style.textDecoration = active ? 'underline' : '';
    }

    visibleWorks = [];
    displayed.forEach((work, index) => {
      const medium = String(work.medium || work.material || '').trim().toLowerCase();
      const matches = selected === 'all' || medium === selected;
      cards[index].style.display = matches ? '' : 'none';
      if (matches) visibleWorks.push(index);
    });

    status.hidden = visibleWorks.length > 0;
    status.textContent = visibleWorks.length ? '' : 'No works in this category yet.';
    viewerActions.style.display = visibleWorks.length > 1 ? '' : 'none';
  }

  for (const [label, value] of [
    ['All works', 'all'],
    ['Acrylic', 'acrylic'],
    ['Collage', 'collage'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'border:0; background:none; padding:4px 0';
    button.addEventListener('click', () => applyFilter(value));
    buttons.push({ button, value });
    filters.append(button);
  }

  applyFilter('all');

  viewer.querySelector('.close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  document.querySelector('#previous').addEventListener('click', () => moveWork(-1));
  document.querySelector('#next').addEventListener('click', () => moveWork(1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') moveWork(-1);
    if (event.key === 'ArrowRight') moveWork(1);
  });
}

async function main() {
  applySiteTitle();
  const { page, source } = document.body.dataset;

  try {
    if (page === 'text') await renderTextPage(source);
    else await renderGallery(page === 'home');
  } catch (error) {
    const status = document.querySelector('#gallery-status, #text p');
    if (status) {
      status.hidden = false;
      status.textContent = 'This content could not be loaded. Please refresh and try again.';
    }
    console.error(error);
  }
}

main();
