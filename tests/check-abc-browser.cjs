// Optional end-to-end tests. Run from the project root with Playwright installed.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {pathToFileURL} = require("node:url");
const html = process.argv[2] || "doc/_site/abc-decomposition.html";
const snap = process.env.ABC_PREVIEW_DIR;
const expected = {first:"−520.2", second:"−67.9", adjacent:"−139.3", y2027:"+95.8", y2028:"+233.2"};
const reported = {bsai1:"−666,847", bsai2:"−210,549", goa1:"−22,949", goa2:"−30,285"};
const ageTypes = ["abc","age_delta","N","sel","fish","spawn"];

async function check() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const p = await browser.newPage({offline:true, viewport:{width:1280,height:940}});
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    await p.goto(pathToFileURL(html).href);
    const shot = async name => { if (snap) await p.screenshot({path:snap+"/abc-"+name+".png", fullPage:true}); };
    const download = async id => {
      await p.waitForTimeout(250); // Space repeated downloads for Chromium.
      const [item] = await Promise.all([p.waitForEvent("download"), p.click("#"+id)]);
      assert.equal(await item.failure(), null);
      return readFileSync(await item.path(),"utf8").trim();
    };
    const view = v => p.click(`[data-view="${v}"]`);
    const choice = async id => {
      if (await p.isVisible("#abc-small")) await p.selectOption("#abc-small",id);
      else await p.click(`[data-choice="${id}"]`);
      assert((await p.innerText(".net strong")).includes(expected[id] || reported[id]), id);
    };
    const picture = async (rows, text) => {
      await p.locator("#abc-img").evaluate(async img => { await img.decode(); if (img.naturalWidth < 200) throw Error("Empty chart"); });
      assert.equal(await p.locator("#abc-values tbody tr").count(),rows);
      assert((await p.getAttribute("#abc-img","alt")).includes(text));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), text+" overflow");
    };
    await shot("start");
    // The page opens on the GOA pollock factor breakdown.
    await picture(12,"W/C/WYK");
    await p.click("#goa-back");
    assert((await p.innerText(".net strong")).includes("−29,520"));
    await p.click('#abc-controls button:text-is("Seven-factor breakdown")');
    await picture(12,"W/C/WYK");
    assert((await p.innerText("#abc-insight")).includes("−29.520"));
    await p.selectOption("#abc-period","second");
    await picture(12,"W/C/WYK");
    assert((await p.innerText("#abc-insight")).includes("−30.903"));
    assert.equal((await download("abc-csv")).split("\n").length,8);
    for (const width of [390,1280]) {
      await p.setViewportSize({width,height:900});
      for (const h of ["first","second"]) {
        await p.selectOption("#abc-period",h);
        for (const key of ["waterfall","impact","ramp","ages"]) {
          await p.click('[data-panel="'+key+'"]');
          await picture(key==="ages"?10:key==="ramp"?11:12,"W/C/WYK");
          if(key==="ramp") {
            assert((await p.innerText("#abc-insight")).includes("238.2"));
            await shot("ramp"+width);
          }
          if(key==="ages") for(const type of [...ageTypes,"maturity"]) {
            await p.selectOption("#goa-age",type);
            await picture(10,"W/C/WYK");
          }
        }
        await p.click('[data-panel="swap"]');
        await p.click('[data-mask="127"]');
        assert((await p.innerText("#abc-other")).includes("238.2"));
        assert.equal((await download("download-grid")).split("\n").length,129);
        await p.click('[data-mask="0"]');
        await p.evaluate(h=>{
          const grid=JSON.parse(document.getElementById("abc-bundle").textContent).goa[h].runs;
          let prev=0;
          for(let i=1;i<128;i++){
            const m=i^(i>>1);
            document.querySelectorAll("#abc-switches input")[Math.log2(m^prev)].click();
            const value=parseFloat(document.querySelector("#abc-numbers").children[2].querySelector("strong").textContent);
            if(Math.abs(value-grid[m].ABC)>.0051) throw Error("GOA swap mismatch");
            prev=m;
          }
        },h);
        await p.click('[data-mask="0"]');
        await p.click('[data-panel="waterfall"]');
      }
    }
    await p.click('[data-panel="waterfall"]');
    await p.click("#goa-back");
    await p.selectOption("#abc-period","first");
    for(const east of [false,true]){
      await p.selectOption("#abc-area",east?"bsai":"goa");
      // Choosing a stock opens its factor breakdown. Check the round trip through reported totals.
      await p.selectOption("#abc-stock","Pacific cod");
      await p.click("#goa-back");
      await p.click('#abc-controls button:text-is("Eight-factor breakdown")');
      for (const h of ["first","second"]) {
        await p.selectOption("#abc-period",h);
        for(const key of ["waterfall","impact","ramp","ages"]) {
          await p.click('[data-panel="'+key+'"]');
          await picture(key==="ages"?(east?15:11):key==="ramp"?14:east?13:11,"Pacific cod");
          if(key==="ages") for(const type of [...ageTypes,"M"]) {
            await p.selectOption("#goa-age",type);
            await picture(east?15:11,"Pacific cod");
          }
        }
        await p.click('[data-panel="swap"]');
        if(!east){
          await p.click('[data-panel="refit"]');
          for(const fit of ["base","both"]){
            await p.selectOption("#refit-choice",fit);
            await picture(26,"GOA Pacific cod");
            const expected=h==="first"?(fit==="base"?"9,560":"10,081"):(fit==="base"?"5,156":"5,517");
            assert((await p.innerText("#abc-insight")).includes(expected));
            const rows=await download("abc-csv");
            assert(rows.includes("Projection only") && !rows.includes("undefined"));
            assert((await download("abc-svg")).includes("Full reduction"));
          }
          await p.click('[data-panel="swap"]');
        } else assert(!(await p.isVisible('[data-panel="refit"]')));
        assert.equal(await p.locator("#abc-switches input").count(),8);
        await p.locator("#abc-switches input").nth(7).evaluate(el=>el.click());
        assert((await p.url()).includes("mask=128"));
        await p.click('[data-mask="255"]');
        assert((await p.innerText("#abc-other")).includes(east?"218.6":"64.3"));
        assert.equal((await download("download-grid")).split("\n").length,257);
        await p.click('[data-mask="0"]');
      }
      if(!east){
        await p.selectOption("#abc-period","feb");
        for(const width of [390,1280]){
          await p.setViewportSize({width,height:930});
          for(const key of ["waterfall","impact","ramp","ages","refit"]){
            await p.click('[data-panel="'+key+'"]');
            await picture(key==="refit"?26:key==="ramp"?14:11,"GOA Pacific cod");
            if(key==="refit"){
              for(const fit of ["base","both"]){
                await p.selectOption("#refit-choice",fit);
                assert((await p.innerText("#abc-insight")).includes(fit==="base"?"9,190":"8,728"));
                assert((await download("abc-csv")).includes("February 2026"));
              }
            } else assert((await download("abc-csv")).includes("Feb 2026"));
          }
          await p.click('[data-panel="swap"]');
          await p.click('[data-mask="255"]');
          assert((await p.innerText("#abc-switches")).includes("Nov"));
          assert((await download("download-grid")).includes("Feb 2026"));
          await p.click('[data-mask="0"]');
        }
      }
      await p.click('[data-panel="waterfall"]');
      await p.click("#goa-back");
      await p.selectOption("#abc-period","first");
    }
    for (const area of ["goa","bsai"]) {
      await p.selectOption("#abc-area",area);
      const stocks = await p.locator("#abc-stock option").allTextContents();
      assert.equal(stocks.length,22);
      for (const stock of stocks) {
        for (const period of ["first","second","adjacent"]) {
          // Stocks with a breakdown open on it. Reported totals are one click back.
          const reportedTotals = async () => {
            const back = p.locator('#abc-controls button:text-is("← Reported totals")');
            if (stock==="EBS pollock") await view("species");
            else if (await back.count()) await back.click();
          };
          await p.selectOption("#abc-stock",stock);
          await reportedTotals();
          await p.selectOption("#abc-period",period);
          await reportedTotals();
          await picture(2,stock);
          const turbot = area==="bsai" && stock==="Greenland turbot";
          assert((await p.innerText("#abc-insight")).includes(turbot ? "Maximum ABC fell" : "Gap effect"));
        }
      }
    }
    await p.click("#abc-limit-toggle");
    await picture(4,"");
    await p.selectOption("#abc-stock","EBS pollock");
    await view("drivers");
    await p.click("#abc-methods");
    assert.equal(await p.locator("#abcsummary tbody tr").count(), 5);
    await p.keyboard.press("Escape");
    for (const width of [1280,390]) {
      await p.setViewportSize({width,height:850});
      await view("drivers");
      for (const id of Object.keys(expected)) {
        await choice(id);
        await p.click('[data-chart="ramp"]');
        const both = ["first","second"].includes(id);
        await picture(both ? 22 : 11, both ? "EBS and GOA" : "EBS pollock");
        assert((await p.innerText("#abc-insight")).includes("2,463.28"));
        if (both) {
          assert((await p.innerText("#abc-insight")).includes(id==="first" ? "−6.54" : "−14.54"));
          assert.equal((await download("abc-csv")).split("\n").length,23);
          await shot("comparison-"+id+width);
        }
        for (const mode of (id.startsWith("y") ? ["waterfall","impact"] : ["waterfall","impact","time"])) {
          await p.click(`[data-chart="${mode}"]`);
          await picture(mode==="time"?2:8, expected[id]);
          if (id === "first") await shot(mode+width);
        }
      }
      await view("age");
      for (const id of Object.keys(expected)) {
        await choice(id);
        for (const type of ageTypes) {
          await p.selectOption("#abc-age",type);
          await picture(15,"EBS pollock");
        }
      }
      await view("stocks");
      for (const id of Object.keys(reported)) {
        await choice(id);
        await picture(22,reported[id]);
      }
      await shot("goa"+width);
    }
    console.log("PASS | 47 desktop and 47 phone charts with corresponding data and endpoint labels");
    await p.setViewportSize({width:1280,height:900});
    assert.equal((await download("abc-csv")).split("\n").length,23);
    await view("age");
    assert.equal((await download("abc-csv")).split("\n").length,16);
    await view("drivers"); await choice("adjacent");
    await p.click('[data-chart="waterfall"]');
    const csv = await download("abc-csv");
    assert.equal(csv.split("\n").length,8);
    assert(csv.includes("Age composition"));
    const svg = await download("abc-svg");
    assert(svg.includes("−139.3") && svg.includes("svglite"));
    assert(await p.evaluate(xml => !new DOMParser().parseFromString(xml,"image/svg+xml").querySelector("parsererror"),svg));
    await p.click("#abc-zoom");
    await p.locator("#abc-large").evaluate(img => img.decode());
    await shot("zoom");
    await p.keyboard.press("Escape");
    await p.click('[data-chart="time"]');
    assert.equal((await download("abc-csv")).split("\n").length,3);
    await view("inputs");
    assert.equal((await download("download-grid")).split("\n").length,129);
    for (const id of Object.keys(expected)) {
      await p.click('[data-mask="127"]');
      await choice(id);
      // Gray code visits each mask exactly once by flipping one checkbox at a time.
      await p.evaluate(id => {
        const runs = JSON.parse(document.getElementById("abc-bundle").textContent).cases[id].grid;
        const toggles = [...document.querySelectorAll("#abc-switches input")];
        document.querySelector('[data-mask="0"]').click();
        let previous = 0;
        for (let i=0; i<128; i++) {
          const mask = i ^ (i>>1);
          if (i) toggles[Math.log2(previous ^ mask)].click();
          const label = document.querySelector("#abc-numbers div:nth-child(3) strong").innerText;
          if (Math.abs(+label.replaceAll(",","").split(" ")[0] - runs[mask].ABC) > .050001)
            throw Error("Incorrect switch result for " + id + " " + mask);
          previous = mask;
        }
      },id);
    }
    await p.click('[data-mask="3"]');
    await p.reload();
    assert.equal(await p.locator("#abc-switches input:checked").count(), 2);
    for (const width of [320,375,680,710,941,1024,1440]) {
      await p.setViewportSize({width,height:840});
      for (const mode of ["inputs","age","drivers","stocks"]) {
        await view(mode);
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),mode+" at "+width);
      }
    }
    assert.deepEqual(errors,[]);
    console.log("PASS | all 640 input selections, saved view, zoom, four CSV formats plus time breakdown, SVG, 7 additional widths, no browser errors");
  } finally { await browser.close(); }
}
check().catch(e => { console.error(e); process.exitCode = 1; });
