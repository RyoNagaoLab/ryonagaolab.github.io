"use strict";

// 一覧と編集用の年度選択は原本のまま、閲覧時だけ年度別の表示を組み立てる。
function publicationYears(group, records, year, query, apply) {
  const before = "before-2023-02";
  const totals = new Map();
  for (const {category} of records) totals.set(category, (totals.get(category) || 0) + 1);
  const years = [...totals.keys()].sort((a,b) => (Number(b) || 0) - (Number(a) || 0));
  const label = y => y === before ? "静岡大学着任前" : y ? y + "年" : "すべて";
  const tabs = document.createElement("nav");
  tabs.className = "paper-years";
  tabs.setAttribute("aria-label", "研究業績の年度");
  document.getElementById("papers").before(tabs);
  // ブラウザ標準のフラグメント移動でもタブと検索欄が見える位置にする。
  for (const anchor of group.querySelectorAll('span[id^="year-"]')) {
    anchor.style.display = "block";
    tabs.before(anchor);
  }
  const buttons = new Map();
  for (const y of [...years, ""]) {
    if (![...year.options].some(option => option.value === y)) year.add(new Option(label(y), y));
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label(y);
    const total = document.createElement("span");
    total.textContent = (totals.get(y) || records.length) + "報";
    button.append(total);
    button.onclick = () => select(y);
    tabs.append(button);
    buttons.set(y, button);
  }

  const counts = document.getElementById("counts");
  const other = document.getElementById("other");
  const archive = heading => [...heading.parentElement.querySelectorAll("details")].map(node => {
    const summary = node.querySelector("summary").textContent.trim();
    if (node.classList.contains("always-open")) {
      node.open = true;
      node.querySelector("summary").addEventListener("click", event => event.preventDefault());
    }
    return {node, y: node.dataset.yearKey || years.find(y => summary.startsWith(label(y)))};
  });
  const historyItems = archive(counts);
  const otherItems = archive(other);
  // 旧サイトの Total は掲載時点の累計。投稿・査読状況とは分けて残す。
  const status = document.getElementById("publication-status") || document.createElement("h2");
  status.id = "publication-status";
  if (!status.textContent) status.textContent = "掲載状況（当時の記録）";
  counts.before(status);
  const statusNote = counts.parentElement.querySelector(".status-description");
  if (statusNote) counts.before(statusNote);
  const submissions = historyItems.filter(({node}) => node.dataset.archive ? node.dataset.archive === "status" : !/^Total\b/i.test((node.querySelector("p") || node).textContent.trim()) && ![...(node.querySelector("p") || node).querySelectorAll("span")].some(span => /^\d+$/.test(span.textContent.trim())));
  for (const {node, y} of submissions) {
    counts.before(node);
    if (y && !node.dataset.initial) node.querySelector("summary").textContent = label(y) + "の投稿・査読状況";
  }
  if (!counts.classList.contains("archive-heading")) counts.textContent = "論文数集計";
  let auto = counts.nextElementSibling;
  if (!auto || !auto.matches("p.muted:not(.counts-description)")) {
    auto = document.createElement("p");
    auto.className = "muted";
    counts.after(auto);
  }
  const countsLink = document.querySelector('.shortcuts a[href="#counts"]');
  const otherLink = document.querySelector('.shortcuts a[href="#other"]');
  let previous;
  function update(shown) {
    const y = year.value;
    const current = buttons.has(y) ? y : before;
    for (const [key, button] of buttons) button.setAttribute("aria-pressed", String(key === current));
    for (const item of [...historyItems, ...otherItems]) {
      item.node.hidden = !!current && current !== item.y;
      if (previous !== y) {
        const initial = item.node.dataset.initial;
        item.node.open = initial ? initial === "open" : !!current && !item.node.hidden;
      }
    }
    previous = y;
    status.hidden = submissions.every(item => item.node.hidden);
    if (statusNote) statusNote.hidden = status.hidden;
    other.parentElement.hidden = otherItems.every(item => item.node.hidden);
    if (otherLink) otherLink.hidden = other.parentElement.hidden;
    if (countsLink) countsLink.href = status.hidden ? "#counts" : "#publication-status";
    const n = !y ? records.length : totals.get(y) || records.filter(r => r.published === y).length;
    auto.textContent = label(y) + "の原著論文 " + n + "報（自動集計・投稿中と査読中を除く）";
    group.querySelector("[data-count]").textContent = label(y) + "　" + shown + " / " + n + " 報を表示";
  }
  function select(y) {
    year.value = y;
    const hash = "#year-" + (y || "all");
    if (location.hash !== hash) {
      try {
        history.pushState(null, "", hash);
      } catch (error) {
        // ローカルファイルで履歴の書き換えを許可しない環境。
        if (error.name !== "SecurityError") throw error;
        location.hash = hash;
      }
    }
    apply();
  }
  function followHash() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const paper = target && group.contains(target) && target.matches(".record");
    const y = id.slice(5);
    if (paper) {
      query.value = "";
      year.value = target.dataset.recordYear;
    } else if (id.startsWith("year-") && (y === "all" || [...year.options].some(o => o.value === y))) {
      year.value = y === "all" ? "" : y;
    } else if (!id) {
      year.value = years[0] || "";
    } else return;
    apply();
    if (paper) target.scrollIntoView();
    else if (id) tabs.scrollIntoView();
  }
  year.value = years[0] || "";
  year.onchange = () => select(year.value);
  window.addEventListener("hashchange", followHash);
  return {update, followHash, select};
}

