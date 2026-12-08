/* viewC.js - Design C: world map of the healthy life expectancy gap.
   Owner: Student 4
   Needs: d3 v7, Natural Earth boundaries from world.js, and shared data/state from state.js.
   Reads state: {year, sex}. Colors countries by LE − HALE; gray indicates missing data.
   Interaction: clicking a country opens Design A for that country.
*/
(() => {
  let mapNode = null;
  let mapPaths = null;
  let yearLabel = null;
  let sexLabel = null;
  let legendLabels = null;
  let legendTicks = null;
  let legendScale = null;
  let isInitialized = false;
  let previousYear = null;

  App.registerView("C", {
    render(container, state) {
      const node = container.node ? container.node() : container;
      const geo = window.WORLD_GEO;
      if (!geo || !geo.features || !window.d3) {
        node.textContent = "Map data is not available.";
        return;
      }

      const d3 = window.d3;
      const sex = state.sex || "both";
      const year = +state.year;
      const sexNames = { both: "Both sexes", female: "Female", male: "Male" };

      const gaps = App.data
        .map(d => d.gap && d.gap[sex])
        .filter(v => v != null);
      const extent = d3.extent(gaps);
      if (extent[0] == null) extent[0] = 0;
      if (extent[1] == null) extent[1] = 1;
      const color = d3.scaleSequential()
        .domain(extent)
        .interpolator(d3.interpolateReds);
      const getGap = feature => {
        const record = App.getRecord(feature.properties.iso3, year);
        return record && record.gap ? record.gap[sex] : null;
      };
      const fill = feature => {
        const gap = getGap(feature);
        return gap == null ? "#bfc5ca" : color(gap);
      };

      if (mapNode !== node) {
        mapNode = node;
        const box = d3.select(node).html("");
        const width = 1440;
        const height = 760;
        const projection = d3.geoNaturalEarth1()
          .fitExtent([[16, 12], [width - 16, height - 20]], geo);
        const path = d3.geoPath(projection);

        const heading = box.append("div")
          .attr("class", "vc-heading")
          .style("display", "flex")
          .style("justify-content", "space-between")
          .style("gap", "12px")
          .style("align-items", "baseline");
        yearLabel = heading.append("strong");
        sexLabel = heading.append("span")
          .style("color", "#5f6b76")
          .style("font-size", "13px");

        const svg = box.append("svg")
          .attr("viewBox", `0 0 ${width} ${height}`)
          .attr("preserveAspectRatio", "xMidYMid meet")
          .style("display", "block")
          .style("width", "100%")
          .style("height", "auto")
          .attr("role", "img");
        mapPaths = svg.append("g")
          .attr("class", "countries")
          .selectAll("path")
          .data(geo.features)
          .join("path")
          .attr("d", path)
          .attr("fill", "#bfc5ca")
          .attr("stroke", "#fff")
          .attr("stroke-width", 0.7)
          .attr("tabindex", 0)
          .attr("role", "button")
          .each(function (feature) {
            if (window.Tooltip) {
              window.Tooltip.attach(this, () => ({
                iso3: feature.properties.iso3,
                year: +App.getState().year,
              }));
            }
            const showTooltip = this.onclick;
            this.onclick = event => {
              if (typeof showTooltip === "function") showTooltip.call(this, event);
              App.openCountry(feature.properties.iso3);
            };
          });

        const legend = box.append("div")
          .attr("class", "vc-legend")
          .style("display", "flex")
          .style("align-items", "center")
          .style("flex-wrap", "wrap")
          .style("gap", "8px 18px")
          .style("font-size", "13px");
        const ramp = legend.append("div")
          .style("flex", "1 1 420px")
          .style("max-width", "480px");
        ramp.append("div").text("Healthy gap (years)");

        const legendWidth = 460;
        const legendHeight = 58;
        legendScale = d3.scaleLinear().range([12, legendWidth - 12]);
        const legendSvg = ramp.append("svg")
          .attr("viewBox", `0 0 ${legendWidth} ${legendHeight}`)
          .attr("role", "img")
          .style("display", "block")
          .style("width", "100%")
          .style("height", "auto");
        const gradient = legendSvg.append("defs")
          .append("linearGradient")
          .attr("id", "vc-gap-gradient")
          .attr("x1", "0%")
          .attr("x2", "100%");
        d3.range(0, 1.001, 1 / 32).forEach(t => {
          gradient.append("stop")
            .attr("offset", `${t * 100}%`)
            .attr("stop-color", d3.interpolateReds(t));
        });
        legendSvg.append("rect")
          .attr("x", 12)
          .attr("y", 5)
          .attr("width", legendWidth - 24)
          .attr("height", 14)
          .attr("rx", 2)
          .attr("fill", "url(#vc-gap-gradient)");
        legendTicks = legendSvg.append("g").attr("class", "legend-ticks");
        legendLabels = legendSvg.append("g").attr("class", "legend-labels");

        const noData = legend.append("div")
          .style("display", "inline-flex")
          .style("align-items", "center")
          .style("gap", "6px");
        noData.append("span")
          .style("width", "12px")
          .style("height", "12px")
          .style("background", "#bfc5ca");
        noData.append("span").text("No data");
      }

      yearLabel.text(`Healthy gap in ${year}`);
      sexLabel.text(sexNames[sex] || sex);
      d3.select(mapNode.querySelector("svg"))
        .attr("aria-label", `World map of the healthy life expectancy gap in ${year}, ${sexNames[sex] || sex}`);
      mapPaths.attr("aria-label", feature => {
        const gap = getGap(feature);
        return `${feature.properties.name}: ${gap == null ? "no data" : gap.toFixed(2) + " years"}`;
      });

      const midpoint = (extent[0] + extent[1]) / 2;
      const tickValues = [extent[0], midpoint, extent[1]]
        .filter((value, i, values) => values.indexOf(value) === i);
      legendScale.domain(extent);
      legendTicks.selectAll("line")
        .data(tickValues)
        .join("line")
        .attr("x1", value => legendScale(value))
        .attr("x2", value => legendScale(value))
        .attr("y1", 19)
        .attr("y2", 26)
        .attr("stroke", "#17202a")
        .attr("stroke-width", 1);
      legendLabels.selectAll("text")
        .data(tickValues)
        .join("text")
        .attr("x", value => legendScale(value))
        .attr("y", 45)
        .attr("text-anchor", (value, i) => i === 0 ? "start" : i === tickValues.length - 1 ? "end" : "middle")
        .attr("fill", "#1d2329")
        .attr("font-size", 12)
        .text(value => value.toFixed(1));

      const years = App.years;
      const isReplayReset = isInitialized && previousYear > years[0] && year === years[0];
      if (isReplayReset) {
        mapPaths.interrupt().attr("fill", fill);
      } else {
        mapPaths.interrupt()
          .transition()
          .duration(isInitialized ? 900 : 0)
          .ease(d3.easeLinear)
          .attr("fill", fill);
      }
      previousYear = year;
      isInitialized = true;
    },
  });
})();
