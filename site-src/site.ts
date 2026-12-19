/**
 * site.ts: landing-page behaviour for docs/index.html. Explorer (search + category pills over
 * assets/catalog.json), live counters, gallery lightbox, and copy buttons for terminal recipes.
 */
interface Entry {
  category: string;
  id: string;
  title: string;
  summary: string;
  tags: string[];
  href?: string;
  image?: string;
}
interface Catalog {
  version: string;
  engine: string;
  license: string;
  counts: Record<string, number>;
  entries: Entry[];
}

const LABELS: Record<string, string> = {
  cast: "Runners",
  stage: "Stages",
  hazard: "Hazards",
  contract: "Contracts",
  test: "Test cases",
  tool: "Tools",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);

async function copyText(btn: HTMLElement, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied";
  } catch {
    btn.textContent = "Select + copy";
  }
  setTimeout(() => (btn.textContent = "Copy"), 1400);
}

function initCopy() {
  document.querySelectorAll<HTMLButtonElement>("button[data-copy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.copy!);
      if (target) copyText(btn, target.textContent ?? "");
    });
  });
}

function initGallery() {
  const dialog = $<HTMLDialogElement>("#lightbox");
  const img = $<HTMLImageElement>("#lightbox-img");
  const cap = $<HTMLElement>("#lightbox-cap");
  if (!dialog || !img || !cap) return;
  document.querySelectorAll<HTMLButtonElement>("button[data-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      img.src = btn.dataset.zoom!;
      img.alt = btn.dataset.caption ?? "";
      cap.textContent = btn.dataset.caption ?? "";
      dialog.showModal();
    });
  });
  dialog.addEventListener("click", (ev) => {
    if (ev.target === dialog || (ev.target as HTMLElement).closest("[data-close]")) dialog.close();
  });
}

function renderCounters(cat: Catalog) {
  const box = $("#counters");
  if (!box) return;
  const items: [string, string | number][] = [
    ["Version", `v${cat.version}`],
    ["Engine", cat.engine],
    ["Runners", cat.counts.cast ?? 0],
    ["Stages", cat.counts.stage ?? 0],
    ["Test cases", cat.counts.test ?? 0],
    ["Contracts", cat.counts.contract ?? 0],
    ["Tools", cat.counts.tool ?? 0],
  ];
  box.innerHTML = items.map(([k, v]) => `<div class="counter"><b>${esc(String(v))}</b><span>${esc(k)}</span></div>`).join("");
}

function renderCast(cat: Catalog) {
  const grid = $("#cast-grid");
  if (!grid) return;
  grid.innerHTML = cat.entries
    .filter((e) => e.category === "cast")
    .map(
      (e) => `<figure class="card cast-card">
        <button type="button" class="zoom" data-zoom="${esc(e.image ?? "")}" data-caption="${esc(e.title)}">
          <img src="${esc(e.image ?? "")}" alt="${esc(e.title)}" loading="lazy" width="384" height="384">
        </button>
        <figcaption><b>${esc(e.title)}</b><span>${esc(e.summary)}</span>
          <em class="tag ${e.tags.includes("antagonist") ? "tag-red" : ""}">${esc(e.tags[0])}</em></figcaption>
      </figure>`,
    )
    .join("");
}

function initExplorer(cat: Catalog) {
  const list = $("#explorer-list");
  const search = $<HTMLInputElement>("#explorer-search");
  const pills = $("#explorer-pills");
  const status = $("#explorer-status");
  if (!list || !search || !pills || !status) return;
  let active = "all";
  const cats = Object.keys(cat.counts);
  pills.innerHTML = [["all", `All ${cat.entries.length}`], ...cats.map((c) => [c, `${LABELS[c] ?? c} ${cat.counts[c]}`])]
    .map(([c, l]) => `<button type="button" class="pill" data-cat="${esc(c)}" aria-pressed="${c === "all"}">${esc(l)}</button>`)
    .join("");

  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const hits = cat.entries.filter(
      (e) =>
        (active === "all" || e.category === active) &&
        (!q || [e.id, e.title, e.summary, ...e.tags].join(" ").toLowerCase().includes(q)),
    );
    status.textContent = `${hits.length} of ${cat.entries.length} entries`;
    list.innerHTML = hits.length
      ? hits
          .map(
            (e) => `<li class="card entry">
              <span class="cat cat-${esc(e.category)}">${esc(LABELS[e.category] ?? e.category)}</span>
              <h3>${e.href ? `<a href="${esc(e.href)}" target="_blank" rel="noopener">${esc(e.title)}</a>` : esc(e.title)}</h3>
              <p>${esc(e.summary)}</p>
              <div class="tags">${e.tags.map((t) => `<em class="tag">${esc(t)}</em>`).join("")}</div>
            </li>`,
          )
          .join("")
      : `<li class="empty">Nothing matches “${esc(q)}”.</li>`;
  };
  pills.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>("button[data-cat]");
    if (!btn) return;
    active = btn.dataset.cat!;
    pills.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    draw();
  });
  search.addEventListener("input", draw);
  draw();
}

async function init() {
  initCopy();
  try {
    const res = await fetch("assets/catalog.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`${res.status}`);
    const cat = (await res.json()) as Catalog;
    renderCounters(cat);
    renderCast(cat);
    initExplorer(cat);
  } catch (err) {
    const status = $("#explorer-status");
    if (status) status.textContent = `Could not load the catalog (${String(err)}).`;
  }
  initGallery();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
