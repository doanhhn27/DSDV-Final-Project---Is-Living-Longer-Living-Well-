// SHARED PART (Student 1): view buttons, filters, and re-rendering the active view.
(() => {
  const $ = sel => document.querySelector(sel);
  const input = $("#country-input");
  const hints = {
    A: "Hover or tap a year to see exact values.",
    B: "Press play to see how countries move over time.",
    C: "Click a country to see its timeline.",
  };

  App.countries.forEach(c => $("#country-list").append(new Option(c.name)));

  document.querySelectorAll("[data-view]").forEach(b => {
    b.onclick = () => App.setState({ view: b.dataset.view });
  });
  document.querySelectorAll("[data-sex]").forEach(b => {
    b.onclick = () => App.setState({ sex: b.dataset.sex });
  });

  // Country picker: only change when the typed name matches a country in the list.
  input.oninput = () => {
    const found = App.countries.find(c => c.name.toLowerCase() === input.value.trim().toLowerCase());
    if (found) App.setState({ focusCountry: found.iso3 });
  };
  input.onfocus = () => { input.value = ""; };               // clear so the full list shows
  input.onblur = () => { input.value = App.getName(App.getState().focusCountry); };

  function render(state) {
    document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === state.view));
    document.querySelectorAll("[data-sex]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sex === state.sex));
    $("#country-control").hidden = state.view !== "A";
    $("#year-slider").hidden = state.view === "A";
    $("#legend").hidden = state.view === "C";                // the map has its own colour scale
    $("#hint").textContent = hints[state.view];
    if (document.activeElement !== input) input.value = App.getName(state.focusCountry);

    ["A", "B", "C"].forEach(k => { $(`#view-${k}`).hidden = k !== state.view; });
    const box = $(`#view-${state.view}`);
    try {
      App.views[state.view].render(box, state);
    } catch (err) {                                          // one broken view does not break the whole page
      box.textContent = `View ${state.view} has an error: ${err.message}`;
      console.error(err);
    }
  }

  App.subscribe((state, changes) => {
    if ("view" in changes) Tooltip.hide();
    render(state);
  });
  window.addEventListener("resize", () => render(App.getState()));
  YearSlider.mount($("#year-slider"));
  render(App.getState());
})();
