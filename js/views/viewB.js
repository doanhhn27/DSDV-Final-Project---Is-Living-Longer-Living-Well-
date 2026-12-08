/* viewB.js - Design B: horizontal dumbbell comparison (many countries)
   Owner: Student 3
   Needs: d3 v7 (global `d3`), rows from data.js, and shared state from state.js.
   Row shape: {iso3, country, year, le:{both,female,male}, hale:{both,female,male}}, missing = null
   Reads state: {sex, year, compareCountries, sortBy}. Writes state only via setState().
   Usage:  ViewB.init({ container: "#view-b", data: DATA, getState, setState, subscribe });
*/
(function () {
  "use strict";

  const COLORS = { le: "#1f77b4", hale: "#ff7f0e", gap: "#9aa0a6", ghost: "#c8c8c8" };
  const GHOST_YEAR = 2000;     // ghost dots always show this year
  const FONT = 18;                         // country names, axis labels and axis title (px). Change only this
  const ROW_H = Math.round(FONT * 2);      // row height follows the font size
  const M = { top: Math.round(FONT * 3.5), right: 32, bottom: 14,
              left: Math.round(FONT * 13.5) };   // left: room for ~24 characters of country name
  const DOT_R = FONT * 0.4;
  const NAME_MAX = 24;                     // longer names are cut with "\u2026" (full name is in the tooltip)
  const MAX_COUNTRIES = 30;  // limit for the multi-country picker
  const MOVE_MS = 500;         // keep below the slider's play interval
  const SEX_LABEL = { both: "Both sexes", female: "Female", male: "Male" };
  const SORT_OPTIONS = [
    { key: "gap", label: "Healthy gap (largest first)" },
    { key: "le", label: "LE (highest first)" },
    { key: "hale", label: "HALE (highest first)" },
    { key: "name", label: "Name (A\u2013Z)" }
  ];

  let container, svg, gGrid, gAxis, gMain, axisTitle, emptyNote, sortSelect, keepBox;
  let countryInput, countryStatus, chipBox;
  let allCountries = [];     // [{iso3, name}] sorted by name
  let getState, setState;
  let byCountry = new Map();   // iso3 -> Map(year -> row)
  let names = new Map();       // iso3 -> country name
  const xScale = d3.scaleLinear();   // domain fixed over all years and sexes
  let keepOrder = false;
  let frozen = { sig: null, order: [] };
  let current = { year: null, sex: "both" };
  let lastWidth = 0;
  let showLegend = true;

  /* ---------- data ---------- */
  function indexData(data) {
    byCountry = new Map();
    names = new Map();
    let lo = Infinity, hi = -Infinity;
    data.forEach(function (r) {
      if (!byCountry.has(r.iso3)) byCountry.set(r.iso3, new Map());
      byCountry.get(r.iso3).set(+r.year, r);
      names.set(r.iso3, r.country);
      ["le", "hale"].forEach(function (k) {
        ["both", "female", "male"].forEach(function (s) {
          const v = r[k] && r[k][s];
          if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
        });
      });
    });
    // Fixed x axis: the same scale for every year so movement is comparable.
    xScale.domain([Math.floor(lo / 5) * 5, Math.ceil(hi / 5) * 5]);
    allCountries = Array.from(names, function (e) { return { iso3: e[0], name: e[1] }; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  // LE, HALE and gap for one country-year-sex. A pair with a missing value counts as no data.
  function pick(iso3, year, sex) {
    const r = byCountry.get(iso3) && byCountry.get(iso3).get(year);
    const le = r && r.le ? r.le[sex] : null;
    const hale = r && r.hale ? r.hale[sex] : null;
    const ok = le != null && hale != null;
    return { le: ok ? le : null, hale: ok ? hale : null, gap: ok ? le - hale : null };
  }

  /* ---------- DOM ---------- */
  function buildDom() {
    container.classed("view-b", true).html("");

    const controls = container.append("div").attr("class", "vb-controls")
      .style("display", "flex").style("flex-wrap", "wrap").style("gap", "8px 20px")
      .style("align-items", "center").style("margin-bottom", "6px");

    // Multi-country picker: type a name and pick it from the list (or press Enter); remove with the x.
    const picker = controls.append("div").attr("class", "vb-picker")
      .style("display", "flex").style("flex-wrap", "wrap").style("align-items", "center")
      .style("gap", "8px 10px").style("flex-basis", "100%");
    picker.append("label").attr("for", "vb-country-input").style("font-weight", "600").text("Add country");
    countryInput = picker.append("input").attr("id", "vb-country-input").attr("type", "text")
      .attr("list", "vb-country-list").attr("autocomplete", "off")
      .attr("placeholder", "Type to search, then pick")
      .style("margin", "0").style("padding", "6px 10px").style("width", "260px");
    picker.append("datalist").attr("id", "vb-country-list").selectAll("option").data(allCountries)
      .join("option").attr("value", function (d) { return d.name; });
    countryInput.on("input", function (ev) {
      // Typing is ignored; choosing from the list fires an input event with no "insertText" type.
      if (!ev.inputType || ev.inputType === "insertReplacementText") addByName(this.value, false);
    });
    countryInput.on("change", function () { addByName(this.value, false); });
    countryInput.on("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); addByName(this.value, true); }
    });
    picker.append("button").attr("type", "button").attr("class", "vb-clear").text("Clear all")
      .style("padding", "5px 10px").style("font-size", "13px")
      .on("click", function () { setState({ compareCountries: [] }); });
    countryStatus = picker.append("span").attr("class", "vb-status").attr("aria-live", "polite")
      .style("font-size", "13px").style("color", "#5f6b76");
    chipBox = controls.append("div").attr("class", "vb-chips")
      .style("flex-basis", "100%").style("display", "flex").style("flex-wrap", "wrap").style("gap", "6px");

    const sortLabel = controls.append("label").attr("class", "vb-sort").text("Sort by ");
    sortSelect = sortLabel.append("select").attr("aria-label", "Sort countries by");
    sortSelect.selectAll("option").data(SORT_OPTIONS).join("option")
      .attr("value", function (d) { return d.key; })
      .text(function (d) { return d.label; });
    sortSelect.on("change", function (ev) { setState({ sortBy: ev.target.value }); });

    const keepLabel = controls.append("label").attr("class", "vb-keep");
    keepBox = keepLabel.append("input").attr("type", "checkbox")
      .style("margin", "0 4px 0 0").style("padding", "0").style("border", "none");
    keepLabel.append("span").text(" Keep order while the year changes");
    keepBox.on("change", function (ev) {
      keepOrder = ev.target.checked;
      frozen.sig = null;               // re-freeze from the current year
      render(getState());
    });

    if (showLegend) controls.append("div").attr("class", "vb-legend").style("font-size", "12px").html(
      '<span style="color:' + COLORS.le + '">\u25CF</span> LE &nbsp; ' +
      '<span style="color:' + COLORS.hale + '">\u25CF</span> HALE &nbsp; ' +
      '<span style="color:' + COLORS.gap + '">\u2501</span> healthy gap &nbsp; ' +
      '<span>\u25CB</span> ' + GHOST_YEAR);

    emptyNote = container.append("div").attr("class", "vb-empty")
      .style("display", "none").style("padding", "16px 0").style("color", "#666")
      .text("Add one or more countries above to compare them.");

    svg = container.append("svg").attr("role", "img")
      .attr("aria-label", "Dumbbell chart comparing life expectancy and healthy life expectancy by country")
      .style("font", FONT + "px sans-serif").style("max-width", "100%");
    gGrid = svg.append("g").attr("class", "vb-grid");
    gAxis = svg.append("g").attr("class", "vb-axis");
    axisTitle = svg.append("text").attr("class", "vb-axis-title").attr("y", FONT + 2).attr("font-size", FONT)
      .attr("text-anchor", "middle").attr("fill", "#444").text("Age (years)");
    gMain = svg.append("g").attr("class", "vb-rows");
  }

  /* ---------- sorting ---------- */
  function sortRows(rows, sortBy) {
    const keys = {
      gap: function (r) { return r.gap; },
      le: function (r) { return r.le; },
      hale: function (r) { return r.hale; },
      name: function (r) { return r.country; }
    };
    const key = keys[sortBy] || keys.gap;
    const asc = sortBy === "name";
    return rows.slice().sort(function (a, b) {
      const A = key(a), B = key(b);
      if (A == null && B == null) return d3.ascending(a.country, b.country);
      if (A == null) return 1;                      // missing data goes last
      if (B == null) return -1;
      return asc ? d3.ascending(A, B) : d3.descending(A, B);
    });
  }

  // Two modes: re-sort every year, or keep the order frozen until sort/sex/countries change.
  function orderRows(rows, sortBy, sex, ids) {
    const sig = [sortBy, sex, ids.join(",")].join("|");
    if (keepOrder && frozen.sig === sig) {
      const pos = new Map(frozen.order.map(function (id, i) { return [id, i]; }));
      return rows.slice().sort(function (a, b) { return pos.get(a.iso3) - pos.get(b.iso3); });
    }
    const sorted = sortRows(rows, sortBy);
    frozen = { sig: sig, order: sorted.map(function (d) { return d.iso3; }) };
    return sorted;
  }

  /* ---------- tooltip: shared Tooltip.attach (Student 1) if present, else a simple fallback ---------- */
  let fallback = null;
  function showTip(html, ev) {
    if (!fallback) {
      fallback = d3.select("body").append("div").attr("class", "vb-tip")
        .style("position", "fixed").style("pointer-events", "none").style("z-index", 1000)
        .style("background", "rgba(30,30,30,.92)").style("color", "#fff")
        .style("padding", "6px 9px").style("border-radius", "4px")
        .style("font", "12px sans-serif").style("opacity", 0);
    }
    fallback.html(html).style("left", ev.clientX + 14 + "px").style("top", ev.clientY + 14 + "px")
      .style("opacity", 1);
  }
  function hideTip() { if (fallback) fallback.style("opacity", 0); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Axis label: drop a trailing "(the)" and shorten very long official names (full name stays in the tooltip).
  function shortName(name) {
    const n = String(name).replace(/ \(the\)$/, "");
    return n.length > NAME_MAX ? n.slice(0, NAME_MAX - 1) + "\u2026" : n;
  }
  function f1(v) { return v == null ? "\u2013" : v.toFixed(1); }
  function signed(v) { return (v > 0 ? "+" : "") + v.toFixed(1); }

  function tipHtml(d) {
    const head = "<strong>" + esc(d.country) + "</strong> \u00B7 " + current.year +
      " \u00B7 " + SEX_LABEL[current.sex];
    if (d.le == null) return head + "<br>No data for this year";
    let s = head + "<br>LE: " + f1(d.le) + " yrs<br>HALE: " + f1(d.hale) +
      " yrs<br>Healthy gap: " + f1(d.gap) + " yrs";
    if (current.year !== GHOST_YEAR && d.ghost.gap != null) {
      s += "<br><span style='opacity:.8'>Gap change since " + GHOST_YEAR + ": " +
        signed(d.gap - d.ghost.gap) + " yrs</span>";
    } else if (current.year !== GHOST_YEAR) {
      s += "<br><span style='opacity:.8'>No " + GHOST_YEAR + " baseline, so no ghost dots</span>";
    }
    return s;
  }

  // Usable width of the container (clientWidth includes padding, which the svg must not use).
  function usableWidth(node) {
    const cs = getComputedStyle(node);
    return node.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  }

  /* ---------- country picker ---------- */
  function plainName(name) { return String(name).replace(/ \(the\)$/, ""); }

  function findCountry(text, allowPartial) {
    const q = text.trim().toLowerCase();
    if (!q) return null;
    const exact = allCountries.filter(function (c) {
      return c.name.toLowerCase() === q || plainName(c.name).toLowerCase() === q;
    });
    if (exact.length) return exact[0];
    if (!allowPartial) return null;
    const part = allCountries.filter(function (c) { return c.name.toLowerCase().indexOf(q) !== -1; });
    return part.length === 1 ? part[0] : null;          // Enter adds only when the match is unique
  }

  function addByName(text, allowPartial) {
    const c = findCountry(text, allowPartial);
    if (!c) {
      if (allowPartial && text.trim()) countryStatus.text("No single match. Pick a name from the list.");
      return;
    }
    const cur = getState().compareCountries || [];
    countryInput.property("value", "");
    if (cur.indexOf(c.iso3) !== -1) { countryStatus.text(plainName(c.name) + " is already selected."); return; }
    if (cur.length >= MAX_COUNTRIES) {
      countryStatus.text("Limit of " + MAX_COUNTRIES + " reached. Remove one first.");
      return;
    }
    setState({ compareCountries: cur.concat(c.iso3) });
  }

  function removeCountry(iso3) {
    setState({ compareCountries: (getState().compareCountries || []).filter(function (id) { return id !== iso3; }) });
  }

  function renderChips(ids) {
    const chips = chipBox.selectAll("span.vb-chip").data(ids, function (d) { return d; });
    chips.exit().remove();
    const enter = chips.enter().append("span").attr("class", "vb-chip")
      .style("display", "inline-flex").style("align-items", "center").style("gap", "2px")
      .style("padding", "3px 6px 3px 12px").style("border-radius", "14px")
      .style("background", "#eef2f6").style("border", "1px solid #d7dce1").style("font-size", Math.min(FONT, 16) + "px");
    enter.append("span").attr("class", "vb-chip-name");
    enter.append("button").attr("type", "button").attr("class", "vb-chip-x").text("\u00D7")
      .style("border", "none").style("background", "transparent").style("padding", "0 4px")
      .style("font-size", "18px").style("line-height", "1").style("cursor", "pointer").style("color", "#555");
    const all = enter.merge(chips).order();
    all.select(".vb-chip-name").text(function (d) { return plainName(names.get(d)); })
      .attr("title", function (d) { return names.get(d); });
    all.select(".vb-chip-x").attr("aria-label", function (d) { return "Remove " + names.get(d); })
      .on("click", function (ev, d) { removeCountry(d); });
    countryStatus.text(ids.length + " of " + MAX_COUNTRIES + " selected");
  }

  /* ---------- render ---------- */
  function render(state) {
    if (!svg || !state) return;
    const sex = state.sex || "both";
    const year = +state.year;
    const sortBy = state.sortBy || "gap";
    const ids = (state.compareCountries || []).filter(function (id) { return byCountry.has(id); });
    current = { year: year, sex: sex };

    sortSelect.property("value", sortBy);
    emptyNote.style("display", ids.length ? "none" : null);
    renderChips(ids);

    const cw = usableWidth(container.node());
    if (cw <= 0) return;                       // view is hidden (e.g. user is on view A or C): draw when shown
    lastWidth = cw;
    const width = Math.max(480, cw);
    const innerW = width - M.left - M.right;
    const n = ids.length;
    svg.attr("width", width).attr("height", M.top + n * ROW_H + M.bottom);
    xScale.range([0, innerW]);

    const rows = ids.map(function (id) {
      return Object.assign({ iso3: id, country: names.get(id) }, pick(id, year, sex),
        { ghost: pick(id, GHOST_YEAR, sex) });
    });
    const order = orderRows(rows, sortBy, sex, ids);
    const yPos = new Map(order.map(function (d, i) { return [d.iso3, i * ROW_H + ROW_H / 2]; }));

    // fixed axis + light vertical gridlines
    gAxis.attr("transform", "translate(" + M.left + "," + M.top + ")")
      .call(d3.axisTop(xScale).ticks(Math.max(4, Math.floor(innerW / (FONT * 5)))).tickSize(-n * ROW_H).tickPadding(8));
    gAxis.attr("font-size", FONT);
    gAxis.select(".domain").remove();
    gAxis.selectAll(".tick line").attr("stroke", "#e6e6e6");
    axisTitle.attr("x", M.left + innerW / 2);

    const t = d3.transition().duration(MOVE_MS).ease(d3.easeCubicOut);
    gMain.attr("transform", "translate(" + M.left + "," + M.top + ")");

    const sel = gMain.selectAll("g.row").data(order, function (d) { return d.iso3; });
    sel.exit().transition(t).style("opacity", 0).remove();

    const enter = sel.enter().append("g").attr("class", "row").style("opacity", 0)
      .attr("transform", function (d) { return "translate(0," + yPos.get(d.iso3) + ")"; });
    enter.append("text").attr("class", "name").attr("x", -10).attr("dy", "0.32em")
      .attr("text-anchor", "end").attr("fill", "#222")
      .text(function (d) { return shortName(d.country); });
    enter.append("line").attr("class", "ghost-line").attr("stroke", COLORS.ghost)
      .attr("stroke-width", 2).attr("stroke-dasharray", "3 3").attr("x1", 0).attr("x2", 0);
    enter.append("line").attr("class", "gap-line").attr("stroke", COLORS.gap)
      .attr("stroke-width", 5).attr("stroke-linecap", "round").attr("x1", 0).attr("x2", 0);
    enter.append("circle").attr("class", "ghost-hale").attr("r", DOT_R).attr("cx", 0)
      .attr("fill", "#fff").attr("stroke", COLORS.hale).attr("stroke-width", 1.5);
    enter.append("circle").attr("class", "ghost-le").attr("r", DOT_R).attr("cx", 0)
      .attr("fill", "#fff").attr("stroke", COLORS.le).attr("stroke-width", 1.5);
    enter.append("circle").attr("class", "dot-hale").attr("r", DOT_R).attr("cx", 0)
      .attr("fill", COLORS.hale);
    enter.append("circle").attr("class", "dot-le").attr("r", DOT_R).attr("cx", 0)
      .attr("fill", COLORS.le);
    enter.append("text").attr("class", "no-data").attr("dy", "0.32em")
      .attr("text-anchor", "middle").attr("fill", "#999").attr("font-style", "italic")
      .style("opacity", 0).text("no data");
    enter.append("rect").attr("class", "hit").attr("fill", "transparent")
      .attr("y", -ROW_H / 2).attr("height", ROW_H);

    const all = enter.merge(sel);
    all.transition(t).style("opacity", 1)
      .attr("transform", function (d) { return "translate(0," + yPos.get(d.iso3) + ")"; });

    all.each(function (d) {
      const g = d3.select(this);                  // g.select() passes the new datum down
      const has = d.le != null;
      const showGhost = has && year !== GHOST_YEAR && d.ghost.le != null;
      const place = function (cls, attrs, show) {
        let tr = g.select(cls).transition(t).style("opacity", show ? 1 : 0);
        if (show) Object.keys(attrs).forEach(function (k) { tr = tr.attr(k, attrs[k]); });
      };
      place(".gap-line", { x1: has ? xScale(d.hale) : 0, x2: has ? xScale(d.le) : 0 }, has);
      place(".dot-hale", { cx: has ? xScale(d.hale) : 0 }, has);
      place(".dot-le", { cx: has ? xScale(d.le) : 0 }, has);
      place(".ghost-line", {
        x1: showGhost ? xScale(d.ghost.hale) : 0, x2: showGhost ? xScale(d.ghost.le) : 0
      }, showGhost);
      place(".ghost-hale", { cx: showGhost ? xScale(d.ghost.hale) : 0 }, showGhost);
      place(".ghost-le", { cx: showGhost ? xScale(d.ghost.le) : 0 }, showGhost);
      g.select(".no-data").attr("x", innerW / 2).transition(t).style("opacity", has ? 0 : 1);
      const hit = g.select(".hit").attr("x", -M.left).attr("width", width);
      if (window.Tooltip && typeof window.Tooltip.attach === "function") {
        // Shared tooltip: re-attaching on every render is safe (it assigns on... handlers).
        hit.each(function () {
          window.Tooltip.attach(this, function () { return { iso3: d.iso3, year: current.year }; });
        });
      } else {
        hit.on("mouseover mousemove", function (ev) { showTip(tipHtml(d), ev); })
          .on("mouseout", hideTip);
      }
    });
  }

  /* ---------- public API ---------- */
  function debounce(fn, ms) {
    let id;
    return function () { clearTimeout(id); id = setTimeout(fn, ms); };
  }

  function init(opts) {
    container = d3.select(opts.container);
    showLegend = opts.legend !== false;
    getState = opts.getState;
    setState = opts.setState;
    indexData(opts.data);
    buildDom();
    if (typeof opts.subscribe === "function") opts.subscribe(render);
    const redraw = debounce(function () {
      const w = usableWidth(container.node());
      if (w > 0 && w !== lastWidth) render(getState());
    }, 100);
    if (typeof ResizeObserver === "function") new ResizeObserver(redraw).observe(container.node());
    else window.addEventListener("resize", redraw);
    render(getState());
  }

  // Plugs into app.js: App.views[state.view].render(box, state). Needs state.js loaded before this file.
  if (window.App && typeof window.App.registerView === "function") {
    window.App.registerView("B", {
      render: function (box, state) {
        if (!container || container.node() !== box) {
          init({ container: box, data: window.App.data, getState: window.App.getState,
                 setState: window.App.setState, legend: false });   // app.js calls render itself
        } else {
          render(state);
        }
      }
    });
  }

  window.ViewB = { init: init, render: function () { render(getState()); }, GHOST_YEAR: GHOST_YEAR };
})();
