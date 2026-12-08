/* slider.js - shared year slider with play/pause (used by Design B and Design C)
   Owner: Student 3
   Needs: d3 v7 and shared state from state.js. Writes state only via setState({ year }).
   Create ONE instance and place it above both views.
   Usage:  YearSlider.init({ container: "#year-slider", getState, setState, subscribe });
   Options: minYear (2000), maxYear (2021), interval in ms between frames (900).
*/
(function () {
  "use strict";

  const DEFAULTS = { minYear: 2000, maxYear: 2021, interval: 900 };

  function init(opts) {
    const cfg = Object.assign({}, DEFAULTS, opts);
    const getState = cfg.getState, setState = cfg.setState;
    const minYear = cfg.minYear, maxYear = cfg.maxYear;
    let timer = null;
    let startTimer = null;

    if (getState().year == null) setState({ year: maxYear });   // start on the latest year

    const root = d3.select(cfg.container).classed("year-slider", true).html("");
    const yearLabel = root.append("div").attr("class", "ys-year").attr("aria-live", "polite")
      .style("font-size", "48px").style("font-weight", "700").style("line-height", "1")
      .style("font-variant-numeric", "tabular-nums").style("margin-bottom", "6px");

    const row = root.append("div").attr("class", "ys-row")
      .style("display", "flex").style("align-items", "center").style("gap", "12px");
    const btn = row.append("button").attr("type", "button").attr("class", "ys-play")
      .style("min-width", "84px");
    const input = row.append("input").attr("type", "range").attr("class", "ys-range")
      .attr("min", minYear).attr("max", maxYear).attr("step", 1)
      .attr("aria-label", "Year").style("flex", "1")
      .style("margin", "0").style("padding", "0").style("border", "none");   // ignore the page-wide input style

    const ticks = root.append("div").attr("class", "ys-ticks")
      .style("display", "flex").style("justify-content", "space-between")
      .style("font-size", "12px").style("color", "#666").style("margin", "2px 0 0 96px");
    ticks.append("span").text(minYear);
    ticks.append("span").text(maxYear);

    function setBtn(isPlaying) {
      btn.text(isPlaying ? "\u23F8 Pause" : "\u25B6 Play")
        .attr("aria-label", isPlaying ? "Pause animation" : "Play animation")
        .attr("aria-pressed", isPlaying ? "true" : "false");
    }

    function pause() {
      if (timer !== null) clearInterval(timer);
      if (startTimer !== null) clearTimeout(startTimer);
      timer = null;
      startTimer = null;
      setBtn(false);
    }

    function advance() {
      const y = getState().year;
      if (y >= maxYear) { pause(); return; }
      setState({ year: y + 1 });
      if (getState().year >= maxYear) pause();
    }

    function play() {
      if (timer !== null || startTimer !== null) return;
      if (getState().year >= maxYear) setState({ year: minYear });  // every playback starts at the first year
      setBtn(true);
      startTimer = setTimeout(function () {
        startTimer = null;
        if (!root.node().offsetParent) { pause(); return; }
        advance();
        if (getState().year < maxYear) timer = setInterval(advance, cfg.interval);
      }, 16);                                                       // begin on the next frame, without an initial hold
    }

    function update(state) {
      if (!state || state.year == null) return;
      input.property("value", state.year);
      yearLabel.text(state.year);
      if (state.year >= maxYear && timer !== null) pause();           // stop at the last year
      if ((timer !== null || startTimer !== null) && !root.node().offsetParent) pause(); // slider hidden (view A): stop playing
    }

    btn.on("click", function () { timer === null && startTimer === null ? play() : pause(); });
    input.on("input", function (ev) {
      pause();                                                       // dragging takes over
      setState({ year: +ev.target.value });
    });

    setBtn(false);
    update(getState());
    if (typeof cfg.subscribe === "function") cfg.subscribe(update);
    return { update: update, play: play, pause: pause };
  }

  // For app.js: YearSlider.mount(container). Uses the shared App state.
  function mount(container) {
    const yrs = window.App.years;                       // slider runs from the first to the last year in the data
    return init({ container: container, getState: window.App.getState,
                  setState: window.App.setState, subscribe: window.App.subscribe,
                  minYear: yrs[0], maxYear: yrs[yrs.length - 1] });
  }

  window.YearSlider = { init: init, mount: mount };
})();