function initSearch(group) {
  const query = group.querySelector("[data-query]");
  const year = group.querySelector("[data-year]");
  const count = group.querySelector("[data-count]");
  const empty = group.querySelector("[data-empty]");
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "reset";
  reset.textContent = "条件をクリア";
  group.querySelector(".filters").append(reset);

  const normalize = value => value.normalize("NFKC").toLowerCase()
    .replace(/[‐‑‒–—−]/g, "-").replace(/\s+/g, " ").trim();
  const earlierYears = new Set();
  const records = Array.from(group.querySelectorAll("[data-record]"), node => {
    const category = node.dataset.recordYear;
    let published = category;
    if (category === "before-2023-02") {
      // 第2報の書誌情報はタイトルと同じ段落にある。
      const journal = node.querySelector(".journal") || node.querySelector(".paper-title");
      const match = journal && journal.textContent.match(/\((\d{4})\)/);
      if (match) {
        published = match[1];
        earlierYears.add(published);
      }
    }
    const fields = Array.from(node.children, child => child.textContent);
    for (const link of node.querySelectorAll("a[href]")) {
      const doi = link.getAttribute("href").match(/10\.\d{4,9}\/[^?#\s]+/);
      if (doi) fields.push(doi[0]);
    }
    return {node, category, published, text: normalize(fields.join(" "))};
  });
  for (const y of [...earlierYears].sort().reverse()) {
    if (!Array.from(year.options).some(option => option.value === y)) {
      year.add(new Option(y + "年", y));
    }
  }

  const papers = group.querySelector(".record") && publicationYears(group, records, year, query, apply);
  function apply() {
    const terms = normalize(query.value).split(" ").filter(Boolean)
      .map(term => term.replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:)(?=10\.)/, ""));
    let shown = 0;
    for (const record of records) {
      const inYear = !year.value || [record.category, record.published].includes(year.value);
      record.node.hidden = !inYear || !terms.every(term => record.text.includes(term));
      if (!record.node.hidden) shown++;
    }
    if (papers) papers.update(shown);
    else count.textContent = shown + " / " + records.length + " 件を表示";
    empty.hidden = shown !== 0;
  }
  function clearFilters() {
    query.value = "";
    if (papers) return papers.select("");
    year.value = "";
    apply();
  }
  function revealLinkedRecord() {
    const target = document.getElementById(location.hash.slice(1));
    if (target && group.contains(target) && target.matches("[data-record][hidden]")) {
      clearFilters();
      target.scrollIntoView();
    }
  }
  reset.addEventListener("click", () => { clearFilters(); query.focus(); });
  query.addEventListener("input", event => { if (!event.isComposing) apply(); });
  query.addEventListener("compositionend", apply);
  if (!papers) year.addEventListener("change", apply);
  window.addEventListener("pageshow", apply);
  if (!papers) window.addEventListener("hashchange", revealLinkedRecord);
  apply();
  if (papers) papers.followHash();
  else revealLinkedRecord();
}
document.querySelectorAll("[data-filter-group]").forEach(initSearch);

const nav = document.querySelector(".site-header .nav");
if (nav) {
  const menu = document.createElement("button");
  menu.type = "button";
  menu.className = "menuToggle";
  menu.setAttribute("aria-controls", nav.id);
  function expand(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.textContent = open ? "閉じる ×" : "メニュー";
  }
  expand(false);
  nav.before(menu);
  menu.addEventListener("click", event => {
    event.stopPropagation();
    expand(menu.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      expand(false);
      menu.focus();
    }
  });
  document.addEventListener("click", event => {
    if (menu.getAttribute("aria-expanded") === "true") expand(false);
  });
  nav.parentElement.addEventListener("focusout", event => {
    if (event.relatedTarget && !nav.parentElement.contains(event.relatedTarget)) expand(false);
  });
}

