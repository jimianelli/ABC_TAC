const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const p=await browser.newPage();
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(30000);
  const url=process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href;
  async function load(area,stock,period,extra=""){
    await p.goto(url+"#view=species&area="+area+"&stock="+encodeURIComponent(stock)+"&period="+period+"&bio=1"+extra);
    await p.reload();
    await p.locator("#abc-img").evaluate(i=>i.decode());
    assert.deepEqual(errors,[]);
  }
  async function download(id,count){
    const [d]=await Promise.all([p.waitForEvent("download"),p.click(id)]);
    assert.equal(fs.readFileSync(await d.path(),"utf8").trim().split("\n").length,count+1);
  }
  for(const [stock,area] of [["Pacific ocean perch","goa"],["Northern rockfish","goa"],["Yellowfin sole","bsai"]]){
   const sole=area==="bsai";
   for(const period of ["first","second"]){
    const width=period==="first"?1280:390;
    await p.setViewportSize({width,height:920});
    await load(area,stock,period);
    console.log(stock,period,await p.innerText("#abc-insight"));
    assert.equal(await p.locator("#abc-values tbody tr").count(),sole?4:9);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await download("#abc-csv",sole?4:9);
    if(!sole) await download("#abc-controls > button:last-child",256);
    if(stock==="Northern rockfish"){
      const choices=p.locator(".rock-choice button");
      const before=await p.locator("#abc-img").getAttribute("src");
      assert((await choices.first().innerText()).includes(period==="first"?"4,235":"4,106"));
      assert((await choices.last().innerText()).includes(period==="first"?"4,773":"4,720"));
      await choices.last().click();
      assert(p.url().includes("selection=uniform"));
      assert.notEqual(before,await p.locator("#abc-img").getAttribute("src"));
      await p.reload();
      await p.locator("#abc-img").evaluate(i=>i.decode());
      await p.evaluate(()=>document.fonts.ready.then(()=>true));
      await p.waitForTimeout(600); // Allow mobile scroll restoration after reload.
      assert.equal(await choices.last().getAttribute("aria-pressed"),"true");
      await download("#abc-controls > button:last-child",256);
      await download("#abc-csv",9);
      await choices.first().click();
      assert.equal(before,await p.locator("#abc-img").getAttribute("src"));
    }
    if(stock==="Pacific ocean perch"){
      assert((await p.locator("#abc-context").textContent()).includes(period==="first"?"36,298":"34,672"));
    }
    await p.click("#abc-controls > button:first-child");
    await p.getByText(sole?"Model contributions":"Eight-factor sensitivity",{exact:true}).click();
   }
  }
  await load("goa","Pacific cod","feb","&panel=bins&step=shift&metric=ssb");
  for(const [base,rows] of [["November",50],["February",49]]){
    await p.getByLabel("Assessment data",{exact:true}).selectOption(base);
    for(const step of ["shift","width","both"]){
      await p.getByLabel("Correction",{exact:true}).selectOption(step);
      await p.locator("#abc-img").evaluate(i=>i.decode());
      assert.equal(await p.locator("#abc-values tbody tr").count(),rows);
      if(base==="November"&&step==="shift")assert((await p.innerText("#abc-context")).includes("0.46%"));
      await download("#abc-csv",rows);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
  }
  assert.deepEqual(errors,[]);
  console.log("PASS · stock comparisons and SSB downloads");
 }finally{await browser.close();}
})();
