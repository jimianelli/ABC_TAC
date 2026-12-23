(() => {
  "use strict";
  const $ = id => document.getElementById("abc-" + id);
  const { cases, regions, species, turbot, goa, cod, east, refits, bins, factors, northern, archive, replay, methods } = JSON.parse($("bundle").textContent);
  const views = ["drivers", "age", "inputs", "stocks", "species"];
  const ageTypes = {
    abc: ["Maximum ABC", "Catch at maximum ABC (kt)", "abc", "kt", 2],
    age_delta: ["Change in ABC", "Change in maximum ABC (kt)", "abc", "kt", 2],
    N: ["Numbers at age", "Population (billions of fish)", "N", "billion fish", 3],
    sel: ["Selectivity", "Relative selectivity (maximum = 1)", "sel", "relative", 4],
    fish: ["Fishery weight", "Fishery weight (kg per fish)", "fish", "kg", 4],
    spawn: ["Spawning weight", "Spawning weight (kg per fish)", "spawn", "kg", 4]
  };
  const q = new URLSearchParams(location.hash.substring(1));
  const allowed = (list, key) => list.includes(q.get(key)) ? q.get(key) : list[0];
  let view = q.has("view") ? allowed(views, "view") : "species", id = allowed(Object.keys(cases), "case"),
      region = allowed(Object.keys(regions), "region"), chart = allowed(["waterfall", "impact", "time","ramp"], "chart"),
      age = allowed(Object.keys(ageTypes), "age"), mask = Number(q.get("mask"));
  if (!Number.isInteger(mask) || mask < 0 || mask > 255) mask = 0;
  let currentSVG, currentTitle, currentCSV, currentFile;
  const n = (x, dp = 1) => x.toLocaleString("en-US", {minimumFractionDigits: dp, maximumFractionDigits: dp});
  const signed = (x, dp = 1) => Math.abs(x) < 1e-8 ? "0" :
    (x < 0 ? "−" : "+") + (Math.abs(x) < 0.5 * 10 ** -dp ? Math.abs(x).toPrecision(2) : n(Math.abs(x), dp));
  const tone = x => Math.abs(x) < 1e-8 ? "" : x < 0 ? "down" : "up";
  const sum = (rows, key) => rows.reduce((a, r) => a + r[key], 0);
  const ages = a => a === 15 ? "15+" : a;
  const total = (key, r) => sum(regions[r].rows, key);
  const calendar = () => cases[id].meta.old === cases[id].meta.new;
  const escapeXML = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const imgURI = s => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  const stockTitle = r => r.startsWith("bsai") ? "Bering Sea & Aleutian Islands" : "Gulf of Alaska";
  const bitOn = (m, i) => Boolean(m & (1 << i));
  const caseLabels = {
    feb: "2027 · Feb → Nov", first: "2025 → 2027", second: "2026 → 2028", adjacent: "2026 → 2027",
    y2027: "2027 only", y2028: "2028 only",
    bsai1: "2025 → 2027", bsai2: "2026 → 2028", goa1: "2025 → 2027", goa2: "2026 → 2028"
  };
  const notes = {
    first: "Both are first-year projections. Two years of population change separate the starting points.",
    second: "Each assessment projects one year forward from its starting population. Expected catch affects how many fish survive.",
    adjacent: "Compare the 2024 assessment’s second year with the 2026 assessment’s first year. This is the change between consecutive fishing years.",
    y2027: "The older baseline extends 2024 inputs through 2027, with annual catch of 1,350 kt and fixed mean recruitment.",
    y2028: "The older baseline extends 2024 inputs through 2028, with annual catch of 1,350 kt and fixed mean recruitment."
  };
  const stories = {
    first: "More fish, but a younger population",
    second: "Higher numbers offset much of the decline",
    adjacent: "Spawning biomass rose while maximum ABC fell",
    y2027: "The comparison changes sign",
    y2028: "More fish outweigh lower catch weight"
  };
  function options() {
    const stocks = view === "stocks";
    const groups = stocks ? [
      ["Bering Sea & Aleutian Islands", ["bsai1", "bsai2"]], ["Gulf of Alaska", ["goa1", "goa2"]]
    ] : [["Same forecast horizon", ["first", "second"]], ["Consecutive years", ["adjacent"]],
         ["Same year · hypothetical", ["y2027", "y2028"]]];
    const pick = stocks ? region : id;
    $("case-title").textContent = stocks ? "Compare regions" : "Compare fishing years";
    $("options").innerHTML = groups.map(([title, keys]) => `<div class="choice-group"><h3>${title}</h3>` +
      keys.map(key => {
        const delta = stocks ? total("change_t", key) / 1000 : cases[key].grid[127].ABC - cases[key].grid[0].ABC;
        return `<button type="button" data-choice="${key}" aria-pressed="${pick === key}">
          <span>${caseLabels[key]}</span><b class="${tone(delta)}">${signed(delta)} kt</b></button>`;
      }).join("") + "</div>").join("");
    $("small").innerHTML = groups.map(([title, keys]) =>
      `<optgroup label="${title}">${keys.map(key =>
        `<option value="${key}">${stocks ? regions[key].rows[0].region + " · " : ""}${caseLabels[key]}${key[0] === "y" ? " · hypothetical" : ""}</option>`
      ).join("")}</optgroup>`).join("");
    $("small").value = pick;
    const tip = view === "drivers" && chart !== "time" ?
      "Each contribution averages one input’s effect across all 5,040 orders. Use Swap inputs to try a specific combination." :
      view === "inputs" ? "The effect of a switch depends on the other settings. Use the ABC breakdown for contributions that add to the net change." :
      view === "age" ? "These profiles show the two projected populations in the selected fishing years. Age 15+ includes older fish." :
      "The extension holds annual catch at 1,350 kt and recruitment at the 2024 mean. It is a hypothetical projection.";
    $("context").innerHTML = stocks ?
      `<h3>Reported ABC</h3><p>Compare the 2024 cycle with the December 2026 Council recommendations. Each total covers 22 categories.</p>
       <p>Each region includes Alaska-wide sablefish. Adding the regions would count it twice.</p>` :
      `<h3>${calendar() ? "An extended baseline" : cases[id].meta.label}</h3><p>${notes[id]}</p>
       <p>${tip}</p>`;
  }

  function metrics() {
    const { grid, meta } = cases[id], rows = regions[region].rows;
    const stocks = view === "stocks", swap = view === "inputs";
    const a = stocks ? total("old_t", region) : grid[0].ABC;
    const b = stocks ? total("new_t", region) : grid[swap ? mask : 127].ABC;
    const unit = stocks ? "t" : "kt", dp = stocks ? 0 : 1;
    const from = stocks ? "2024 cycle · " + rows[0].old_year : (calendar() ? "2024 extended" : "2024 inputs") + " · " + meta.old;
    const to = stocks ? "Council · " + rows[0].new_year : swap ? "Selected inputs" : "2026 inputs · " + meta.new;
    $("app").querySelector(".mast h1").textContent = stocks ? "How regional ABC changed" : "EBS pollock · "+({drivers:"ABC factors",age:"ABC by age",inputs:"Input swaps"})[view];
    $("app").querySelector(".eyebrow").textContent = stocks ? "Alaska groundfish  /  2024 & 2026 cycles" : "Eastern Bering Sea pollock  /  2024 & 2026 assessments";
    $("app").querySelector(".mast p").textContent = stocks ? "See each stock’s contribution to the change in reported ABC." : "Explore the change in maximum acceptable biological catch.";
    $("numbers").innerHTML = `<div><span>${from}</span><strong>${n(a, dp)} <small>${unit}</small></strong></div>
      <span class="arrow" aria-hidden="true">→</span>
      <div><span>${to}</span><strong>${n(b, dp)} <small>${unit}</small></strong></div>
      <div class="net"><span>${swap ? "Change from baseline" : "Net change"}</span>
      <strong class="${tone(b-a)}">${signed(b-a, dp)} <small>${unit}</small> <em>${signed(100*(b-a)/a)}%</em></strong></div>`;
    $("note").textContent = stocks ? "Reported ABC in metric tons (t). The comparison list uses thousands of tons (kt)." :
      "Scenario 2 projections  ·  Maximum ABC in thousands of metric tons (kt)  ·  Fixed mean recruitment";
  }

  function insight() {
    const { effects: e, grid, ages: a } = cases[id];
    const share = k => n(100 * sum(a.slice(2, 4), k) / sum(a.slice(2), k)) + "%";
    const mix = `Ages 3–4 made up ${share("N_old")} of the age-3+ fish under the older inputs and ${share("N_new")} under the newer ones.`;
    const delta = a.map(r => r.abc_new - r.abc_old);
    const loss = Math.min(...delta), gain = Math.max(...delta);
    if (view === "age") {
      if (age === "N") return mix + " The population chart also includes ages 1 and 2.";
      if (age === "sel") return "The peak shifts from age 8 to age 6. Both curves use a maximum of one. Ages 3–4 are much less vulnerable to the fishery than ages 6–8.";
      if (age === "fish") return "Fishery weight converts numbers caught to tons. At age 5, weight falls from " + n(a[4].fish_old, 3) + " to " + n(a[4].fish_new, 3) + " kg per fish.";
      if (age === "spawn") return "Spawning weights determine reproductive output per recruit and help set the reference fishing rate. The mean contribution to maximum ABC is " + signed(e[4].effect) + " kt.";
      return `The largest loss is at age ${ages(1 + delta.indexOf(loss))} (${signed(loss)} kt). The largest gain is at age ${ages(1 + delta.indexOf(gain))} (${signed(gain)} kt). These are changes in projected catch at maximum ABC, across all inputs combined.`;
    }
    const lines = {
      first: mix + " Young fish weigh less and are less likely to be caught.",
      second: `The additional age-3+ fish contribute ${signed(e[0].effect)} kt. Age composition and fishery weights together contribute ${signed(e[1].effect + e[3].effect)} kt. The other changes bring the net below zero.`,
      adjacent: `Projected female spawning biomass increased from ${n(grid[0].SSB/1000, 2)} to ${n(grid[127].SSB/1000, 2)} million tons. A younger age mix, changes in selectivity and changes in weight more than offset the increase in fish numbers.`,
      y2027: `With both projections starting in 2027, the age composition contribution is ${signed(e[1].effect)} kt. It was ${signed(cases.first.effects[1].effect)} kt when comparing 2025 with 2027. More age-3+ fish now outweigh the reductions from selectivity and weights.`,
      y2028: `Age-3+ numbers and age composition together contribute ${signed(e[0].effect + e[1].effect)} kt. Fishery weights account for the largest offset (${signed(e[3].effect)} kt).`
    };
    return `<b>${stories[id]}.</b> ${lines[id]}`;
  }

  function table(head, rows) {
    const element = document.createElement("table");
    element.innerHTML = `<thead><tr>${head.map(h => "<th scope='col'>" + h + "</th>").join("")}</tr></thead>
      <tbody>${rows.map(([key, ...v]) => `<tr><th scope="row">${key}</th>${v.map(x => "<td>" + x + "</td>").join("")}</tr>`).join("")}</tbody>`;
    $("values").replaceChildren(element);
  }

  // Wrap the exact ggplot SVG with a title, units and source for standalone use.
  function exportFigure(svg, title, subtitle, footer) {
    const [width, height] = svg.match(/viewBox=['"]0 0 ([\d.]+) ([\d.]+)/).slice(1).map(Number);
    const content = svg.slice(svg.indexOf("<svg")).replace("<svg ", `<svg x="12" y="65" `)
      .replace(/width='[^']+' height='[^']+'/, `width="${width}" height="${height}"`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width + 24} ${height + 110}" width="${width+24}" height="${height+110}">
      <title>${escapeXML(title)}</title><rect width="100%" height="100%" fill="white"/>
      <g fill="#173B51" font-family="Arial, sans-serif">
       <text x="18" y="28" font-size="18" font-weight="bold">${escapeXML(title)}</text>
       <text x="18" y="51" font-size="12.5">${escapeXML(subtitle)}</text>
       <text x="18" y="${height+92}" font-size="11.5">${escapeXML(footer)}</text>
      </g>${content}</svg>`;
  }

  const narrow = window.matchMedia("(max-width: 680px)");
  narrow.addEventListener("change", () => { if (view !== "inputs") figure(); });
  function figure() {
    if (view === "species") return speciesView();
    const { grid, effects, meta, plots, ages: a } = cases[id];
    const diff = grid[127].ABC - grid[0].ABC;
    const context = `${meta.old}${calendar() ? " (extended)" : ""} → ${meta.new} · ${signed(diff)} kt`;
    const oldLabel = calendar() ? "2024 extended" : "2024 inputs";
    const info = {comparison: id, old_target_year: meta.old, new_target_year: meta.new, hypothetical_2024_extension: calendar()};
    let svg, units, subtitle, footer, caption;
    $("legend").innerHTML = '<i class="pos"></i>Increase <i class="neg"></i>Decrease';
    currentFile = "ebs-pollock-" + id + "-";
    if (view === "drivers") {
      const modes = [["waterfall","Waterfall"],["impact","Contributions"]];
      if (!calendar()) modes.push(["time","Time & inputs"]);
      modes.push(["ramp","Ramp & B40%"]);
      $("controls").innerHTML = modes.map(([key, label]) =>
        `<button type="button" data-chart="${key}" aria-pressed="${key === chart}">${label}</button>`).join("");
      svg = plots[chart];
      units = chart !== "impact" ? "Maximum ABC (kt)" : "Contribution to change (kt)";
      caption = insight();
      currentTitle = "EBS pollock maximum ABC  ·  " + context;
      subtitle = `${oldLabel} (${n(grid[0].ABC)} kt) to 2026 inputs (${n(grid[127].ABC)} kt)  ·  ${units}`;
      footer = "Scenario 2  /  Average contributions over all 5,040 orders. Intermediate sums are accounting steps.";
      const rows = effects.map(e => [e.name, signed(e.effect, 3), signed(e.effect / grid[0].ABC * 100, 3) + "%"]);
      table(["Projection input", "Change (kt)", "% of starting ABC"],
        [...rows, ["Net change", signed(diff, 3), signed(diff / grid[0].ABC * 100, 3) + "%"]]);
      currentCSV = effects.map(e => ({...info, input: e.name, contribution_kt: e.effect,
        percent_of_start: 100*e.effect/grid[0].ABC, old_abc_kt: grid[0].ABC, new_abc_kt: grid[127].ABC, net_kt: diff}));
      if (chart === "time") {
        const baseline = cases["y" + meta.new].grid[0].ABC;
        const steps = [["Passage of time",grid[0].ABC,baseline],["Updated inputs",baseline,grid[127].ABC]];
        const dt = baseline - grid[0].ABC, du = grid[127].ABC - baseline;
        caption = `<b>Moving forward with 2024 inputs gives ${n(baseline)} kt in ${meta.new}.</b> That is ${n(-dt)} kt below the original ${meta.old} projection. The updated inputs add back ${n(du)} kt. Select “${meta.new} only” to see how those inputs contribute.`;
        table(["Step","From (kt)","To (kt)","Change (kt)"],steps.map(([k, a, b]) => [k,n(a,3),n(b,3),signed(b-a,3)]));
        currentCSV = steps.map(([step, a, b]) => ({...info, step, from_kt:a, to_kt:b, change_kt:b-a,
          hypothetical_2024_extension:true, hypothetical_extended_baseline_kt:baseline}));
        subtitle = "Passage of time under 2024 assumptions, then updated inputs for " + meta.new + "  ·  Maximum ABC (kt)";
        footer = "Scenario 2  /  The middle column extends the older inputs at 1,350 kt of annual catch and fixed mean recruitment.";
      }
      if (chart === "ramp") {
        const matched = ["first","second"].includes(id);
        const sets = [["EBS",grid]];
        if (matched) sets.push(["GOA W/C/WYK",goa[id].runs]);
        currentTitle = (matched ? "EBS and GOA pollock" : "EBS pollock")+" · Tier 3 ramp · "+(calendar()?meta.new+" extended baseline":caseLabels[id]);
        units="Tier 3 fishing rate relative to F40%";
        subtitle="Each point uses the stock’s own B40% and F40% for that assessment.";
        footer="Fixed mean recruitment. The ramp effect is included in the seven input contributions.";
        $("legend").innerHTML='<i class="old"></i>'+oldLabel+' <i class="pos"></i>2026 inputs';
        $("context").innerHTML="<h3>"+meta.label+"</h3><p>The shaded area shows the ramp. Above B40%, the fishing rate stays at F40%. The totals above the plot are for EBS pollock.</p><p>Choose the first or second projection year to compare stocks. GOA uses rounded SAFE inputs and excludes Southeast Outside.</p>";
        const rows=[["Mean recruitment (million)","R",0],["Unfished spawning kg per recruit","SPR0",5],["B40% (kt)","B40",2],["SSB at ABC (kt)","ssb",2],["SSB / B40%","ratio",4],["F40%","F40",4],["F at ABC","F_ABC",4],["F / F40%","multiplier",4],["Catch at full F40% (kt)","full",3],["Ramp effect (kt)","ramp",3],["Maximum ABC (kt)","ABC",3]];
        const display=[];
        currentCSV=[];
        caption=sets.map(([stock,runs])=>{
          const [a,b]=[runs[0],runs[127]].map(r=>({...r,ssb:r.SSB_ABC??r.SSB}));
          const rec=.2*(b.R-a.R)*(a.SPR0+b.SPR0), spr=b.B40-a.B40-rec;
          for(const [quantity,key,dp] of rows){
            display.push([stock+" · "+quantity,n(a[key],dp),n(b[key],dp),signed(b[key]-a[key],dp)]);
            currentCSV.push({...info,stock,quantity,old:a[key],updated:b[key],change:b[key]-a[key],B40_recruitment_effect_kt:rec,B40_spr_effect_kt:spr});
          }
          return `<b>${stock}</b> · SSB moved from ${n(100*a.ratio)}% to ${n(100*b.ratio)}% of B40%. The ABC change combines ${signed(b.full-a.full,2)} kt at full F40% and ${signed(b.ramp-a.ramp,2)} kt from the ramp.<br>B40% moved from ${n(a.B40,2)} to ${n(b.B40,2)} kt. Mean recruitment contributed ${signed(rec,2)} kt and spawning biomass per recruit contributed ${signed(spr,2)} kt.`;
        }).join("<br><br>")+"<br><br>The seven contributions already include the ramp response. B40% changes measure biomass, separate from catch.";
        table(["Quantity",oldLabel+" · "+meta.old,"2026 inputs · "+meta.new,"Change"],display);
      }
      currentFile += chart;
    } else if (view === "age") {
      $("controls").innerHTML = `<select id="abc-age" aria-label="Age measure">${Object.entries(ageTypes).map(([key, [title]]) =>
        `<option value="${key}">${title}</option>`).join("")}</select>`;
      $("age").value = age;
      const [title, measure, key, unit, dp] = ageTypes[age];
      svg = plots[age]; units = measure;
      const paired = age !== "age_delta";
      if (paired) $("legend").innerHTML = `<i class="old"></i>${oldLabel} <i class="pos"></i>2026 inputs`;
      currentTitle = "EBS pollock  ·  " + (age === "N" ? title : title + " by age") + "  ·  " + (calendar() ? meta.old + " (extended baseline)" : caseLabels[id]);
      subtitle = measure + (paired ? `  ·  Blue = ${oldLabel}  /  Teal = 2026 inputs` : `  ·  Net ${signed(diff)} kt`);
      footer = "Scenario 2  /  Age 15+ includes all older fish. The 2024 and 2026 inputs use fixed mean recruitment.";
      caption = insight();
      table(["Age", oldLabel + " (" + unit + ")", "2026 inputs (" + unit + ")", "Difference"], a.map(r => {
        const scale = key === "N" ? 1000 : 1;
        const o = r[key + "_old"] / scale, b = r[key + "_new"] / scale;
        return [ages(r.age), n(o, dp), n(b, dp), signed(b-o, dp)];
      }));
      currentCSV = a.map(r => ({...info, age: ages(r.age), old_abc_kt: r.abc_old, new_abc_kt: r.abc_new,
        change_kt: r.abc_new-r.abc_old, old_number_million: r.N_old, new_number_million: r.N_new,
        old_selectivity:r.sel_old, new_selectivity:r.sel_new, old_fishery_kg:r.fish_old, new_fishery_kg:r.fish_new,
        old_spawning_kg:r.spawn_old, new_spawning_kg:r.spawn_new}));
      currentFile += "age-" + age;
    } else {
      const { rows, plot } = regions[region], lead = rows[0];
      $("controls").innerHTML = `<h2>${stockTitle(region)}</h2>`;
      svg = plot; units = "Change by stock (metric tons)";
      currentTitle = `${lead.region} reported ABC  ·  ${caseLabels[region]}  ·  ${signed(total("change_t", region),0)} t`;
      subtitle = "Change by stock (metric tons)  ·  2024 cycle to 2026 Council recommendations";
      footer = "Tables 1–2, March 2025 specifications  /  Table 1, December 2026 Council motion  /  Alaska-wide sablefish included";
      caption = `<b>${lead.stock} accounts for the largest change (${signed(lead.change_t, 0)} t).</b> The other 21 categories together contribute ${signed(total("change_t", region) - lead.change_t, 0)} t. The regional totals use reported ABCs rounded to the precision of each source.`;
      table(["Stock or area", lead.old_year + " (t)", lead.new_year + " (t)", "Change (t)"],
        rows.map(r => [r.stock, n(r.old_t,0), n(r.new_t,0), signed(r.change_t,0)]));
      currentCSV = rows; currentFile = "abc-" + region + "-" + lead.old_year + "-" + lead.new_year;
    }
    currentSVG = exportFigure(svg, currentTitle, subtitle, footer);
    $("units").textContent = units;
    $("img").alt = currentTitle + ". " + subtitle + ". Values in the chart data below.";
    const small = view === "stocks" ? regions[region].compact : cases[id].compact[view === "age" ? age : chart];
    $("img").src = imgURI(narrow.matches ? small : svg);
    $("insight").innerHTML = caption;
  }

  const explain = [
    "Total number of fish age 3 and older", "Numbers at each age relative to the age-3+ total",
    "Relative vulnerability to the fishery by age", "Kilograms per fish in the catch",
    "Weight used for spawning biomass", "Mean annual recruitment of age-1 fish",
    "Annual catch used to project survivors"
  ];
  function switches() {
    const gulf=isGoa();
    const effects=gulf?gulfCase().labels.map(name=>({name})):cases[id].effects;
    const grid=gulf?gulfCase().runs:cases[id].grid, here=grid[mask];
    if($("switches").dataset.gulf!==String(gulf && gulfTitle())+febMode()) {
      $("switches").replaceChildren();
      $("switches").dataset.gulf=String(gulf && gulfTitle())+febMode();
    }
    if (!$("switches").children.length) {
      $("switches").innerHTML = effects.map((e, i) =>
        `<label><input type="checkbox" role="switch" aria-label="Use ${febMode()?"November":"2026"} ${e.name}" data-index="${i}">
         <span><b>${e.name}</b><small>${gulf && isCod()?codHelp[i]:gulf && i===4?"Spawning weight and proportion mature":explain[i]}</small></span><span class="year"></span><strong></strong></label>`
      ).join("");
    }
    Array.from($("switches").children).forEach((label, i) => {
      const on = bitOn(mask, i), flip = grid[mask ^ (1 << i)].ABC - here.ABC;
      label.querySelector("input").checked = on;
      label.querySelector(".year").textContent = febMode()?(on?"Nov":"Feb"):(on?"2026":"2024");
      const value = label.querySelector("strong");
      value.textContent = signed(flip) + " kt"; value.className = tone(flip);
    });
    if (!gulf) $("other").textContent = `SSB at expected catch ${n(here.SSB)} kt · SSB at ABC ${n(here.SSB_ABC)} kt · B40% ${n(here.B40)} kt · SSB at ABC / B40% ${n(100*here.ratio)}% · F at ABC ${n(here.F_ABC,3)} · F/F40% ${n(100*here.multiplier)}% · Ramp ${signed(here.ramp,2)} kt`;
    $("mix").querySelectorAll("[data-mask]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.mask === mask));
  }

  let area = q.get("area") === "bsai" ? "bsai" : "goa";
  let stock = q.get("stock") || "Pollock";
  // These tabs only describe EBS pollock. Older links may name another stock.
  const pollockViews = ["drivers","age","inputs"];
  const isEbsPollock = () => area==="bsai" && stock==="EBS pollock";
  if(pollockViews.includes(view)){area="bsai";stock="EBS pollock";}
  if(!species[area].some(x=>x.stock===stock)) stock=area==="goa"?"Pollock":"EBS pollock";
  const rampStocks = {
    bsai:["Greenland turbot","Pacific cod"],
    goa:["Pollock","Pacific cod","Dusky rockfish","Pacific ocean perch","Northern rockfish"]
  };
  let breakdown = q.get("breakdown") !== "0";
  let period = allowed(["first","second","adjacent","feb"],"period");
  const goaAge = {...ageTypes, maturity:["Maturity","Proportion mature","maturity","fraction",3]};
  let panel = allowed(["waterfall","impact","ramp","ages","swap","refit","bins"],"panel");
  const codAge={...ageTypes,sel:["Selectivity","Fleet-weighted selectivity","sel","relative",4],spawn:["Mature weight","Mature female weight per population fish (kg)","spawn","kg",5],M:["Natural mortality","Natural mortality per year","M","per year",4]};
  let measure = allowed(Object.keys({...goaAge,...codAge}),"measure");
  const isCod = () => stock==="Pacific cod";
  const isEast = () => isCod() && area==="bsai";
  const gulfCase = () => (isEast()?east:isCod()?cod:goa)[period];
  const gulfTitle = () => isEast()?"EBS Pacific cod":isCod()?"GOA Pacific cod":"GOA pollock W/C/WYK";
  const febMode=()=>view==="species" && area==="goa" && isCod() && period==="feb";
  const leftLabel=k=>febMode()?"Feb 2026":2024+k;
  const rightLabel=k=>febMode()?"Nov 2026":2026+k;
  const gulfFile = () => isEast()?"ebs-pacific-cod-":isCod()?"goa-pacific-cod-":"goa-pollock-";
  const codHelp=["Terminal abundance at ages 3+","Terminal age distribution","Selectivity and relative fishing effort","Effective kg per fish","Mature female weight","Benchmark and forecast recruitment","Total catch in the assessment year","Forecast and benchmark M"];
  const isGoa = () => view==="species" && bio && (isCod() || (area==="goa" && stock==="Pollock")) && period!=="adjacent";
  $("goanav").onclick = e => {
    if (e.target.dataset.panel) { panel=e.target.dataset.panel; render(); }
  };
  let fit=allowed(["base","both"],"fit");
  let base=allowed(["November","February"],"base");
  const binKeys=["length_cm","weight_kg","N_million","change","ssb"];
  let step=allowed(["both","shift","width"],"step");
  let metric=allowed(binKeys,"metric");
  function binPanel(){
    const d=bins[base][step], a=d.rows[0], b=d.rows[11], idx=binKeys.indexOf(metric);
    const names=["Length (cm)","Weight (kg)","Numbers (million fish)","Change in numbers (%)","Annual SSB change (%)"];
    const plot=d.charts[idx];
    const steps={both:"Both corrections",shift:"1 · Shift by 1 cm",width:"2 · Widen to 5 cm"};
    const before=step==="width"?"Shifted":"February", after=step==="shift"?"Shifted":"November";
    $("app").querySelector(".mast h1").textContent="GOA Pacific cod · Length bins";
    $("app").querySelector(".mast p").textContent=base+" 2026 data held fixed · "+before+" → "+after+" bins · Full SS3 refits";
    $("numbers").innerHTML=[["Growth K",a.K,b.K,4],["Baseline M",a.M,b.M,4],["2027 SSB (t)",a.SSB2027,b.SSB2027,1],["2027 ABC (t)",a.ABC2027,b.ABC2027,1]].map(([label,x,y,p])=>
      `<div><span>${label}</span><strong style="font-size:clamp(15px,1.5vw,22px)">${n(x,p)} → ${n(y,p)}</strong><span>${signed(y-x,p)} · ${signed(100*(y/x-1),1)}%</span></div>`).join("");
    $("controls").innerHTML="";
    for(const [label,choices,value,update] of [
      ["Assessment data",["November","February"],base,v=>base=v],
      ["Correction",Object.keys(steps),step,v=>step=v],
      ["Age measure",binKeys,metric,v=>metric=v]]){
      const s=document.createElement("select");
      s.setAttribute("aria-label",label);
      choices.forEach((v,i)=>s.add(new Option(choices===binKeys?names[i]:steps[v]||v+" data",v)));
      s.value=value;
      s.onchange=e=>{e.stopPropagation();update(s.value);render();};
      $("controls").append(s);
    }
    $("units").textContent=names[idx];
    $("legend").innerHTML=idx>=3?'<i class="pos"></i>Increase <i class="neg"></i>Decrease':'<i class="old"></i>'+before+' bins <i class="pos"></i>'+after+' bins';
    const one=bins[base].shift, two=bins[base].width;
    $("context").innerHTML=`<h3>Two corrections</h3><p>For one historical sample, SS3 first shifts the effective length from 23.5 to 24.5 cm, then includes 24.5–28.5 cm. Each step refits growth, survival and abundance together.</p>
      <p><b>2027 ABC · ${base} data</b><br>1 · Shift ${signed(one.rows[11].ABC2027-one.rows[0].ABC2027,1)} t<br>2 · Widen ${signed(two.rows[11].ABC2027-two.rows[0].ABC2027,1)} t</p>
      <p><b>${steps[step]} · 1977–${d.years.at(-1).year}</b><br>Mean SSB change ${signed(d.mean,2)}%<br>Mean absolute change ${n(d.absolute,2)}%</p>`;
    const x=d.rows[4],y=d.rows[15];
    $("insight").textContent=`Age 4 · 2023 cohort with ${base} data. Weight rises from ${n(x.weight_kg,3)} to ${n(y.weight_kg,3)} kg while abundance falls from ${n(x.N_million,2)} to ${n(y.N_million,2)} million fish.`;
    if(idx===4) $("insight").textContent="On November data the shift alone gives 0.46% mean absolute SSB change. The full correction gives 2.01%. The authors’ exact comparison remains unconfirmed.";
    $("note").textContent="January 2027 forecasts · 10+ includes older fish. M is estimated freely here. The M refit tab instead constrains mortality.";
    currentTitle="GOA cod · "+base+" · "+steps[step]+" · "+names[idx];
    currentSVG=exportFigure(plot.full,currentTitle,before+" → "+after+" bins · "+$("legend").innerText,"SS3 Model 24.0 · Conditional age-at-length refits");
    $("img").src=imgURI(narrow.matches?plot.small:plot.full);
    $("img").alt=currentTitle+(idx===4?" by year":" by age");
    currentFile="goa-cod-2027-bins-"+base+"-"+step+"-"+metric;
    if(idx===4){
      currentCSV=d.years.map(r=>({base,step,...r}));
      table(["Year",before+" SSB (t)",after+" SSB (t)","Change (%)"],d.years.map(r=>[r.year,n(r.before_t),n(r.after_t),signed(r.change_pct,2)]));
      return;
    }
    currentCSV=d.rows.map(r=>({...r,age:r.age===10?"10+":r.age,year:2027,change_N_pct:100*(r.N_million/d.rows[r.age].N_million-1)}));
    table(["Age",before+" cm",after+" cm",before+" kg",after+" kg",before+" millions",after+" millions","Δ N (%)"],currentCSV.slice(11).map((r,i)=>{
      const o=currentCSV[i];
      return [r.age,n(o.length_cm),n(r.length_cm),n(o.weight_kg,4),n(r.weight_kg,4),n(o.N_million,3),n(r.N_million,3),signed(r.change_N_pct,1)];
    }));
  }
  function refitPanel(){
    const d=refits[period], original=d.rows[0], fixed=d.rows[fit==="base"?1:2];
    const year=fixed.year, loss=-fixed.change_t, swap=d.swap, extra=loss-swap;
    const mode=fit==="base"?"Baseline M fixed":"Both rates fixed";
    $("app").querySelector(".mast h1").textContent="GOA Pacific cod · Refitting M";
    $("app").querySelector(".mast p").textContent="November 2026 · Lower baseline M from 0.530895 to "+n(fixed.M,6)+" per year";
    $("numbers").innerHTML = `<div><span>Original · ${year}</span><strong>${n(original.ABC_t,0)} <small>t</small></strong></div><span class="arrow">→</span><div><span>Projection only</span><strong>${n(original.ABC_t-swap,0)} <small>t</small></strong></div><div class="net"><span>Full refit</span><strong>${n(fixed.ABC_t,0)} <small>t</small></strong></div>`;
    $("controls").insertAdjacentHTML("beforeend",'<select id="refit-choice" aria-label="Mortality constraint"><option value="base">Fix baseline M</option><option value="both">Fix both M rates</option></select>');
    document.getElementById("refit-choice").value=fit;
    $("units").textContent=year+" ABC reduction (metric tons)";
    $("legend").textContent="Band width shows each share of the reduction";
    $("context").innerHTML="<h3>Same 2026 data</h3><p>The projection swap changes forecast and benchmark M with all other inputs held at 2026 values. The full refit estimates the remaining parameters again.</p><p>The 2014–16 rate "+(fit==="base"?"is re-estimated at "+n(fixed.M_2014_16,6)+".":"is also fixed at "+n(fixed.M_2014_16,6)+".")+"</p><p>Additional refit is the difference between these scenarios. The eight-factor waterfall averages across different starting inputs.</p>";
    $("insight").innerHTML="<b>Fixing M lowers "+year+" ABC by "+n(loss,0)+" t ("+n(-fixed.pct_change,1)+"%).</b> The projection swap accounts for "+n(100*swap/loss,1)+"% of that reduction. Refitting adds "+n(extra,0)+" t. Female spawning biomass changes from "+n(original.SSB_t,0)+" to "+n(fixed.SSB_t,0)+" t.";
    $("note").textContent="Projection-only ABC uses the swap difference applied to the original SS3 forecast. Each refit uses its own 2027 ABC for the 2028 projection.";
    if(febMode()){
      $("insight").innerHTML+="<br>The refit is "+signed(fixed.ABC_t-32209,0)+" t relative to February’s 32,209 t forecast for 2027.";
      $("note").textContent="The projection-only change applies February M to the November projection. The full refit uses the November data.";
    }
    currentTitle="GOA Pacific cod · "+year+" · "+(febMode()?"Feb M · ":"")+mode;
    currentFile="goa-cod-refit-"+(febMode()?"feb-":"")+year+"-"+fit;
    currentSVG=exportFigure(d[fit],currentTitle,"ABC reduction (t) relative to the 2026 assessment","The two branches sum to the full reduction. Source: SS3 Model 24.0 and the projection replay.");
    $("img").src=imgURI(d[fit]); $("img").alt=currentTitle+" · "+$("insight").textContent;
    const rows=[["Original",original.ABC_t],["Projection only",original.ABC_t-swap],["Base fixed",d.rows[1].ABC_t],["Both fixed",d.rows[2].ABC_t]];
    currentCSV=rows.map(([scenario,ABC_t],i)=>({year,scenario,ABC_t,change_t:ABC_t-original.ABC_t,additional_refit_t:i>1?ABC_t-original.ABC_t+swap:"",...(i===1?{SSB_t:"",B40_t:"",SSB_B40:"",F40:"",F_ABC:"",M:"",M_2014_16:"",pct_change:-100*swap/original.ABC_t}:d.rows[i===0?0:i-1])}));
    table(["Scenario","ABC (t)","Change (t)","Change (%)"],rows.map(([label,v])=>[label,n(v,1),signed(v-original.ABC_t,1),signed(100*(v/original.ABC_t-1),1)]));
    if(febMode()) currentCSV.forEach(r=>{r.constraint_source="February 2026";r.february_ABC_t=32209;});
    const comparison=$("values").firstElementChild;
    table(["Year","Age","Original (M fish)","Refit (M fish)","Change (%)"],d.ages.map(r=>[r.year,r.age===10?"10+":r.age,n(r.original,3),n(r[fit],3),signed(100*(r[fit]/r.original-1),1)]));
    const heading=document.createElement("h3");
    heading.textContent="Numbers at age · "+mode+" · millions of fish";
    $("values").prepend(comparison,heading);
  }
  function goaPanel(g,k) {
    const canRefit=isCod() && !isEast();
    $("goanav").querySelector('[data-panel="refit"]').hidden=!canRefit;
    $("goanav").querySelector('[data-panel="bins"]').hidden=!febMode();
    if(panel==="bins" && !febMode()) panel="waterfall";
    if(!canRefit && panel==="refit") panel="waterfall";
    const a=g.runs[0], b=g.runs.at(-1), swap=panel==="swap";
    $("goanav").hidden=false;
    $("goanav").querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",el.dataset.panel===panel));
    $("app").querySelector(".eyebrow").textContent=gulfTitle()+(febMode()?" / 2027 ABC · February vs November 2026":" / 2024 & 2026 assessments");
    $("mix").hidden=!swap; $("chart").hidden=swap;
    if(panel==="bins") return binPanel();
    if(panel==="refit") return refitPanel();
    if(swap){
      const r=g.runs[mask], delta=r.ABC-a.ABC;
      $("numbers").children[2].innerHTML=`<span>Selected inputs</span><strong>${n(r.ABC,2)} kt</strong>`;
      $("numbers").lastElementChild.innerHTML=`<span>From ${febMode()?"Feb":"2024"} inputs</span><strong class="${tone(delta)}">${signed(delta,2)} kt</strong>`;
      switches();
      $("other").textContent=`B40% ${n(r.B40)} kt · SSB ${n(r.SSB)} kt · SSB/B40% ${n(100*r.ratio)}% · F/F40% ${n(100*r.multiplier)}% · Ramp ${signed(r.ramp,2)} kt`;
      return;
    }
    if(panel==="impact") return;
    const legend=febMode()?'<i class="old"></i>February <i class="pos"></i>November':'<i class="old"></i>2024 inputs <i class="pos"></i>2026 inputs';
    const metricsByAge=isCod()?codAge:goaAge;
    if(!Object.hasOwn(metricsByAge,measure)) measure="abc";
    const key=panel==="ages"?measure:panel;
    let title="Seven input contributions", note="Order-averaged contributions. Mature weight combines spawning weight and maturity.";
    if(isCod()){title="Eight input contributions";note="Natural mortality changes survival and reference points. Contributions average all 40,320 orders."; }
    if(panel==="ramp"){
      title="Tier 3 ramp and B40%";
      note="Each point uses its own B40%. The ramp difference is already included in the input contributions.";
      const rec=.2*(b.R-a.R)*(a.SPR0+b.SPR0), spr=b.B40-a.B40-rec;
      $("units").textContent="Tier 3 fishing rate relative to F40%";
      $("legend").innerHTML=legend;
      $("insight").innerHTML=`<b>Change at full F40% ${signed(b.full-a.full,2)} kt · Change from ramp ${signed(b.ramp-a.ramp,2)} kt</b><br>
        At each projected population, the ramp reduces catch by ${n(-a.ramp,2)} and ${n(-b.ramp,2)} kt respectively. These two changes sum to the reconstructed ABC change. The input contributions already include the ramp response.<br><br>
        <b>B40% moved from ${n(a.B40)} to ${n(b.B40)} kt.</b> ${isCod()?"Benchmark recruitment":"Mean recruitment"} contributed ${signed(rec,2)} kt and unfished spawning biomass per recruit contributed ${signed(spr,2)} kt. These are biomass changes, separate from catch.`;
      const rows=[["Mean recruitment (million)","R",0],["Unfished spawning kg per recruit","SPR0",5],["B40% (kt)","B40",2],["SSB at ABC (kt)","SSB",2],["SSB / B40%","ratio",4],["F40%","F40",4],["F at ABC","F_ABC",4],["F / F40%","multiplier",4],["Catch at full F40% (kt)","full",3],["Ramp effect (kt)","ramp",3],["Maximum ABC (kt)","ABC",3]];
      if(isCod()){
        rows.push(["Projection M per year","M_projection",5],["Benchmark M per year","M_benchmark",5]);
        $("insight").innerHTML+="<br><br><b>Natural mortality alone</b> · "+signed(g.effects[7]-g.mRamp,3)+" kt at full F40% and "+signed(g.mRamp,3)+" kt through the ramp, averaging all swap orders. Together these give the M contribution.";
      }
      if(isCod()) rows.splice(0,1,["Benchmark recruitment (million)","R",3],["Forecast recruitment (million)","forecast_R",3]);
      table(["Quantity",leftLabel(k),rightLabel(k),"Change"],rows.map(([l,x,d])=>[l,n(a[x],d),n(b[x],d),signed(b[x]-a[x],d)]));
      currentCSV=rows.map(([quantity,x])=>({quantity,from:leftLabel(k),to:rightLabel(k),old:a[x],updated:b[x],change:b[x]-a[x],B40_recruitment_effect_kt:rec,B40_spr_effect_kt:spr}));
    } else if(panel==="ages"){
      const [label,units,x,unit,dp]=metricsByAge[key], scale=x==="N"?1000:1;
      title=label+(isEast()?" · ages 0–14+":isCod()?" · ages 0–10+":" · ages 1–10+");
      note=febMode()?"February in blue, November in teal. Both target 2027.":"Blue represents 2024 inputs and teal 2026 inputs. Age 10+ includes older fish.";
      $("controls").insertAdjacentHTML("beforeend",'<select aria-label="GOA age measure" id="goa-age"></select>');
      const select=document.getElementById("goa-age");
      for(const [v,[name]] of Object.entries(metricsByAge))select.add(new Option(name,v));
      select.value=measure;
      $("units").textContent=units;
      if(key!=="age_delta") $("legend").innerHTML=legend;
      else note="Changes in projected catch at maximum ABC. Age 10+ includes older fish.";
      const d=g.ages.map(r=>r.abc_new-r.abc_old), ageLabel=i=>i===g.ages.length-1?g.ages[i].age+"+":g.ages[i].age;
      $("insight").textContent=`The largest loss in catch at maximum ABC is at age ${ageLabel(d.indexOf(Math.min(...d)))} (${signed(Math.min(...d),2)} kt). The age contributions sum to ${signed(b.ABC-a.ABC,2)} kt across all inputs. Age 10+ includes all older fish.`;
      if(isEast()){
        $("insight").textContent=$("insight").textContent.replace("10+","14+");
        note=note.replace("10+","14+");
      }
      table(["Age",leftLabel(k)+" ("+unit+")",rightLabel(k)+" ("+unit+")","Change"],g.ages.map((r,i)=>[ageLabel(i),n(r[x+"_old"]/scale,dp),n(r[x+"_new"]/scale,dp),signed((r[x+"_new"]-r[x+"_old"])/scale,dp)]));
      currentCSV=g.ages.map((r,i)=>({from:leftLabel(k),to:rightLabel(k),age:ageLabel(i),measure:label,unit,old:r[x+"_old"]/scale,updated:r[x+"_new"]/scale,change:(r[x+"_new"]-r[x+"_old"])/scale}));
    } else $("units").textContent="Reconstructed maximum ABC (kt)";
    currentTitle=gulfTitle()+" · "+caseLabels[period]+" · "+title;
    currentSVG=exportFigure(g.charts[key],currentTitle,$("units").textContent+(isCod()?" · Stock Synthesis":" · Rounded SAFE inputs"),note);
    $("img").src=imgURI((narrow.matches?g.mobile:g.charts)[key]); $("img").alt=currentTitle;
    currentFile=gulfFile()+period+"-"+key;
  }

  function goaBreakdown() {
    const g = gulfCase(), [a,b] = g.model, [old,now] = g.reported;
    const gap = now-old-(b-a);
    const k = period === "first" ? 1 : 2;
    $("controls").innerHTML = '<button type="button" id="goa-back">← Reported totals</button>';
    if(!febMode()) $("controls").append(rampCompareButton());
    document.getElementById("goa-back").onclick = () => {if(febMode()) period="first";bio=false;render();};
    $("numbers").innerHTML = `<div><span>Rebuilt · ${leftLabel(k)}</span><strong>${n(a,2)} kt</strong></div><span>→</span><div><span>Rebuilt · ${rightLabel(k)}</span><strong>${n(b,2)} kt</strong></div><div class="net"><span>W/C/WYK change</span><strong class="down">${signed(b-a,2)} kt</strong></div>`;
    $("app").querySelector(".mast h1").textContent = "GOA pollock ABC breakdown";
    $("app").querySelector(".mast p").textContent = "Western, Central and West Yakutat · Tier 3 reconstruction from rounded SAFE tables";
    $("units").textContent = "Maximum ABC contribution (kt)";
    $("legend").innerHTML = '<i class="pos"></i>Increase <i class="neg"></i>Decrease';
    $("context").innerHTML = "<h3>Seven inputs · 128 combinations</h3><p>Each contribution averages all 5,040 orders. Spawning weight and maturity change together. Catch assumptions include the assessment year.</p><p>Choose either matched horizon. Adjacent years show reported totals only.</p>";
    $("note").textContent = "Approximate deterministic replay · 1 kt = 1,000 metric tons · See Methods & data for GOA sources.";
    $("insight").innerHTML = `<b>Reported W/C/WYK ABC fell from ${n(old,3)} to ${n(now,3)} kt.</b> The seven inputs explain ${signed(b-a,3)} kt of the change. The remaining ${signed(gap,3)} kt is the replay difference. Southeast Outside adds −4.049 kt separately, giving ${signed(now-old-4.049,3)} kt Gulf-wide.`;
    currentTitle = gulfTitle()+" · "+caseLabels[period]+" · "+signed(b-a,2)+" kt";
    currentSVG = exportFigure(g.plot,currentTitle,"Reconstructed maximum ABC contributions (kt) · 128 combinations","Rounded SAFE inputs, fixed recruitment. Spawning weights include maturity. Southeast Outside excluded.");
    $("img").src = imgURI(narrow.matches ? g.compact : g.plot); $("img").alt=currentTitle;
    currentFile=gulfFile()+period+"-decomposition";
    currentCSV=g.labels.map((input,i)=>({input,contribution_kt:g.effects[i],from:leftLabel(k),to:rightLabel(k),model_old_kt:a,model_new_kt:b,reported_old_kt:old,reported_new_kt:now,replay_gap_kt:gap,seo_change_kt:-4.049}));
    table(["Projection input","Change (kt)"],[...currentCSV.map(r=>[r.input,signed(r.contribution_kt,3)]),["Reconstructed change",signed(b-a,3)],["Replay difference",signed(gap,3)],["Reported W/C/WYK",signed(now-old,3)],["Southeast Outside","−4.049"],["GOA total",signed(now-old-4.049,3)]]);
    if(isCod()){
      $("app").querySelector(".mast h1").textContent=gulfTitle()+" ABC breakdown";
      $("app").querySelector(".mast p").textContent = isEast()?"Models 24.1 and 26.1 · Eastern Bering Sea only":"Model 24.0 · Tier 3b · Stock Synthesis forecasts";
      $("numbers").lastElementChild.innerHTML='<span>Rebuilt change</span><strong class="'+tone(b-a)+'">'+signed(b-a,3)+' kt</strong>';
      $("context").innerHTML="<h3>Eight inputs · 256 combinations</h3><p>Contributions average all 40,320 swap orders. M changes survival, B40% and F40%. Terminal numbers stay fixed when switching M alone. Recruitment switches benchmark and forecast values together.</p><p>Each second-year projection removes its own first-year ABC.</p>";
      $("note").textContent="Age-based replay of rounded SS3 output · 1 kt = 1,000 t";
      $("insight").textContent="Reported ABC moved from "+n(old,3)+" to "+n(now,3)+" kt. The eight contributions total "+signed(b-a,3)+" kt. The remaining difference is "+signed(gap*1000,2)+" t.";
      currentSVG=exportFigure(g.plot,currentTitle,"Order-averaged ABC contributions (kt)",gulfTitle()+" · SS3 · 256 combinations");
      const m=g.effects[7], start=g.runs[0], end=g.runs.at(-1);
      $("insight").innerHTML="<b>Natural mortality contributed "+signed(m*1000,0)+" t ("+n(100*m/(now-old),1)+"% of the reported change).</b> "+$("insight").textContent;
      const rates='<p>Projection M '+n(start.M_projection,4)+' → '+n(end.M_projection,4)+' per year. Benchmark M '+n(start.M_benchmark,4)+' → '+n(end.M_benchmark,4)+' per year.</p>';
      $("context").innerHTML+=rates;
      if(febMode()){
        $("app").querySelector(".mast p").textContent="2027 ABC · February’s second forecast versus November’s first forecast";
        $("context").innerHTML="<h3>One fishing year · 2027</h3><p>February projected the January 2026 population. November re-estimated it. Both use 41,520 t of removals in 2026.</p><p>Contributions average all 40,320 input orders. Select M refit to see the sensitivity with November data and February mortality.</p>"+rates;
        $("note").textContent="February ABC 32,209 t · November ABC 41,937 t · Reported increase 9,728 t. Rounded SS3 inputs.";
      }
      const extra=[];
      if(isEast()){
        const ai=k===1?-.403:0;
        currentCSV.forEach(r=>r.ai_change_kt=ai);
        extra.push(["Aleutian Islands",signed(ai,3)],["BSAI total",signed(now-old+ai,3)]);
        $("context").innerHTML+="<p>Age 14+ combines older fish. Mixed runs use the 2024 age proportions within that group. The Aleutian Islands change is separate.</p>";
      }
      currentCSV.forEach(r=>delete r.seo_change_kt);
      table(["Projection input","Change (kt)"],[...currentCSV.map(r=>[r.input,signed(r.contribution_kt,3)]),["Rebuilt change",signed(b-a,3)],["Replay difference",signed(gap,4)],["Reported change",signed(now-old,3)],...extra]);
    }
    goaPanel(g,k);
  }

  let bio = q.has("bio") ? q.get("bio")==="1" : !q.has("view");
  const replayTable=document.createElement("table");
  replayTable.createTHead().id="abc-rhead";
  replayTable.createTBody().id="abc-rrows";
  $("rtable").append(replayTable);
  const replayMetrics=["F40","SSB","ABC"], treatments=["age","uniform","mixed"];
  const treatmentNames={age:"Age-specific",uniform:"Uniform",mixed:"Mixed"};
  function replayRows(){
    const tol=Number($("rt").value), metric=$("rm").value;
    const rows=replay.filter(r=>(!$("rf").value||r.fmp===$("rf").value)&&
      (!$("rs").value||r.stock===$("rs").value)&&(!$("ry").value||r.year===Number($("ry").value)));
    const pass=(r,t,k)=>Math.abs(r[t+"_"+k]-r["saved_"+k])<=tol*r["saved_"+k];
    const matches=(r,ks)=>treatments.filter(t=>ks.every(k=>pass(r,t,k)));
    const labels=ts=>ts.map(t=>treatmentNames[t]).join(" + ")||"None";
    const results=rows.map(r=>({...r, tolerance_percent:tol*100,
      ...Object.fromEntries(replayMetrics.map(k=>["match_"+k,labels(matches(r,[k]))])),joint:labels(matches(r,replayMetrics))}));
    $("rcsv").onclick=()=>csv(results,"selectivity-replays-"+($("rf").value||"both"));
    $("rcount").textContent=rows.length+" run-years · Joint matches · "+
      treatments.map(t=>treatmentNames[t]+" "+rows.filter(r=>matches(r,replayMetrics).includes(t)).length).join(" · ")+
      " · No joint match "+results.filter(r=>r.joint==="None").length;
    $("rhint").textContent="F40% alone cannot separate age-specific and mixed selection. Each uses the same reference curve.";
    const columns=metric==="all"?["F40%","SSB","ABC","Joint match"]:["Archived "+(metric==="F40"?"F40%":metric),...Object.values(treatmentNames)];
    $("rhead").innerHTML="<tr>"+["FMP","Stock","Year","Run",...columns].map(c=>"<th>"+c+"</th>").join("")+"</tr>";
    const fmt=x=>x.toLocaleString("en-US",{maximumSignificantDigits:7});
    $("rrows").innerHTML=results.map(r=>{
      let cells;
      if(metric==="all"){
        cells=replayMetrics.map(k=>'<td class="'+(r["match_"+k]==="None"?"miss":"")+'">'+r["match_"+k]+'<small>'+fmt(r["saved_"+k])+'</small></td>').join("")+
          '<td class="'+(r.joint==="None"?"miss":"pass")+'">'+r.joint+'</td>';
      }else{
        const base=r["saved_"+metric];
        cells="<td>"+fmt(base)+"</td>"+treatments.map(t=>{
          const v=r[t+"_"+metric],delta=100*(v-base)/base,ok=pass(r,t,metric);
          return '<td class="'+(ok?"pass":"")+'">'+fmt(v)+'<small>'+(ok?"Match · ":"")+(delta>0?"+":"")+delta.toFixed(4)+'%</small></td>';
        }).join("");
      }
      return `<tr><td>${r.fmp}</td><td>${r.stock}</td><td>${r.year}</td><td><a href="${r.source}" target="_blank" rel="noopener">${r.run}</a></td>${cells}</tr>`;
    }).join("");
    $("rrows").closest(".scroll-table").scrollTop=0;
  }
  function replayYears(){
    const years=replay.filter(r=>(!$("rf").value||r.fmp===$("rf").value)&&(!$("rs").value||r.stock===$("rs").value)).map(r=>r.year);
    $("ry").replaceChildren(new Option("All years",""),...[...new Set(years)].sort().map(y=>new Option(y,y)));
    replayRows();
  }
  function replayStocks(selected){
    const names=replay.filter(r=>!$("rf").value||r.fmp===$("rf").value).map(r=>r.stock);
    $("rs").replaceChildren(new Option("All stocks",""),...[...new Set(names)].sort().map(s=>new Option(s,s)));
    if(names.includes(selected)) $("rs").value=selected;
    replayYears();
  }
  $("rf").onchange=()=>replayStocks("");
  $("rs").onchange=replayYears;
  $("ry").onchange=$("rt").onchange=$("rm").onchange=replayRows;
  function openReplay(fmp,selected){
    $("rf").value=fmp;
    replayStocks(selected);
    $("replay").open=true;
    $("replay").scrollIntoView();
  }
  $("replay").addEventListener("toggle",()=>{if($("replay").open&&!$("rs").options.length) replayStocks("");});
  function historyRows(){
    const rows=archive.filter(r=>(!$("hf").value||r.fmp===$("hf").value)&&(!$("hs").value||r.stock===$("hs").value));
    const sum=key=>rows.reduce((a,r)=>a+Number(r[key]),0);
    $("hcount").textContent=rows.length+" files · "+sum("curves")+" selectivity curves · "+sum("constant")+" constant across ages";
    $("hcsv").onclick=()=>csv(rows,"historical-selectivity");
    $("hrows").innerHTML=rows.map(r=>{
      const v=r.schedules.split(" ").map(Number), m=Number(r.ages);
      const paths=Array.from({length:Number(r.curves)},(_,j)=>{
        const pts=v.slice(j*m,(j+1)*m).map((x,i)=>[2+92*i/(m-1),32-30*x/Number(r.maximum)].join(",")).join(" ");
        return '<polyline fill="none" stroke="'+["#146684","#ca541f","#673797","#26814d"][j]+'" stroke-width="1.7" points="'+pts+'"/>';
      });
      return `<tr><td>${r.fmp}</td><td>${r.stock}</td><td><a href="${r.source}" target="_blank" rel="noopener">${r.archive}</a></td><td><svg width="96" height="34" role="img" aria-label="${r.constant} of ${r.curves} constant">${paths.join("")}</svg></td><td>${r.minimum} – ${r.maximum}</td><td>${m}</td><td>${r.sexes}</td><td>${r.gears}</td><td>${100*r.ABC_SPR}%</td></tr>`;
    }).join("");
  }
  function historyStocks(selected){
    const stocks=[...new Set(archive.filter(r=>!$("hf").value||r.fmp===$("hf").value).map(r=>r.stock))].sort();
    $("hs").replaceChildren(new Option("All stocks",""),...stocks.map(x=>new Option(x,x)));
    if(stocks.includes(selected)) $("hs").value=selected;
    historyRows();
  }
  $("hf").onchange=()=>historyStocks("");
  $("hs").onchange=historyRows;
  historyStocks("Northern rockfish");
  $("rates").textContent="Rates implied by each published catch limit · "+methods.implied.map(r=>r.year+" "+r.metric+" "+n(r.F,7)).join(" · ");
  function methodButton(value="inferred",title="ADMB vs projak"){
    const button=document.createElement("button");
    button.type="button";
    button.textContent=title;
    button.onclick=()=>{selection=value;bio=true;render();};
    return button;
  }
  function rampCompareButton(value="seven",title="Compare seven stocks"){
    const button=methodButton(value,title);
    button.onclick=()=>{selection=value;bio=false;render();};
    return button;
  }
  function rampComparePanel(){
    const fixed=selection==="fixed", d=methods[selection], rows=d.rows;
    currentTitle="Tier 3 ramp timing";
    $("app").querySelector(".eyebrow").textContent="GOA and BSAI / 2026 projections";
    $("app").querySelector(".mast h1").textContent=currentTitle;
    $("app").querySelector(".mast p").textContent="2026 assessments · Five Gulf of Alaska stocks, EBS Pacific cod and BSAI Greenland turbot";
    const back=rampCompareButton("age","← ABC by stock");
    back.onclick=()=>openStock();
    $("controls").replaceChildren(back);
    for(const [key,label] of [["seven","Update 2027 pollock catch"],["fixed","Hold 2027 pollock catch fixed"]]){
      const b=rampCompareButton(key,label);
      b.setAttribute("aria-pressed",String(selection===key));
      $("controls").append(b);
    }
    $("controls").append(rampCompareButton("timing","Long-term rockfish ramp"));
    const cards=[["Pollock · 2027",rows[0]],["Pollock · 2028",rows[1]],["Both cod stocks · 2027–28",rows[2]]];
    $("numbers").innerHTML=cards.map(([label,r])=>`<div><span>${label}</span><strong>${signed(r.delta_t,0)} t</strong></div>`).join("");
    $("context").innerHTML="<h3>What changes?</h3><p>Both rules account for natural mortality before spawning. The through-spawn rule also counts fishing deaths when setting maximum F. The projak-style rule leaves those deaths out of the ramp check. Fishing still affects survival.</p><p>Pollock spawns in March. Its 2027 trigger rises from 228,801 to 239,313 t, just above B40% (238,162 t). Both Pacific cod models evaluate spawning at the start of the year, so the rules coincide.</p><h3>BSAI evidence</h3><p>EBS cod Model 26.1 specifies month 1. Greenland turbot also uses month 1. Both rules give identical maximum ABCs in every paired draw.</p>";
    $("units").textContent="Maximum F · Natural mortality alone vs through spawning";
    $("legend").textContent="ABC changes in tonnes";
    $("insight").textContent=fixed?
      "Keeping 2027 pollock catch at 155,551 t isolates the 2028 timing effect (+3,639 t). Taking the higher ABC in 2027 reduces that gain by about 1,710 t.":
      "Taking the higher pollock ABC in 2027 leaves fewer survivors. The 2028 gain falls from 3,639 to 1,929 t. POP and dusky remain above the ramp trigger in both years.";
    $("context").innerHTML+=`<h3>Greenland turbot · verified</h3><p>Both timing rules give ${n(methods.gt[0].through,2)} t in 2027 and ${n(methods.gt[1].through,2)} t in 2028 (1,000 paired draws per year). The table uses published maxima of 1,166 and 952 t. Council ABCs were 875 and 714 t.</p>`;
    const maximum=methods.northernTiming.find(r=>r.scenario===1 && r.year===2028);
    $("context").innerHTML+=`<h3>Northern rockfish</h3><p>Expected catches of 1,326 and 1,244 t keep the stock above B40% (31,404 t) under both rules in all 1,000 draws. The table applies the estimated change to reported ABC.</p><p>Taking the full 2027 ABC instead puts 2028 on the ramp. Under that scenario, natural mortality alone gives ${n(maximum.natural_abc,0)} t versus ${n(maximum.spawn_abc,0)} t through spawning (+${n(maximum.delta,0)} t).</p>`;
    $("note").textContent="Northern uses reconstructed inputs, mixed selectivity and inferred F40%. The long-term chart uses maximum catches. Pollock (W/C/WYK) uses rounded inputs calibrated to reported ABC and SSB.";
    currentFile="goa-bsai-ramp-"+selection;
    currentCSV=rows.map(r=>({...r,natural_only_abc_t:r.delta_t==null?null:r.reported_t+r.delta_t}));
    currentSVG=exportFigure(d.full,currentTitle,$("units").textContent,rows[0].pollock_history+" · 2027 pollock");
    $("img").src=imgURI(narrow.matches?d.small:d.full);
    $("img").alt=currentTitle+". "+$("insight").textContent;
    table(["Stock","Year","F through spawn","F natural only","Published ABC (t)","ABC + timing effect (t)","Change (t)"],currentCSV.map(r=>[r.stock,r.year,n(r.through_spawn,r.stock==="Greenland turbot"?2:5),n(r.natural_only,r.stock==="Greenland turbot"?2:5),n(r.reported_t,0),r.delta_t==null?"—":n(r.natural_only_abc_t,0),r.delta_t==null?"—":signed(r.delta_t,0)]));
  }
  const compareButton=()=>methodButton("compare","Compare three rockfish");
  function rockComparison(){
    const timing=selection==="timing", d=methods[selection], rows=d.rows;
    currentTitle="GOA rockfish · "+(timing?"Tier 3 ramp":"Selectivity and ABC");
    $("app").querySelector(".eyebrow").textContent="Gulf of Alaska / 2026 projections";
    $("app").querySelector(".mast h1").textContent=currentTitle;
    $("app").querySelector(".mast p").textContent="Pacific ocean perch (POP), dusky and Northern rockfish · 2026 assessments";
    const back=methodButton("age","← "+stock);
    back.onclick=()=>{selection="age";bio=false;render();};
    $("controls").replaceChildren(back);
    for(const [key,label] of [["compare","Selectivity"],["timing","Tier 3 ramp"]]){
      const b=methodButton(key,label);
      b.setAttribute("aria-pressed",String(selection===key));
      $("controls").append(b);
    }
    $("controls").append(rampCompareButton());
    const cards=timing?[["POP · 2027–28","Above B40%"],["Dusky · 2027–28","Above B40%"],["Northern · 2028","On ramp"]]:
      [["POP · closer ABC","Age-specific"],["Dusky · closer ABC","Age-specific"],["Northern · closer ABC","Mixed"]];
    $("numbers").innerHTML=cards.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join("");
    $("context").innerHTML=timing?
      "<h3>When does fishing count?</h3><p>projak checks the ramp using natural mortality alone. The ADMB-style check also includes fishing through spawning. Each panel has its own F scale.</p><p>POP uses paired simulations. Northern uses reported scenario means. Dusky appears in the table only. Its 2027 and 2028 projections stay above B40% (23,788 t) in all 1,000 draws, so both rules give full F40%.</p>":
      "<h3>Which curve fits?</h3><p>Zero marks the reported ABC. Both projak runs keep each stock’s F40% fixed. Mixed applies equal fishing mortality at every age in the projection. Age-specific uses the fishery curve.</p><p>POP uses reconstructed inputs. Dusky updates catches in the 2024 model. Northern’s F40% of 0.06217 was inferred assuming uniform fishing, which favors the mixed result.</p>";
    $("units").textContent=timing?"Scenario 1 · Maximum F":"2027–28 · ABC difference (%)";
    $("legend").textContent=timing?"Circles show reported F":"Zero = reported ABC";
    $("insight").textContent=timing?
      "Northern’s Scenario 1 maximum-catch 2028 F of 0.0617 matches projak timing. POP’s advice is unchanged, but by 2039 the ramp applies to 28% of draws under projak and 39.1% including fishing. Mean ABC falls by about 123 t.":
      "Age-specific ABC comes within 21 t for POP and 28 t for dusky in both years. Only Northern is closer under mixed selectivity.";
    $("note").textContent="These replays test model behavior. Production software remains unconfirmed. The comparison covers all years shown regardless of the period selector.";
    currentFile="goa-rockfish-"+selection;
    currentCSV=rows;
    currentSVG=exportFigure(d.full,currentTitle,$("units").textContent,timing?"Dusky stays above B40% in both advice years":"Northern F40% inferred under uniform fishing");
    $("img").src=imgURI(narrow.matches?d.small:d.full);
    $("img").alt=currentTitle+". "+$("insight").textContent;
    if(timing) table(["Stock","Year","Reported F","projak","Through spawn"],rows.map(r=>[r.stock,r.year,r.reported==null?"—":n(r.reported,4),n(r.projak,6),n(r.through_spawn,6)]));
    else table(["Stock","Year","F40%","Reported (t)","Age-specific (t)","Mixed (t)"],rows.map(r=>[r.stock,r.year,n(r.F40,7),n(r.reported,0),n(r.age,0),n(r.mixed,0)]));
  }
  function methodPanel(){
    const ramp=selection==="ramp",common=selection==="common";
    const d=ramp?methods.ramp:methods[selection][period], rows=d.rows;
    const year=period==="first"?2027:2028;
    const caption=ramp?"Tier 3 ramp timing":"Selectivity and ABC · "+year;
    $("app").querySelector(".mast h1").textContent="Northern rockfish · "+caption;
    $("app").querySelector(".mast p").textContent="GOA · 2026 assessment · Diagnostic reconstruction";
    $("controls").replaceChildren(experimentButton());
    for(const [key,title] of [["inferred","Inferred F40%"],["common","Common F40%"],["ramp","Tier 3 ramp"]]){
      const b=methodButton(key,title);
      b.setAttribute("aria-pressed",String(selection===key));
      $("controls").append(b);
    }
    $("controls").append(compareButton());
    const cards=ramp?[["2028 maximum F","0.0617"],["ADMB timing","0.06035"],["projak timing","0.06167"]]:
      [["Reported ABC",n(rows[0].reported_ABC,0)+" t"],["ADMB · mixed",n(rows[1].ABC,1)+" t"],["projak · mixed",n(rows[3].ABC,1)+" t"]];
    $("numbers").innerHTML=cards.map(([key,value])=>`<div><span>${key}</span><strong>${value}</strong></div>`).join("");
    $("context").innerHTML=ramp?
      "<h3>When is SSB measured?</h3><p>ADMB iterates F using spawning biomass after fishing up to spawning. projak uses natural mortality alone for the ramp, then applies fishing when reporting SSB.</p><p>Scenario 1 · B40% = 31,404 t · F40% = 0.06217. Circles show reported F.</p>":
      "<h3>What changes?</h3><p>Age-specific applies the fishery curve throughout. Mixed keeps F40% and applies F equally at every age in the forecast.</p><p>ADMB calculates F40% from the reconstructed schedules. projak reads F40% separately from the terminal selectivity vector.</p>";
    $("units").textContent=ramp?"Scenario 1 · Maximum F":"ABC difference (t) · Labels show ABC";
    $("legend").textContent=ramp?"○ Reported F":"2026–28 catches · 835, 1,326, 1,244 t";
    $("insight").textContent=ramp?
      "With uniform fishing, restoring losses before spawning gives the reported F to four decimals in 2027–2036. The last three years differ by up to 0.00011. These calculations use scenario means.":
      common?"Both use F40% = 0.0615785. Their ABCs differ by less than 3 t within each treatment. Changing selectivity raises projak ABC by "+n(rows[3].ABC-rows[2].ABC,0)+" t.":
      "ADMB calculates F40% = 0.0615785. For projak, 0.06217 is inferred from the published limits under uniform fishing. The close mixed match is partly built into that choice. Use Common F40% to isolate selectivity.";
    $("note").textContent="The final projection inputs and software version remain unverified. See projection evidence below.";
    currentTitle="GOA Northern rockfish · "+caption;
    currentFile="northern-"+selection+(ramp?"":"-"+year);
    currentCSV=rows;
    currentSVG=exportFigure(d.full,currentTitle,ramp?"Scenario 1 · Circles show reported F":"ABC difference from reported (t) · "+(common?"Common":"Inferred")+" F40%",
      "Diagnostic reconstruction · Production workflow unverified");
    $("img").src=imgURI(narrow.matches?d.small:d.full);
    $("img").alt=currentTitle+". "+$("insight").textContent;
    if(ramp) table(["Year","SSB (t)","Reported F","ADMB timing","projak timing"],rows.map(r=>[r.year,n(r.ssb,0),n(r.F,4),n(r.F_using_reported_ssb,6),n(r.F_before_fishing,6)]));
    else table(["Method","Selection","F40%","Female SSB (t)","ABC (t)","ABC gap (t)"],rows.map(r=>[r.engine,r.selection,n(r.F40,7),n(r.SSB,1),n(r.ABC,1),signed(r.gap,1)]));
  }
  function experimentButton(){
    const button=document.createElement("button");
    button.textContent="Compare 3 selectivity experiments";
    button.onclick=()=>{selection="experiments";bio=true;render();};
    return button;
  }
  function northernPanel(reported){
    const d=northern[period], [age,uniform,mixed]=d.rows;
    const year=age.year;
    const labels=["Age-specific","Uniform","Mixed"];
    $("app").querySelector(".mast h1").textContent="Northern rockfish · Selectivity";
    $("app").querySelector(".mast p").textContent="GOA · "+year+" projections using reconstructed 2026 inputs";
    $("numbers").innerHTML=d.rows.map((r,i)=>`<div><span>${labels[i]} · ABC</span><strong>${n(r.ABC_t,0)} t</strong><span>${signed(r.ABC_t-reported,0)} t vs reported</span></div>`).join("");
    $("controls").innerHTML='<button type="button">← Reported totals</button><button type="button">Eight-factor sensitivity</button>';
    $("controls").firstChild.onclick=()=>{selection="age";bio=false;render();};
    $("controls").lastChild.onclick=()=>{selection="age";render();};
    const historyButton=document.createElement("button");
    historyButton.textContent="Historical inputs";
    historyButton.onclick=()=>{
      $("hf").value="GOA";
      historyStocks("Northern rockfish");
      $("history").open=true;
      $("history").scrollIntoView();
    };
    const outputButton=document.createElement("button");
    outputButton.textContent="Historical outputs";
    outputButton.onclick=()=>openReplay("GOA","Northern rockfish");
    $("controls").prepend(methodButton(),compareButton(),historyButton,outputButton);
    $("context").innerHTML=`<h3>Where selection applies</h3><p><b>Age-specific</b> uses the fishery curve for F40% and projections.<br><b>Uniform</b> sets selection to one at every age for both.<br><b>Mixed</b> calculates F40% with the fishery curve, then applies uniform selection to catches and survival.</p><p>Reported ${year} ABC is ${n(reported,0)} t. The mixed run is closest. The authors’ production files remain unverified.</p>`;
    $("units").textContent="Change from age-specific selection";
    $("legend").textContent="Values at right are in original units";
    $("insight").textContent=year===2027?
      "All three runs take 1,326 t in 2027. Uniform and mixed therefore have the same spawning biomass despite different ABC limits.":
      "Each run takes its ABC in 2028 after a common 1,326 t catch in 2027. The mixed run retains the higher F40% and applies it to every age.";
    $("note").textContent="ADMB diagnostic runs · Constant recruitment · The eight-factor analysis uses rounded reference rates.";
    currentTitle="Northern rockfish · "+year+" selectivity experiments";
    currentFile="northern-selectivity-"+year;
    currentSVG=exportFigure(d.full,currentTitle,"F40%, female SSB and ABC relative to the age-specific run","Reconstructed ADMB inputs · Values at right are in original units.");
    $("img").src=imgURI(narrow.matches?d.small:d.full);
    $("img").alt=currentTitle+". Uniform F40% is 0.04024. Age-specific and mixed F40% are 0.06211.";
    currentCSV=d.rows.map((r,i)=>({...r,reference_selection:i===1?"uniform":"age-specific",projection_selection:i===0?"age-specific":"uniform",reported_ABC_t:reported,ABC_gap_t:r.ABC_t-reported}));
    table(["Experiment","F40%","Female SSB (t)","ABC (t)","Catch (t)","Applied F"],d.rows.map((r,i)=>[labels[i],n(r.F40,7),n(r.SSB_t,1),n(r.ABC_t,2),n(r.catch_t,2),n(r.applied_F,7)]));
  }
  let selection=allowed(["age","uniform","experiments","inferred","common","ramp","compare","timing","seven","fixed","five"],"selection");
  if(selection==="five") selection="seven";
  function factorPanel(key,a,b){
    if(key==="nork" && ["inferred","common","ramp"].includes(selection)) return methodPanel();
    if(key==="nork" && selection==="experiments") return northernPanel(b);
    const northern=key==="nork", uniform=northern && selection==="uniform";
    const method=uniform?"Uniform diagnostic":northern?"Age-specific selection":"Aligned age projection";
    const fileKey=northern?key+"-"+selection:key;
    const d=factors[uniform?"norkUniform":key][period], sole=key==="yfs", [x,y]=d.model;
    if(Math.abs(d.values.reduce((s,v)=>s+v,0)-(b-a))>.01) throw Error("ABC endpoints changed");
    $("app").querySelector(".mast h1").textContent=stock+" · ABC contributions";
    $("app").querySelector(".mast p").textContent=area.toUpperCase()+" · "+caseLabels[period]+" · "+(sole?"Published model sequence":method);
    $("controls").innerHTML='<button type="button">← Reported totals</button>';
    $("controls").firstChild.onclick=()=>{bio=false;render();};
    if(!sole){
      if(northern){
        const choice=document.createElement("div");
        choice.className="rock-choice";
        choice.setAttribute("role","group");
        choice.setAttribute("aria-label","2026 projection selectivity");
        for(const [value,title,data] of [["age","Age-specific",factors.nork],["uniform","Uniform diagnostic",factors.norkUniform]]){
          const option=document.createElement("button");
          const abc=data[period].model[1];
          option.type="button";
          option.setAttribute("aria-pressed",String(value===selection));
          option.innerHTML=`${title}<strong>${n(abc,0)} t</strong>${signed(abc-b,0)} t vs reported`;
          option.onclick=()=>{selection=value;render();$("controls").querySelector('[aria-pressed=true]').focus({preventScroll:true});};
          choice.append(option);
        }
        $("controls").append(choice,experimentButton(),methodButton());
      }
      if(["pop","nork"].includes(key)) $("controls").append(compareButton());
      const grid=document.createElement("button");
      grid.textContent="256 input combinations ↓ CSV";
      grid.onclick=()=>csv(d.runs.map(r=>({stock,method,...r})),fileKey+"-projections");
      $("controls").append(grid);
    }
    $("units").textContent="Contribution to reported ABC change (t)";
    $("legend").innerHTML='<i class="pos"></i>Increase <i class="neg"></i>Decrease';
    $("context").innerHTML=sole?
      "<h3>Tier 1 → Tier 3a</h3><p>First apply the alternative Tier 3 ABC in the 2024 model output. Next move to the 2026 Model 25.0, including new data and forecast years. Model 25.0a revises survey age weights. Model 25.0b adds bottom temperature to survey catchability (q).</p><p>This sequence is order dependent. Age-specific swaps require the final 2026 inputs.</p>":
      `<h3>Aligned to January 2026</h3><p>The 2026 chapter’s age counts match 2024 biomass at ages 6+. We advanced the cohorts through two years of catches before projecting ABC.</p>
      <p><b>${method}</b><br>${n(x,1)} → ${n(y,1)} t<br>${signed(y-b,1)} t vs reported in ${period==="first"?2027:2028}.</p>
      ${northern?"<p>Both projections use the published rate of 0.0622. The diagnostic applies it equally across ages from 2026 onward. The authors’ final inputs remain unconfirmed.</p>":""}`;
    if(!sole){
      const [oldB,newB]=key==="pop"?(period==="first"?[637024,634354]:[617148,615309]):
        (period==="first"?[96967,81448]:[95374,80547]);
      // ABC = projected age-2+ biomass × realized catch fraction.
      const scale=(newB-oldB)*(a/oldB+b/newB)/2;
      $("context").insertAdjacentHTML("beforeend",`<details><summary>Check against reported biomass</summary>
        <p>Reported age-2+ biomass changes from ${n(oldB,0)} to ${n(newB,0)} t. ABC as a share of biomass changes from ${n(100*a/oldB,2)}% to ${n(100*b/newB,2)}%.</p>
        <p>Averaging both orders gives ${signed(scale,1)} t from biomass and ${signed(b-a-scale,1)} t from the catch fraction. This separate accounting uses the reported values and sums to the reported change.</p></details>`);
    }
    const gap=(b-a)-(y-x);
    $("insight").textContent=sole?
      "Changing the rule first moves ABC from "+n(a,0)+" to "+n(a+d.values[0],0)+" t. The subsequent model and data changes together contribute "+signed(b-a-d.values[0],0)+" t.":
      "Eight modeled effects sum to "+signed(y-x,1)+" t. The unexplained difference of "+signed(gap,1)+" t brings the total to "+signed(b-a,0)+" t."+(gap*(b-a)>0 && (b-a)*(y-x)<0?" The reconstruction reverses the direction of the reported change.":"");
    $("note").textContent=sole?"Ordered contrasts from published ABCs · See Methods & data for model definitions.":"Deterministic sensitivity · The unexplained gap has no biological attribution.";
    currentTitle=stock+" · "+caseLabels[period]+" · ABC change (t)";
    if(northern) $("note").textContent="Select a treatment to compare contributions. Uniform selection is a sensitivity test. The reported ABC stays fixed.";
    currentFile=fileKey+"-"+period+"-contributions";
    currentSVG=exportFigure(d.full,currentTitle,$("app").querySelector(".mast p").textContent,$("note").textContent);
    $("img").src=imgURI(narrow.matches?d.small:d.full);
    $("img").alt=currentTitle+" · "+$("insight").textContent;
    let running=a;
    currentCSV=d.labels.map((factor,i)=>({stock,period,...(sole?{}:{method}),factor,change_t:d.values[i],from_t:a,to_t:b,
      cumulative_t:running+=d.values[i],model_from_t:x,model_to_t:y}));
    table(["Factor","Change (t)",sole?"ABC after step (t)":"Running total (t)"],
      currentCSV.map(r=>[r.factor,signed(r.change_t,2),n(r.cumulative_t,2)]));
  }
  function stockGroup(name){
    if(name==="Pacific cod" || (area==="goa" ? ["Pollock","Northern rockfish","Pacific ocean perch"].includes(name) : name==="EBS pollock")) return "Age-based factors";
    if(area==="bsai" && name==="Yellowfin sole") return "Model steps";
    return "Reported limits";
  }
  function openStock(){
    selection="age";
    panel="waterfall";
    breakdown=true;
    bio=stockGroup(stock)!=="Reported limits" && period!=="adjacent";
    view="species";
    if(isEbsPollock()){
      view="drivers";id=period==="feb"?"first":period;chart="waterfall";bio=false;
    }
    render();
  }
  function stockChoices() {
    const list = species[area];
    $("area").value = area;
    $("stock").replaceChildren();
    for(const label of ["Age-based factors","Model steps","Reported limits"]){
      const group=document.createElement("optgroup");
      group.label=label;
      for(const item of list.filter(x=>stockGroup(x.stock)===label)) group.append(new Option(item.stock,item.stock));
      if(group.children.length) $("stock").append(group);
    }
    $("stock").value = stock;
  }
  function speciesView() {
    const list = species[area];
    const item = list.find(x => x.stock === stock);
    stockChoices();
    const febAvailable=area==="goa" && isCod();
    const febOption=$("period").querySelector('[value="feb"]');
    if(febAvailable && !febOption) $("period").add(new Option("2027 ABC · Feb vs Nov 2026","feb"));
    if(!febAvailable) {
      febOption?.remove();
      if(period==="feb"){period="first";bio=false;}
    }
    $("period").value = period;
    $("app").querySelector(".eyebrow").textContent=febMode()?"GOA / February and November 2026":"Alaska groundfish / 2024 and 2026 assessments";
    if(febMode()){bio=true;return goaBreakdown();}
    const v = item.values, [i,j] = {first:[0,2],second:[1,3],adjacent:[1,2]}[period];
    const a=v[i], b=v[j], diff=b-a;
    const label = area.toUpperCase()+" · "+stock;
    $("app").querySelector(".mast h1").textContent = label+" · Reported ABC";
    $("app").querySelector(".eyebrow").textContent = "Alaska groundfish / 2024 & 2026 cycles";
    $("app").querySelector(".mast p").textContent = breakdown?"Separate the change in OFL from the change in the gap between OFL and ABC.":"Reported fishing-year limits across two assessment cycles.";
    const eligible = (isCod() || (area==="goa" && stock==="Pollock")) && period!=="adjacent";
    const extra=period==="adjacent"?null:area==="goa"?({"Pacific ocean perch":"pop","Northern rockfish":"nork"})[stock]:stock==="Yellowfin sole"?"yfs":null;
    const rock=area==="goa" && ["Northern rockfish","Pacific ocean perch","Dusky rockfish"].includes(stock);
    const rampStock=rock || (area==="bsai" && (isCod() || stock==="Greenland turbot")) || (area==="goa" && (isCod() || stock==="Pollock"));
    if(["seven","fixed"].includes(selection)){
      bio=false;
      if(rampStock) return rampComparePanel();
      selection="age";
    }
    if(["compare","timing"].includes(selection)){
      if(rampStock) return rockComparison();
      selection="age";
      bio=false;
    }
    if (!eligible && !extra) bio=false;
    if (bio && !extra) return goaBreakdown();
    $("numbers").innerHTML = `<div><span>2024 cycle · ${2025+i}</span><strong>${n(a,0)} <small>t</small></strong></div><span class="arrow">→</span>
      <div><span>Council · ${2025+j}</span><strong>${n(b,0)} <small>t</small></strong></div>
      <div class="net"><span>Net change</span><strong class="${tone(diff)}">${signed(diff,0)} <small>t</small> <em>${a?signed(100*diff/a)+"%":"—"}</em></strong></div>`;
    $("controls").innerHTML = "<h2>"+label+"</h2>";
    if(rampStock) $("controls").append(rampCompareButton());
    if(rock) $("controls").append(compareButton());
    if(extra){
      if(bio) return factorPanel(extra,a,b);
      if(extra==="nork") $("controls").append(experimentButton(),methodButton());
      const button=document.createElement("button");
      button.textContent=extra==="yfs"?"Model contributions":"Eight-factor sensitivity";
      button.onclick=()=>{bio=true;render();};
      $("controls").append(button);
    }
    if (eligible || (area==="bsai" && stock==="EBS pollock")) {
      const btn=document.createElement("button");
      btn.textContent=isCod()?"Eight-factor breakdown":"Seven-factor breakdown";
      btn.onclick=()=>{
        if (eligible) bio=true;
        else {view="drivers";id=period;chart="waterfall";}
        render();
      };
      $("controls").append(btn);
    }
    const toggle=document.createElement("button");
    toggle.id="abc-limit-toggle";
    toggle.textContent=breakdown?"Show yearly values":stock==="Greenland turbot"?"Maximum ABC and gap":"OFL and ABC gap";
    toggle.onclick=()=>{breakdown=!breakdown;render();};
    $("controls").append(toggle);
    $("units").textContent = "Reported ABC (metric tons)";
    $("legend").innerHTML = '<i class="old"></i>2024 cycle <i class="pos"></i>2026 Council';
    $("context").innerHTML = "<h3>What changed?</h3><p>The steps separate changes within each two-year forecast from the transition between cycles. They include the passage of time.</p><p>EBS and GOA pollock and Pacific cod have age-based projections for matched horizons. Select the breakdown for age profiles, input swaps and the Tier 3 ramp.</p>";
    const steps = v.slice(i+1,j+1).map((y,k)=>[2025+i+k,2026+i+k,y-v[i+k]]);
    $("insight").innerHTML = "<b>"+caseLabels[period]+" in two-year advice</b><br>"+steps.map(([from,to,d])=>from+" → "+to+" ("+(from===2026?"between cycles":"within cycle")+")  <b>"+signed(d,0)+" t</b>").join(" &nbsp; · &nbsp; ");
    $("note").textContent = "2025–26 specifications from the 2024 cycle · 2027–28 Council recommendations · Alaska-wide sablefish appears in both regions.";
    currentTitle = label+" · "+caseLabels[period]+" · "+signed(diff,0)+" t";
    currentSVG = exportFigure(item.plot,currentTitle,"Reported ABC (t) · Blue = 2024 cycle / Teal = 2026 Council","March 2025 specifications and December 2026 Council recommendations");
    $("img").src = imgURI(item.plot); $("img").alt = currentTitle;
    currentFile = "abc-"+area+"-"+stock.replace(/[^a-z0-9]+/gi,"-")+"-"+period;
    currentCSV = v.map((abc,k)=>({region:area.toUpperCase(),stock,cycle:k<2?2024:2026,year:2025+k,abc_t:abc,change_from_previous_t:k?abc-v[k-1]:"",selected_from:2025+i,selected_to:2025+j,net_t:diff}));
    if (breakdown) {
      if(stock==="Greenland turbot"){
        const d=turbot[period], [old,now]=d.rows;
        const maxChange=now.maximum_t-old.maximum_t, gapChange=old.gap_t-now.gap_t;
        $("app").querySelector(".mast h1").textContent="Greenland turbot · ABC change";
        $("app").querySelector(".mast p").textContent="BSAI · Model 16.4c vs 25.0 · "+caseLabels[period];
        $("units").textContent="Selected and maximum ABC (t)";
        $("legend").textContent="Gap = maximum ABC − selected ABC";
        $("context").innerHTML="<h3>What changed?</h3><p>Both cycles selected about 75% of maximum ABC. The waterfall adds back the earlier gap, changes the maximum, then subtracts the later gap.</p><h3>Verified ramp timing</h3><p>January spawning gives a 0 t timing effect in 2027 and 2028. The ramp still reduces F when spawning biomass falls below B40%.</p>";
        $("insight").textContent="Maximum ABC fell by "+n(-maxChange,0)+" t. The gap below maximum narrowed by "+n(gapChange,0)+" t, leaving a "+n(-diff,0)+" t decline in selected ABC.";
        $("note").textContent="Reported limits only. The 2024 Model 16.4c projection inputs are missing, so the eight biological contributions remain unresolved. F/F40% is calculated from mean SSB.";
        currentTitle="Greenland turbot · "+old.year+" to "+now.year+" ABC (t)";
        currentCSV=d.rows.map((r,k)=>({...r,maximum_change_t:k?maxChange:"",gap_effect_t:k?gapChange:"",abc_change_t:k?diff:""}));
        currentFile+="-maximum";
        currentSVG=exportFigure(d.full,currentTitle,$("legend").textContent,"BSAI · 2024 and 2026 assessment cycles");
        $("img").src=imgURI(narrow.matches?d.small:d.full);
        $("img").alt=currentTitle+". "+$("insight").textContent;
        table(["Year","SSB (t)","B40% (t)","F/F40%","Max ABC (t)","Gap (t)","ABC (t)"],d.rows.map(r=>[r.year,n(r.ssb_t,0),n(r.b40_t,0),n(r.ramp,3),n(r.maximum_t,0),n(r.gap_t,0),n(r.abc_t,0)]));
        return;
      }
      const ofl=item.ofl, gap=ofl.map((o,k)=>o-v[k]);
      const limit=ofl[j]-ofl[i], effect=gap[i]-gap[j];
      $("context").innerHTML="<h3>Reading the steps</h3><p>The gap is the overfishing limit (OFL) minus ABC. A wider gap lowers ABC at a given OFL. A narrower gap raises it.</p><p>For biological contributions, choose a stock under Age-based factors and compare first or second forecast years.</p>";
      $("legend").textContent="ABC change = OFL change − change in gap";
      $("insight").textContent="OFL change "+signed(limit,0)+" t   ·   Gap effect "+signed(effect,0)+" t   ·   ABC change "+signed(diff,0)+" t";
      currentFile+="-breakdown";
      currentSVG=exportFigure(item.bridges[period],currentTitle,"Metric tons · Gap effect = earlier gap minus later gap","March 2025 specifications and December 2026 Council recommendations");
      $("img").src=imgURI(item.bridges[period]);
      currentCSV=[i,j].map(k=>({region:area,stock,year:2025+k,ofl_t:ofl[k],gap_t:gap[k],abc_t:v[k],
        ofl_change_t:k===j?limit:"",gap_effect_t:k===j?effect:"",abc_change_t:k===j?diff:""}));
      table(["Year","OFL (t)","Gap (t)","ABC (t)"],currentCSV.map(r=>[r.year,n(r.ofl_t,0),n(r.gap_t,0),n(r.abc_t,0)]));
      return;
    }
    table(["Fishing year","Cycle","ABC (t)","Annual change (t)"],currentCSV.map(r=>[r.year,r.cycle,n(r.abc_t,0),r.year===2025?"—":signed(r.change_from_previous_t,0)]));
  }
  $("area").onchange = e => {area=e.target.value;stock=area==="goa"?"Pollock":"Pacific cod";if(period==="feb")period="first";openStock();};
  $("stock").onchange = e => {stock=e.target.value;if(period==="feb" && !isCod())period="first";openStock();};
  $("period").onchange = e => {period=e.target.value;if(period!=="adjacent" && stock==="Northern rockfish" && bio) render();else openStock();};

  function render() {
    $("evidence").hidden=!(view==="species" && area==="goa" && stock==="Northern rockfish");
    if (calendar() && chart === "time") chart = "waterfall";
    if(febMode()) bio=true;
    $("mix").querySelector("h2").textContent=febMode()?"Choose November inputs":"Choose the 2026 inputs";
    $("mix").querySelector('[data-mask="0"]').textContent=febMode()?"All Feb":"All 2024";
    $("mix").querySelector('[data-mask="127"],[data-mask="255"]').textContent=febMode()?"All Nov":"All 2026";
    $("mix").querySelector("p").textContent=febMode()?"Turn on a switch to replace February inputs with November values. The 2026 catch is identical in both assessments.":"Turn on an input to use its 2026 value. Each number on the right shows how much the current result would change if you flipped just that switch.";
    const eight=isGoa() && isCod();
    if(!eight) mask &= 127;
    $("mix").querySelector('[data-mask="127"],[data-mask="255"]').dataset.mask=eight?"255":"127";
    document.getElementById("download-grid").textContent="All "+(eight?256:128)+" runs ↓ CSV";
    const active = document.activeElement;
    const cross=view==="species" && ["seven","fixed","timing","compare"].includes(selection);
    $("filter").classList.toggle("cross-stock",cross);
    $("period").parentElement.hidden=cross || pollockViews.includes(view) || (view==="species" && selection==="ramp" && bio);
    $("views").querySelectorAll("button").forEach(b => {
      const tab=b.dataset.view;
      b.setAttribute("aria-pressed", tab === (cross && selection!=="compare"?"timing":view));
      b.hidden = pollockViews.includes(tab) ? !isEbsPollock() : tab==="timing" && !cross && !rampStocks[area].includes(stock);
    });
    $("goanav").hidden=true;
    $("filter").hidden = view === "stocks";
    $("filter").classList.toggle("with-years",pollockViews.includes(view));
    if (view !== "species") { stockChoices(); options(); metrics(); }
    $("mix").hidden = view !== "inputs"; $("chart").hidden = view === "inputs";
    if (view === "inputs") switches(); else figure();
    if (active?.dataset.choice) $("options").querySelector('[aria-pressed=true]').focus({preventScroll:true});
    if (active?.dataset.chart) $("controls").querySelector('[aria-pressed=true]').focus({preventScroll:true});
    if (active?.id === "abc-age") $("age").focus({preventScroll:true});
    const params = new URLSearchParams({view, case:id, chart, age, mask, region, area, stock, period, breakdown:Number(breakdown), bio:Number(bio),panel,measure,fit,base,metric,step,selection});
    try { history.replaceState(null, "", "#" + params); } catch { /* Some local viewers restrict file history. */ }
  }
  function save(text, name, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], {type}));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function csv(rows, file) {
    const quote = value => '"' + String(value ?? '').replaceAll('"','""') + '"';
    const header = Object.keys(rows[0]);
    save([header, ...rows.map(r => header.map(k => r[k]))].map(r => r.map(quote).join(",")).join("\r\n") + "\r\n",
         file + ".csv", "text/csv;charset=utf-8");
  }
  function choose(k) {
    if (view === "stocks") region = k;
    else {
      id = k;
      if(["first","second","adjacent"].includes(k)) period = k;
    }
    render();
  }
  $("views").addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    if(button.dataset.view==="timing"){
      view="species";bio=false;selection="seven";
      if(period==="feb") period="first";
    } else if(button.dataset.view==="species"){
      if(isEbsPollock()){selection="age";bio=false;view="species";}
      else return openStock();
    } else view=button.dataset.view;
    render();
  });
  $("options").addEventListener("click", e => {
    const button = e.target.closest("button");
    if (button) choose(button.dataset.choice);
  });
  $("small").onchange = e => choose(e.target.value);
  $("controls").onclick = e => { if (e.target.dataset.chart) { chart = e.target.dataset.chart; render(); } };
  $("controls").onchange = e => { if(e.target.id==="refit-choice") fit=e.target.value; else if(e.target.id==="goa-age") measure=e.target.value; else age = e.target.value; render(); };
  $("switches").onchange = e => { mask ^= (1 << +e.target.dataset.index); render(); };
  $("mix").onclick = e => { if (e.target.dataset.mask !== undefined) { mask = +e.target.dataset.mask; render(); } };
  $("svg").onclick = () => save(currentSVG, currentFile + ".svg", "image/svg+xml;charset=utf-8");
  $("csv").onclick = () => csv(currentCSV, currentFile);
  document.getElementById("download-grid").onclick = () => {
    if(isGoa()) return csv(gulfCase().runs.map(r=>({period,selected:r.mask===mask,...r,
      ...Object.fromEntries(gulfCase().labels.map((label,i)=>[label,febMode()?(bitOn(r.mask,i)?"Nov 2026":"Feb 2026"):(bitOn(r.mask,i)?2026:2024)]))})), gulfFile()+period+"-runs");
    const { grid, meta, effects } = cases[id];
    csv(grid.map(r => ({comparison:id, old_target_year:meta.old, new_target_year:meta.new, hypothetical_2024_extension:calendar(),
      mask:r.mask, selected:mask === r.mask,
      ...Object.fromEntries(effects.map((e,i) => [e.factor+"_vintage", bitOn(r.mask,i) ? 2026 : 2024])),
      maximum_ABC_kt:r.ABC, OFL_kt:r.OFL, female_SSB_kt:r.SSB, F40:r.F40, F_ABC:r.F_ABC,
      SSB_at_ABC_kt:r.SSB_ABC,B40_kt:r.B40,SSB_over_B40:r.ratio,F_over_F40:r.multiplier,catch_at_F40_kt:r.full,ramp_effect_kt:r.ramp,mean_recruitment_million:r.R,SPR0_kg:r.SPR0,age3plus_biomass_common_weights_kt:r.B3_population})), "ebs-pollock-" + id + "-combinations");
  };
  $("zoom").onclick = $("figure").onclick = () => {
    $("zoom-title").textContent = "Chart preview";
    $("large").alt = $("img").alt; $("large").src = imgURI(currentSVG); $("full").showModal();
  };
  $("methods").onclick = $("about").onclick = () => $("info").showModal();
  [$("info"), $("full")].forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));
  render();
  if(["GOA","BSAI"].includes(q.get("outputs"))) requestAnimationFrame(()=>openReplay(q.get("outputs"),q.get("filter")));
})();