// 横長の研究図は、画面に収めた状態からさらに拡大・スクロールできる。
function openFigure(img) {
  const dialog = document.createElement("dialog");
  const bar = document.createElement("div");
  const view = document.createElement("div");
  const pic = new Image();
  const zoom = document.createElement("button");
  const close = document.createElement("button");
  dialog.className = "photo";
  dialog.setAttribute("aria-label", img.alt || "図の拡大");
  bar.className = "photo-bar";
  view.className = "photo-view";
  view.tabIndex = 0;
  view.setAttribute("role", "region");
  view.setAttribute("aria-label", "画像表示領域");
  pic.src = img.currentSrc || img.src;
  pic.alt = img.alt;
  zoom.textContent = "さらに拡大";
  close.textContent = "閉じる ×";
  function toggleZoom() {
    const large = view.classList.toggle("large");
    zoom.textContent = large ? "全体を表示" : "さらに拡大";
    view.scrollLeft = 0;
    view.scrollTop = 0;
  }
  zoom.onclick = pic.onclick = toggleZoom;
  close.onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  dialog.onclose = () => {
    dialog.remove();
    img.focus({preventScroll:true});
  };
  bar.append(zoom, close);
  view.append(pic);
  dialog.append(bar, view);
  document.body.append(dialog);
  dialog.showModal();
  close.focus();
}

for (const img of document.querySelectorAll("main .figure img, .hero-figure img")) {
  img.tabIndex = 0;
  img.classList.add("zoomable");
  img.setAttribute("role", "button");
  img.setAttribute("aria-label", "拡大表示　" + img.alt);
  img.onclick = () => {
    if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) {
      location.assign(img.src);
    } else openFigure(img);
  };
  img.onkeydown = event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      img.click();
    }
  };
}

// ホームのタイトルは原文リンクを保持し、番号から一覧内の同じ論文へ移動する。
for (const record of document.querySelectorAll("main .record[id]")) {
  if (record.closest("[data-filter-group]")) continue;
  const number = record.querySelector(".number");
  if (!number || number.querySelector("a")) continue;
  const link = document.createElement("a");
  link.href = "publications.html#" + record.id;
  link.title = "研究業績でこの論文を表示";
  link.append(...number.childNodes);
  number.append(link);
}

function addPageTools() {
  const tools = document.createElement("nav");
  tools.className = "page-tools";
  tools.setAttribute("aria-label", "ページ操作");
  tools.innerHTML = `
    <a href="https://linktr.ee/ryonag" target="_blank" rel="noopener noreferrer"
       title="Linktree（新しいタブで開く）" aria-label="Linktree（新しいタブで開く）">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3">
        <path d="M12 1v9M2 10h20M5 3l14 14M19 3L5 17M12 16v7"/>
      </svg>
    </a>
    <button type="button" aria-label="ページ上部へ戻る" title="ページ上部へ戻る">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 11l7-7 7 7M12 4v16"/>
      </svg>
    </button>`;
  tools.querySelector("button").onclick = () => {
    const header = document.querySelector(".site-header");
    header.tabIndex = -1;
    header.focus({preventScroll:true});
    window.scrollTo({top:0, behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  };
  document.body.append(tools);
  const old = document.querySelector('.footer-bottom a[href="#main"]');
  if (old) old.remove();
}
addPageTools();

// 全8ページがあるディレクトリを基準に、同じホスト上の別サイトも区別する。
function initExternalLinks() {
  const site = new URL(".", document.baseURI);
  const rel = "noopener noreferrer";

  function update(link) {
    const http = link.protocol === "https:" || link.protocol === "http:";
    const internal = http && link.origin === site.origin &&
      (link.pathname.startsWith(site.pathname) || link.pathname === site.pathname.slice(0, -1));
    if (http && !internal) {
      if (link.target !== "_blank") link.target = "_blank";
      if (link.rel !== rel) link.rel = rel;
    } else if (link.target === "_blank" && link.rel === rel) {
      // GUIで外部リンクを内部リンクや連絡先に変更した場合に元の動作に戻す。
      link.removeAttribute("target");
      link.removeAttribute("rel");
    }
  }

  function scan(root) {
    if (root.matches("a, area")) update(root);
    root.querySelectorAll("a[href], area[href]").forEach(update);
  }

  scan(document.body);
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === "attributes") {
        if (change.target.matches("a, area")) update(change.target);
      } else {
        for (const node of change.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scan(node);
        }
      }
    }
  });
  observer.observe(document.body, {childList: true, subtree: true, attributeFilter: ["href"]});
}
initExternalLinks();
