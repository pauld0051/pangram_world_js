/*
 * Pangram World
 * Copyright c 2026 Paul S. Davis. All rights reserved.
 * See LICENSE for usage permissions.
 */
(() => {
  "use strict";
  const LIMIT = 5000000;
  const STOP = new Set((
    "a an the and or but so yet nor if as at by for from in into of on onto out to up with without " +
    "about above across after against along among around before behind below beneath beside between beyond down during " +
    "except inside near off over past since through throughout toward towards under until upon within " +
    "i me my mine myself you your yours yourself yourselves he him his himself she her hers herself it its itself " +
    "we us our ours ourselves they them their theirs themselves this that these those there here " +
    "who whom whose what which when where why how all any both each either neither every some no none other another such " +
    "am is are was were be been being have has had having do does did doing can could may might must shall should will would " +
    "not than then also only too more most less least much many few fewer several one two three " +
    "it's i'm i've i'll i'd you're you've you'll you'd he's he'll he'd she's she'll she'd we're we've we'll we'd they're they've they'll they'd " +
    "isn't aren't wasn't weren't don't doesn't didn't haven't hasn't hadn't can't couldn't won't wouldn't shouldn't couldn't " +
    "that's there's what's who's let's isn't"
  ).split(/\s+/));
  const canonical = (s, sensitive) => {
    const value = s.normalize("NFC").replace(/[’ʼ]/gu, "'").replace(/[‐‑]/gu, "-");
    return sensitive ? value : value.toLowerCase();
  };
  const WORD = /[\p{L}\p{M}\p{N}]+(?:['’ʼ\-‐‑][\p{L}\p{M}\p{N}]+)*/gu;
  const LETTER = /\p{L}/u;
  function tokenize(text, sensitive = false) {
    if (text.length > LIMIT) throw new Error("This text exceeds five million UTF-16 code units. Please analyse it in sections.");
    const tokens = [];
    let lastEnd = -1;
    for (const match of text.matchAll(WORD)) {
      if (!LETTER.test(match[0])) continue;
      const start = match.index, end = start + match[0].length;
      const gap = lastEnd < 0 ? "" : text.slice(lastEnd, start);
      const joined = lastEnd >= 0 && /^\s+$/u.test(gap) &&
        !/\n[^\S\n]*\n/u.test(gap.replace(/\r\n?/g, "\n"));
      tokens.push({word: canonical(match[0], sensitive), start, end, joined});
      lastEnd = end;
    }
    return tokens;
  }
  function matchesAt(tokens, i, words) {
    if (i + words.length > tokens.length) return false;
    for (let j = 0; j < words.length; j++) {
      const t = tokens[i + j];
      if (t.word !== words[j] || (j > 0 && !t.joined)) return false;
    }
    return true;
  }
  function frequencies(tokens, size) {
    if (![1, 2, 3, 4].includes(size)) throw new Error("Invalid phrase length.");
    const result = new Map();
    for (let i = 0; i + size <= tokens.length; i++) {
      let key = tokens[i].word;
      let valid = true;
      for (let j = 1; j < size; j++) {
        const t = tokens[i + j];
        if (!t.joined) { valid = false; break; }
        key += " " + t.word;
      }
      if (valid) result.set(key, (result.get(key) || 0) + 1);
    }
    return result;
  }
  function parseWatch(raw, sensitive) {
    if (raw.length > 20000) throw new Error("The watch list is too long. Use up to 100 items.");
    const items = new Map();
    for (const item of raw.split(/[,\r\n]+/u)) {
      const label = item.trim();
      if (!label) continue;
      const ts = tokenize(label, sensitive);
      if (label.length > 120 || ts.length > 8 || !ts.length ||
          ts[0].start !== 0 || ts.at(-1).end !== label.length || ts.slice(1).some(t => !t.joined)) {
        throw new Error("Each watch-list item must be one to eight words, without surrounding punctuation or standalone numbers (maximum 120 characters).");
      }
      const words = ts.map(t => t.word), key = words.join(" ");
      if (!items.has(key)) items.set(key, words);
      if (items.size > 100) throw new Error("Use up to 100 distinct watch-list items.");
    }
    return items;
  }
  function watchCounts(tokens, items) {
    const byFirst = new Map(), counts = new Map();
    for (const [key, words] of items) {
      counts.set(key, 0);
      if (!byFirst.has(words[0])) byFirst.set(words[0], []);
      byFirst.get(words[0]).push([key, words]);
    }
    for (let i = 0; i < tokens.length; i++) {
      const candidates = byFirst.get(tokens[i].word);
      if (!candidates) continue;
      for (const [key, words] of candidates) {
        if (matchesAt(tokens, i, words)) counts.set(key, counts.get(key) + 1);
      }
    }
    return counts;
  }
  function findMatches(tokens, key) {
    const words = key.split(" "), positions = [];
    for (let i = 0; i < tokens.length; i++) {
      if (matchesAt(tokens, i, words)) positions.push(i);
    }
    return {positions, length: words.length};
  }
  function commonOnly(key) {
    return key.split(" ").every(word => STOP.has(word.toLowerCase()));
  }
  function rate(count, total) { return total ? count * 1000 / total : 0; }
  function csv(rows, total, delimiter = ",") {
    const escape = s => {
      // Guard spreadsheet formulas, even if future token rules allow them.
      s = String(s);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return delimiter === "," ? '"' + s.replace(/"/g, '""') + '"' : s.replace(/[\t\r\n]/g, " ");
    };
    return [["Word or phrase", "Count", "Occurrences per 1000 words"],
      ...rows.map(([key, count]) => [key, count, rate(count, total).toFixed(6)])]
      .map(row => row.map(escape).join(delimiter)).join("\r\n");
  }
  // Export only for the local installer tests; normal browser execution continues below.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { tokenize, canonical, frequencies, parseWatch, watchCounts, findMatches, commonOnly, rate, csv, LIMIT };
    return;
  }
  const $ = id => document.getElementById("wf-" + id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const display = new Intl.NumberFormat("en-GB");
  const collator = new Intl.Collator("en-GB", {numeric: true});
  let state = null, filtered = [], watchRows = [], page = 0, context = null, revision = 0;
  const number = n => display.format(n);
  const showRate = n => {
    if (n === 0) return "0";
    if (n < 0.001) return "<0.001";
    return n.toLocaleString("en-GB", {maximumFractionDigits: 3});
  };
  function status(msg) { $("status").textContent = msg; }
  function clearContext() {
    context = null;
    $("context-status").textContent = "Choose a word or phrase from either table to see how it is used.";
    $("context-rows").replaceChildren();
    $("context-controls").hidden = true;
  }
  function invalidate(msg = "Text or case settings changed. Select Analyse text to update the results.") {
    revision++;
    state = null; filtered = []; watchRows = []; page = 0;
    $("results").hidden = true;
    $("rows").replaceChildren(); $("watch-rows").replaceChildren();
    $("total").textContent = "0"; $("unique").textContent = "0"; $("diversity").textContent = "0%";
    clearContext();
    $("analyse").disabled = false;
    status(msg);
  }
  function rowFor(key, count, max, kind) {
    const tr = el("tr"), name = el("td");
    const button = el("button", key, "wf-result-link");
    button.type = "button";
    button.addEventListener("click", () => selectContext(key, kind, button));
    name.append(button); tr.append(name, el("td", number(count)), el("td", showRate(rate(count, state.tokens.length))));
    if (kind === "frequency") {
      const td = el("td"), track = el("span", undefined, "wf-bar-track");
      track.setAttribute("aria-hidden", "true");
      const bar = el("span", undefined, "wf-bar");
      bar.style.width = (max ? count / max * 100 : 0) + "%";
      track.append(bar); td.append(track); tr.append(td);
    }
    return tr;
  }
  function emptyRow(tbody, text, columns) {
    const tr = el("tr"), cell = el("td", text, "wf-note");
    cell.colSpan = columns; tr.append(cell); tbody.replaceChildren(tr);
  }
  function filterResults(reset = true) {
    if (!state) return;
    if (reset) page = 0;
    const min = Number($("min").value), size = Number($("size").value);
    const query = canonical($("search").value, state.sensitive).trim().replace(/\s+/gu, " ");
    const stop = $("stop").checked;
    if (state.size !== size) {
      state.size = size;
      state.counts = size === 1 ? state.single : frequencies(state.tokens, size);
    }
    filtered = [...state.counts].filter(([key, value]) => value >= min && (!stop || !commonOnly(key)) && key.includes(query));
    const order = $("sort").value;
    filtered.sort((a, b) => order === "az" ? collator.compare(a[0], b[0]) :
      (order === "asc" ? a[1] - b[1] : b[1] - a[1]) || collator.compare(a[0], b[0]));
    renderPage();
  }
  function renderPage() {
    if (!state) return;
    const limit = Number($("page-size").value);
    const pages = Math.max(1, Math.ceil(filtered.length / limit));
    page = Math.max(0, Math.min(page, pages - 1));
    const from = page * limit, to = Math.min(from + limit, filtered.length);
    let max = 0;
    for (const [,n] of filtered) if (n > max) max = n;
    const body = $("rows");
    if (filtered.length) {
      const frag = document.createDocumentFragment();
      for (const [key, count] of filtered.slice(from, to)) frag.append(rowFor(key, count, max, "frequency"));
      body.replaceChildren(frag);
    } else emptyRow(body, "No matching results. Try changing the filters or lowering the minimum occurrence count.", 4);
    $("frequency-status").textContent = filtered.length ? "Showing " + number(from + 1) + " to " + number(to) + " of " + number(filtered.length) + " matching results. Copy or CSV exports all matching rows." : "No matching results.";
    $("page").textContent = (page + 1) + " / " + pages;
    $("prev").disabled = page === 0;
    $("next").disabled = page >= pages - 1;
    $("copy").disabled = $("csv").disabled = filtered.length === 0;
  }
  function checkWatch() {
    watchRows = [];
    $("watch-csv").disabled = true;
    if (context?.kind === "watch") clearContext();
    if (!state) return;
    try {
      const items = parseWatch($("watch").value, state.sensitive);
      watchRows = [...watchCounts(state.tokens, items)];
      watchRows.sort((a,b) => b[1] - a[1] || collator.compare(a[0],b[0]));
      if (watchRows.length) {
        const frag = document.createDocumentFragment();
        for (const [key, count] of watchRows) frag.append(rowFor(key, count, 0, "watch"));
        $("watch-rows").replaceChildren(frag);
        $("watch-status").textContent = number(watchRows.length) + " watch-list items checked; exact word and phrase matches only.";
        $("watch-csv").disabled = false;
      } else {
        emptyRow($("watch-rows"), "Add words or short phrases and select Check watch list.", 3);
        $("watch-status").textContent = "No watch-list items entered.";
      }
    } catch (error) {
      emptyRow($("watch-rows"), "No watch-list results.", 3);
      $("watch-status").textContent = error.message;
    }
  }
  function selectContext(key, kind, button) {
    if (!state) return;
    const found = findMatches(state.tokens, key);
    context = {...found, key, kind, button, shown: 0};
    $("context-rows").replaceChildren();
    $("context-controls").hidden = false;
    renderContexts();
    $("context").focus({preventScroll: true});
    $("context").scrollIntoView({block: "start"});
  }
  function renderContexts() {
    if (!state || !context) return;
    const {positions, length, key} = context;
    const end = Math.min(context.shown + 50, positions.length);
    const frag = document.createDocumentFragment();
    for (let j = context.shown; j < end; j++) {
      const i = positions[j];
      const first = state.tokens[i], last = state.tokens[i + length - 1];
      const start = Math.max(0, first.start - 85), finish = Math.min(state.text.length, last.end + 85);
      const li = el("li");
      li.append(document.createTextNode((start ? "…" : "") + state.text.slice(start, first.start)),
        el("mark", state.text.slice(first.start, last.end)),
        document.createTextNode(state.text.slice(last.end, finish) + (finish < state.text.length ? "…" : "")));
      frag.append(li);
    }
    $("context-rows").append(frag);
    context.shown = end;
    $("context-status").textContent = '“' + key + '”: ' + number(positions.length) + ' occurrence' + (positions.length === 1 ? "" : "s") + (positions.length ? ". Showing the first " + number(end) + " in manuscript order." : ". No exact matches.");
    $("context-more").disabled = end >= positions.length;
  }
  function analyse() {
    const text = $("text").value;
    invalidate("Analysing text locally…");
    const token = revision, sensitive = $("case").checked;
    $("analyse").disabled = true;
    setTimeout(() => {
      if (revision !== token) return;
      try {
        const tokens = tokenize(text, sensitive);
        if (!tokens.length) { status("No words found. Enter text containing letters."); return; }
        const single = frequencies(tokens, 1);
        state = {text, tokens, sensitive, single, size: 1, counts: single};
        $("total").textContent = number(tokens.length);
        $("unique").textContent = number(single.size);
        $("diversity").textContent = (100 * single.size / tokens.length).toFixed(1) + "%";
        filterResults();
        checkWatch();
        $("results").hidden = false;
        status("Analysed " + number(tokens.length) + " words. Results are ready below.");
      } catch (error) {
        invalidate("Could not analyse text: " + error.message);
      } finally { $("analyse").disabled = false; }
    }, 20);
  }
  function download(rows, filename, msg) {
    if (!state || !rows.length) return;
    const blob = new Blob(["\uFEFF", csv(rows, state.tokens.length)], {type: "text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob), a = el("a");
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    msg.textContent = "CSV export created (" + number(rows.length) + " rows).";
  }
  async function copy() {
    if (!state || !filtered.length) return;
    const report = csv(filtered, state.tokens.length, "\t"), rev = revision;
    try {
      // Clipboard access is deliberate and only triggered by the user's button.
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(report);
      else {
        const temporary = el("textarea", report);
        temporary.value = report;
        temporary.style.position = "fixed"; temporary.style.opacity = "0";
        document.body.append(temporary); temporary.select();
        try { if (!document.execCommand("copy")) throw new Error("Copy failed"); }
        finally { temporary.remove(); $("copy").focus(); }
      }
      if (revision === rev) $("frequency-status").textContent = "Copied " + number(filtered.length) + " filtered rows.";
    } catch {
      if (revision === rev) $("frequency-status").textContent = "Clipboard access was unavailable. Use Download CSV instead.";
    }
  }
  $("analyse").addEventListener("click", analyse);
  $("text").addEventListener("input", () => invalidate());
  $("case").addEventListener("change", () => invalidate());
  for (const id of ["size", "min", "sort", "stop"]) $(id).addEventListener("change", () => filterResults());
  $("search").addEventListener("input", () => filterResults());
  $("page-size").addEventListener("change", () => { page = 0; renderPage(); });
  $("prev").addEventListener("click", () => { page--; renderPage(); });
  $("next").addEventListener("click", () => { page++; renderPage(); });
  $("watch").addEventListener("input", () => {
    watchRows = []; $("watch-csv").disabled = true;
    emptyRow($("watch-rows"), "Select Check watch list to update these results.", 3);
    $("watch-status").textContent = "Watch list changed.";
    if (context?.kind === "watch") clearContext();
  });
  $("check").addEventListener("click", checkWatch);
  $("context-more").addEventListener("click", renderContexts);
  $("context-back").addEventListener("click", () => {
    if (!context) return;
    if (context.button.isConnected) { context.button.focus(); context.button.scrollIntoView({block: "center"}); }
    else document.getElementById(context.kind === "watch" ? "wf-watch-title" : "wf-frequency-title").scrollIntoView({block: "start"});
  });
  $("copy").addEventListener("click", copy);
  $("csv").addEventListener("click", () => download(filtered, "pangram-world-word-frequencies.csv", $("frequency-status")));
  $("watch-csv").addEventListener("click", () => download(watchRows, "pangram-world-crutch-words.csv", $("watch-status")));
  $("example").addEventListener("click", () => {
    if ($("text").value.trim() && !window.confirm("Replace your current manuscript with the example?")) return;
    $("text").value = "Mara looked at the door. She sighed. For a moment she just stood there. She looked at the window, then looked at the door again. Really, she thought, this was just another ordinary morning.\n\nFor a moment she thought she heard someone. She sighed again. She wasn't really sure. Perhaps it was just the wind.";
    analyse();
  });
  $("clear").addEventListener("click", () => {
    $("text").value = ""; $("file").value = ""; $("search").value = "";
    invalidate("Manuscript cleared from the tool."); $("text").focus();
  });
  $("file").addEventListener("change", async () => {
    const file = $("file").files?.[0];
    $("file").value = "";
    if (!file) return;
    if (!/\.txt$/i.test(file.name)) { status("Choose a UTF-8 .txt file."); return; }
    if (file.size > LIMIT * 4 + 3) { status("This file is too large. Split it into smaller text files."); return; }
    if ($("text").value.trim() && !window.confirm("Replace your current manuscript with this file?")) return;
    const token = ++revision;
    $("analyse").disabled = false;
    status("Reading the text file locally…");
    try {
      const text = new TextDecoder("utf-8", {fatal:true}).decode(await file.arrayBuffer());
      if (revision !== token) return;
      if (text.length > LIMIT) { status("This file exceeds five million UTF-16 code units. Please split it into smaller sections."); return; }
      $("text").value = text;
      analyse();
    } catch {
      if (revision === token) status("Cannot read this file as UTF-8 plain text. Re-save it as UTF-8 .txt and try again.");
    }
  });
  invalidate("Paste text or open a file to begin.");
})();
