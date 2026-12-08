// Student 2: one-country vertical dumbbell timeline with a fixed age scale.
App.registerView("A", {
  render(container, state) {
    const years = App.years;
    const series = years.map(year => App.getRecord(state.focusCountry, year) || {
      iso3: state.focusCountry,
      country: App.getName(state.focusCountry),
      year,
      le: { both: null, female: null, male: null },
      hale: { both: null, female: null, male: null },
    });

    if (years.length === 0) {
      container.replaceChildren();
      container.textContent = "No years are available.";
      return;
    }

    const width = Math.max(320, container.clientWidth - 32);
    const height = 430;
    const margin = { top: 24, right: 34, bottom: 84, left: 58 };
    const plotBottom = height - margin.bottom;
    const sexLabel = { both: "Both sexes", female: "Female", male: "Male" }[state.sex];
    const country = App.getName(state.focusCountry);

    container.replaceChildren();
    const svg = d3.select(container)
      .append("svg")
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "img")
      .attr("aria-label", `${country}, ${sexLabel}: life expectancy and healthy life expectancy from ${years[0]} to ${years[years.length - 1]}`);

    const x = d3.scaleLinear()
      .domain(d3.extent(years))
      .range([margin.left, width - margin.right]);
    const y = d3.scaleLinear()
      .domain([30, 90])
      .range([plotBottom, margin.top]);

    svg.append("g")
      .attr("transform", `translate(0,${plotBottom})`)
      .call(d3.axisBottom(x)
        .tickValues(years.filter(year => year % 5 === 0 || year === years[years.length - 1]))
        .tickFormat(d3.format("d")));

    svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(10));

    svg.append("text")
      .attr("x", margin.left)
      .attr("y", 15)
      .attr("fill", "#1d2329")
      .attr("font-weight", 600)
      .text(`${country} · ${sexLabel}`);

    svg.append("text")
      .attr("x", (margin.left + width - margin.right) / 2)
      .attr("y", height - 8)
      .attr("text-anchor", "middle")
      .attr("fill", "#5f6b76")
      .text("Year");

    svg.append("text")
      .attr("transform", `translate(16,${(margin.top + plotBottom) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle")
      .attr("fill", "#5f6b76")
      .text("Life expectancy (years; fixed 30–90 scale)");

    const yearGroups = svg.append("g")
      .selectAll("g")
      .data(series)
      .join("g")
      .attr("class", "year-mark")
      .attr("role", "img")
      .attr("aria-label", d => {
        const le = d.le[state.sex];
        const hale = d.hale[state.sex];
        return le == null || hale == null
          ? `${d.year}: no data`
          : `${d.year}: LE ${le.toFixed(2)}, HALE ${hale.toFixed(2)}, gap ${(le - hale).toFixed(2)} years`;
      });

    yearGroups.each(function(d) {
      const group = d3.select(this);
      const le = d.le[state.sex];
      const hale = d.hale[state.sex];
      const hasLe = Number.isFinite(le);
      const hasHale = Number.isFinite(hale);
      const hasPair = hasLe && hasHale;
      const yearX = x(d.year);

      group.append("rect")
        .attr("x", yearX - 7)
        .attr("y", margin.top)
        .attr("width", 14)
        .attr("height", plotBottom - margin.top)
        .attr("fill", "transparent")
        .attr("pointer-events", "all");

      if (hasPair) {
        group.append("line")
          .attr("x1", yearX)
          .attr("x2", yearX)
          .attr("y1", y(le))
          .attr("y2", y(hale))
          .attr("stroke", "#9aa0a6")
          .attr("stroke-width", 3);

        group.append("text")
          .attr("x", d.year === years[years.length - 1] ? yearX - 5 : yearX + 5)
          .attr("y", (y(le) + y(hale)) / 2 + 3)
          .attr("text-anchor", d.year === years[years.length - 1] ? "end" : "start")
          .attr("font-size", 12)
          .attr("fill", "#5f6b76")
          .text((le - hale).toFixed(1));
      } else {
        group.append("text")
          .attr("x", yearX)
          .attr("y", height - 49)
          .attr("text-anchor", "middle")
          .attr("font-size", 16)
          .attr("fill", "#7b858e")
          .text("×");
      }

      if (hasLe) {
        group.append("circle")
          .attr("cx", yearX)
          .attr("cy", y(le))
          .attr("r", 4.5)
          .attr("fill", "#1f77b4");
      }
      if (hasHale) {
        group.append("circle")
          .attr("cx", yearX)
          .attr("cy", y(hale))
          .attr("r", 4.5)
          .attr("fill", "#ff7f0e");
      }

      Tooltip.attach(this, () => ({ iso3: state.focusCountry, year: d.year }));
    });

    const missingYears = series
      .filter(d => d.le[state.sex] == null || d.hale[state.sex] == null)
      .map(d => d.year);
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = missingYears.length
      ? `No data for ${sexLabel} in: ${missingYears.join(", ")}.`
      : `No missing years for ${sexLabel} in this country.`;
    container.append(note);
  },
});
