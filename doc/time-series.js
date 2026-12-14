(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const records = JSON.parse(byId("series-data-json").textContent);
  const controls = ["region", "seriesType", "species", "area", "from", "through"].map(byId);
  const [region, type, species, area, from, through] = controls;
  const checks = Array.from(document.querySelectorAll("#series .readout input"));
  const colors = {TAC: "#00736b", ABC: "#2156a3", OFL: "#ad481d", BRD: "#75449a"};
  const dashes = {TAC: "", ABC: "8 3", OFL: "3 3", BRD: "5 4"};
  const plot = byId("plot");
  const valuesTable = document.createElement("table");
  valuesTable.setAttribute("aria-label", "Selected harvest specifications in metric tons");
  valuesTable.createTHead();
  valuesTable.createTBody();
  document.querySelector("#series .values").append(valuesTable);
  const format = value => value == null ? "—" : value.toLocaleString("en-US");
  const unique = values => Array.from(new Set(values));
  const settings = new URLSearchParams(location.search);
  const fields = () => checks.filter(box => box.checked).map(box => box.value);
  // Area distributions accompany ABC selections but remain a distinct measure.
  const shownFields = () => {
    const keys = fields();
    if (keys.includes("ABC") && selected.some(d => d.BRD != null)) keys.push("BRD");
    return keys;
  };
  const areaMeasure = () => {
    const keys = fields();
    return keys.length === 1 && keys[0] !== "OFL" ? keys[0] : null;
  };
  const select = (el, values, desired, labels = {}) => {
    el.replaceChildren(...values.map(value => new Option(labels[value] || value, value)));
    if (values.map(String).includes(desired)) el.value = desired;
    el.disabled = values.length === 1;
  };
  let stocks, rows, selected, years, byYear, mark, focusYear, wide;

  function choose(changed) {
    const init = !changed;
    const wanted = el => init ? settings.get(el.id) : el.value;
    select(region, ["BSAI", "GOA"], wanted(region));
    select(type, region.value === "BSAI" ? ["Annual", "Projection"] : ["Annual"],
      wanted(type), {Annual: "Annual + Council", Projection: "2-year projection"});
    const subset = records.filter(d => d.Region === region.value &&
      (d.Series === type.value || (type.value === "Annual" && d.Series === "Council")));
    const names = unique(subset.map(d => d.Species));
    const match = names.find(s => s.toLowerCase() === wanted(species)?.toLowerCase());
    select(species, names, match || "Pollock");
    stocks = subset.filter(d => d.Species === species.value);
    const areas = unique(stocks.map(d => d.Area));
    // The Bering Sea label changes in 2005. This option joins disjoint years only.
    if (species.value === "Pollock" && areas.includes("BS") && areas.includes("EBS")) {
      areas.unshift("BS/EBS");
    }
    const priority = ["BS/EBS", "EBS", "Total", "BSAI", "BS", "AI"];
    areas.sort((a, b) => (priority.indexOf(a) + 1 || 99) - (priority.indexOf(b) + 1 || 99));
    select(area, areas, init || changed === area ? wanted(area) : null,
      {"BS/EBS": "Bering Sea (BS/EBS)", Total: "GOA total"});
    rows = stocks.filter(d => area.value === "BS/EBS" ? ["BS", "EBS"].includes(d.Area) : d.Area === area.value)
      .sort((a, b) => a.Year - b.Year);
    const keep = init || (changed === area && areaMeasure());
    yearOptions(keep ? wanted(from) : null, keep ? wanted(through) : null);
    refresh();
  }

  function yearOptions(start, end) {
    // A short area series should not truncate another area's history.
    const available = unique((areaMeasure() ? stocks : rows).map(d => d.Year)).sort((a,b) => a - b);
    select(from, available, start);
    const last = available.includes(+end) ? end : String(available.at(-1));
    select(through, available, last);
  }

  function refresh(changed) {
    if (+from.value > +through.value) {
      if (changed === through) from.value = through.value;
      else through.value = from.value;
    }
    selected = rows.filter(d => d.Year >= +from.value && d.Year <= +through.value);
    years = Array.from({length: +through.value - +from.value + 1}, (_, i) => +from.value + i);
    byYear = new Map(selected.filter(d => !d.Repeated).map(d => [d.Year, d]));
    const range = years.length === 1 ? from.value : from.value + "–" + through.value;
    const title = [species.value, area.selectedOptions[0].text, range].join(" · ");
    byId("selection").textContent = title;
    const notes = unique(selected.map(d => d.Note).filter(Boolean));
    if (area.value === "BS/EBS") notes.unshift("The source uses BS through 2004 and EBS from 2005.");
    if (type.value === "Projection") notes.unshift("Earlier two-year projections are shown by fishing year.");
    if (shownFields().includes("BRD")) notes.unshift("Purple marks show the Council’s area distribution (BRD), separate from stock ABC.");
    if (selected.some(d => !d.Repeated)) notes.unshift("Point to a year or use the arrow keys to read values.");
    byId("context").textContent = notes.join(" ");
    checks.forEach(box => { box.disabled = box.checked && fields().length === 1; });
    const url = new URL(location.href);
    for (const el of controls) url.searchParams.set(el.id, el.value);
    url.searchParams.set("measures", fields().join(","));
    if (location.protocol.startsWith("http")) history.replaceState(null, "", url);
    byId("copy").textContent = "Copy link";
    focusYear = +through.value;
    table();
    draw();
  }

  function areaTable(measure) {
    const data = stocks.filter(d => d.Year >= +from.value && d.Year <= +through.value);
    const order = ["BS", "EBS", "AI", "Bogoslof", "EAI", "CAI", "WAI", "W", "C", "E",
      "Shumagin (610)", "Chirikof (620)", "Kodiak (630)", "WYK (640)", "SEO (650)", "WYK", "SEO"];
    const rank = a => order.includes(a) ? order.indexOf(a) :
      ["Total", "BSAI", "BSAI Total", "Alaska Total", "BSAI/GOA"].includes(a) ? 100 :
      a.includes("subtotal") ? 90 : 80;
    const areas = unique(data.map(d => d.Area)).sort((a,b) => rank(a) - rank(b));
    const result = [];
    for (const Year of years) {
      const source = data.filter(d => d.Year === Year);
      // Preserve conflicting records on additional lines. No averaging or
      // summing, and no repetition of other areas on the extra lines.
      const empty = {Year, Series: source[0]?.Series || type.value, Measure: measure, Note: ""};
      const lines = [{...empty}];
      for (const d of source) {
        let line = lines.find(r => !(d.Area in r));
        if (!line) {
          line = {...empty};
          lines.push(line);
        }
        line[d.Area] = d[measure];
        const note = d.Repeated ? "Repeated label, source row " + d.SourceRow + "." : d.Note;
        if (note) line.Note += (line.Note ? " " : "") + d.Area + " — " + note;
      }
      result.push(...lines);
      if (measure === "ABC" && source.some(d => d.BRD != null)) {
        const distribution = {...empty, Measure: "BRD"};
        for (const d of source) distribution[d.Area] = d.BRD;
        result.push(distribution);
      }
    }
    return {measure, areas, result};
  }

  function table() {
    const measure = areaMeasure();
    wide = measure ? areaTable(measure) : null;
    const data = wide ? wide.result : selected;
    const hasBRD = wide && data.some(d => d.Measure === "BRD");
    const columns = wide ? ["Year", ...(hasBRD ? ["Measure"] : []), ...wide.areas] :
      ["Year", "Area", ...shownFields()];
    if (data.some(d => d.Series === "Council")) columns.push("Series");
    if (!wide && selected.some(d => d.Repeated)) columns.push("SourceRow");
    if (data.some(d => d.Note)) columns.push("Note");
    const heading = wide ? (hasBRD ? "ABC and BRD" : measure) + " by area · " + region.value + " " + species.value + " · metric tons" :
      "Select ABC or TAC alone to compare all areas in the table and CSV.";
    byId("table-scope").textContent = heading;
    byId("download").textContent = wide ? "Download " + measure + " by area" : "Download CSV";
    valuesTable.classList.toggle("by-area", !!wide);
    valuesTable.setAttribute("aria-label", wide ? heading : "Selected harvest specifications in metric tons");
    const row = d => {
      const tr = document.createElement("tr");
      if (d?.Measure === "BRD") tr.className = "distribution";
      for (const key of columns) {
        const cell = document.createElement(d ? "td" : "th");
        if (!d) cell.scope = "col";
        if (key === "Note") cell.className = "note";
        const numeric = wide ? wide.areas.includes(key) : !!colors[key];
        cell.textContent = !d ? (key === "SourceRow" ? "Source row" : key) :
          numeric ? format(d[key]) : d[key];
        tr.append(cell);
      }
      if (d) tr.onpointerenter = () => mark(d.Year);
      return tr;
    };
    valuesTable.tHead.replaceChildren(row());
    valuesTable.tBodies[0].replaceChildren(...data.slice().sort((a,b) => b.Year - a.Year).map(row));
    document.querySelector("#series .values").scrollTo(0, 0);
  }

  function draw() {
    const w = plot.clientWidth, h = w < 500 ? 252 : 300;
    const left = w < 500 ? 52 : 73, right = w - 20, top = 27, bottom = h - 30;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", h);
    svg.setAttribute("aria-hidden", "true");
    const add = (tag, attrs, text) => {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
      if (text != null) el.textContent = text;
      svg.append(el);
      return el;
    };
    const measures = shownFields();
    byId("brd").hidden = !measures.includes("BRD");
    byId("brd").style.color = colors.BRD;
    const values = [...byYear.values()].flatMap(d => measures.map(k => d[k])).filter(Number.isFinite);
    const high = Math.max(1, ...values);
    const power = 10 ** Math.floor(Math.log10(high / 5));
    const step = [1, 2, 2.5, 5, 10].map(n => n * power).find(n => 5 * n >= high);
    const ceiling = step * Math.ceil(high / step);
    const scale = ceiling >= 1e6 ? 1e6 : ceiling >= 1e4 ? 1000 : 1;
    const unit = scale === 1e6 ? "Million metric tons" : scale === 1000 ? "Thousand metric tons" : "Metric tons";
    const x = year => years.length === 1 ? (left + right) / 2 :
      left + (right - left) * (year - years[0]) / (years.length - 1);
    const y = v => bottom - (bottom - top) * v / ceiling;
    add("text", {x: left, y: 14}, unit);
    for (let v = 0; v <= ceiling + step / 2; v += step) {
      add("line", {x1: left, x2: right, y1: y(v), y2: y(v), stroke: "#d9e4e8"});
      add("text", {x: left - 8, y: y(v) + 4, "text-anchor": "end"}, format(v / scale));
    }
    const count = Math.min(years.length - 1, Math.max(1, Math.floor((right - left) / 68)));
    for (let i = 0; i <= count; i++) {
      const year = years[Math.round(i * (years.length - 1) / (count || 1))];
      add("text", {x: x(year), y: h - 7, "text-anchor": "middle"}, year);
    }
    for (const key of measures) {
      let path = "", command = "M";
      const points = [];
      for (const year of years) {
        const amount = byYear.get(year)?.[key];
        if (amount == null) { command = "M"; continue; }
        path += command + x(year) + " " + y(amount);
        command = "L";
        const council = byYear.get(year).Series === "Council";
        points.push({cx: x(year), cy: y(amount), r: key === "BRD" ? 6 : council ? 3.8 : 2.6,
          fill: key === "BRD" ? "none" : council ? "white" : colors[key],
          stroke: colors[key], "stroke-width": council ? 2 : 0});
      }
      if (path) add("path", {d: path, fill: "none", stroke: colors[key], "stroke-width": 2.6,
        "stroke-dasharray": dashes[key], "stroke-linejoin": "round"});
      for (const point of points) add("circle", point);
    }
    if (!values.length) add("text", {x: (left + right) / 2, y: h / 2, "text-anchor": "middle"},
      "No unique values to plot");
    const guide = add("line", {y1: top, y2: bottom, stroke: "#526879", "stroke-dasharray": "4 3"});
    mark = year => {
      focusYear = year;
      guide.setAttribute("x1", x(year));
      guide.setAttribute("x2", x(year));
      byId("cursor").textContent = year + " (t)";
      byId("brd").querySelector("span").textContent = format(byYear.get(year)?.BRD);
      for (const box of checks) {
        box.parentElement.querySelector("span").textContent = box.checked ? format(byYear.get(year)?.[box.value]) : "";
      }
    };
    plot.replaceChildren(svg);
    mark(focusYear);
    plot.onpointermove = plot.onpointerdown = e => {
      const at = (e.clientX - plot.getBoundingClientRect().left - left) / (right - left);
      mark(years[Math.round(Math.max(0, Math.min(1, at)) * (years.length - 1))]);
    };
    plot.onkeydown = e => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      mark(Math.max(years[0], Math.min(years.at(-1), focusYear + (e.key === "ArrowLeft" ? -1 : 1))));
    };
  }

  byId("download").onclick = () => {
    const columns = wide ? ["Region", "Species", "Series", "Measure", "Year", ...wide.areas, "Note"] :
      ["Region", "Species", "Area", "Year", "Series", ...shownFields(), "SourceRow", "Repeated", "Note"];
    const data = wide ? wide.result.map(d => ({
      Region: region.value, Species: species.value, ...d
    })) : selected;
    const quote = v => typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : v;
    const csv = [columns.join(","), ...data.map(row => columns.map(k => quote(row[k])).join(","))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv.join("\r\n") + "\r\n"], {type: "text/csv;charset=utf-8"}));
    const scope = wide ? wide.measure + "-by-area" : area.value;
    a.download = [region.value, species.value, scope, type.value, from.value, through.value]
      .map(s => s.replace(/[^a-z0-9]+/gi, "-")).join("_") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  byId("copy").hidden = !location.protocol.startsWith("http");
  byId("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      byId("copy").textContent = "Link copied";
    } catch {
      window.prompt("Copy this selection link", location.href);
    }
  };
  const requested = (settings.get("measures") || "").split(",");
  for (const box of checks) {
    box.parentElement.style.setProperty("--line", colors[box.value]);
    if (checks.some(c => requested.includes(c.value))) box.checked = requested.includes(box.value);
    box.onchange = () => {
      if (!!wide !== !!areaMeasure()) {
        const full = from.selectedIndex === 0 && through.selectedIndex === through.options.length - 1;
        yearOptions(full ? null : from.value, full ? null : through.value);
      }
      refresh();
    };
  }
  for (const el of [region, type, species, area]) el.onchange = () => choose(el);
  for (const el of [from, through]) el.onchange = () => refresh(el);
  choose();
  new ResizeObserver(draw).observe(plot);
})();
