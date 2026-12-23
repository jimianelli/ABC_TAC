const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const url=process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href;
  for(const width of [1280,390]){
   const p=await browser.newPage({viewport:{width,height:900}});
   p.setDefaultTimeout(8000);
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.goto(url);
   assert.ok((await p.locator(".mast h1").textContent()).includes("GOA pollock"));
   assert.ok(await p.locator("#abc-stock").isVisible());
   await p.selectOption("#abc-area","bsai");
   assert.ok((await p.locator(".mast h1").textContent()).includes("EBS Pacific cod"));
   await p.selectOption("#abc-stock","Greenland turbot");
   assert.ok((await p.locator("#abc-context").textContent()).includes("Verified ramp timing"));
   for(const [period,maxChange,gap,net] of [["first",-1071,268,-803],["second",-819,205,-614],["adjacent",-605,152,-453]]){
    await p.selectOption("#abc-period",period);
    await p.locator("#abc-img").evaluate(i=>i.decode());
    assert.equal(await p.locator("#abc-values tbody tr").count(),2);
    const [file]=await Promise.all([p.waitForEvent("download"),p.click("#abc-csv")]);
    const last=fs.readFileSync(await file.path(),"utf8").trim().split("\n").pop();
    assert.ok(last.endsWith([maxChange,gap,net].map(x=>'"'+x+'"').join(",")),last);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await p.click('[data-view="timing"]');
   assert.ok(await p.locator("#abc-filter").isHidden());
   assert.ok((await p.locator("#abc-context").textContent()).includes("950.20"));
   await p.goto(url+"#view=species&area=goa&stock=Pacific+ocean+perch&period=first&selection=compare");
   await p.reload();
   for(const [mode,count,expected] of [["compare",6,"36298.18"],["timing",28,"0.091004"]]){
    if(mode==="timing") await p.getByText("Tier 3 ramp",{exact:true}).click();
    await p.locator("#abc-img").evaluate(i=>i.decode());
    assert.deepEqual(errors,[]);
    assert.ok(p.url().includes("selection="+mode));
    assert.equal(await p.locator("#abc-values tbody tr").count(),count);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const [d]=await Promise.all([p.waitForEvent("download"),p.click("#abc-csv")]);
    assert.ok(fs.readFileSync(await d.path(),"utf8").includes(expected));
   }
   await p.reload();
   assert.equal(await p.locator("#abc-values tbody tr").count(),28);
   for(const stock of ["Pacific ocean perch","Dusky rockfish","Northern rockfish"]){
    await p.locator("#abc-controls button").first().click();
    await p.selectOption("#abc-stock",stock);
    await p.getByText("Compare three rockfish",{exact:true}).click();
    assert.equal(await p.locator("#abc-values tbody tr").count(),6);
   }
   assert.deepEqual(errors,[]);
   await p.goto(url+"#view=species&area=goa&stock=Pollock&period=first&selection=five");
   await p.reload();
   for(const stock of ["Pollock","Pacific cod","Northern rockfish","Dusky rockfish","Pacific ocean perch"]){
    assert.equal(await p.locator("#abc-values tbody tr").count(),14);
    await p.locator("#abc-controls button").first().click();
    await p.selectOption("#abc-stock",stock);
    await p.click('[data-view="timing"]');
   }
   for(const stock of ["Pacific+cod","Greenland+turbot"]){
    await p.goto(url+"#view=species&area=bsai&stock="+stock+"&period=first&selection=seven");
    await p.reload();
    assert.equal(await p.locator("#abc-values tbody tr").count(),14);
    await p.locator("#abc-controls button").first().click();
    await p.getByText("Compare seven stocks",{exact:true}).click();
    assert.ok((await p.locator("#abc-context").textContent()).includes("875 and 714"));
   }
   for(const [mode,value] of [["seven","108,150"],["fixed","109,860"]]){
    if(mode==="fixed") await p.getByText("Hold 2027 pollock catch fixed",{exact:true}).click();
    await p.reload();
    await p.locator("#abc-img").evaluate(i=>i.decode());
    assert.ok(p.url().includes("selection="+mode));
    const table=await p.locator("#abc-values").textContent();
    for(const v of [value,"161,560","41,937","35,866","4,716","123,787","118,299","1,166","952"]) assert.ok(table.includes(v),v);
    assert.ok(!table.includes("—"));
    assert.ok((await p.locator("#abc-context").textContent()).includes("+91 t"));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const type of ["csv","svg"]){
     const [dl]=await Promise.all([p.waitForEvent("download"),p.click("#abc-"+type)]);
     const data=fs.readFileSync(await dl.path(),"utf8");
     assert.ok(data.includes(type==="csv"?"natural_only_abc_t":"<svg"));
     assert.ok(!data.includes("undefined"));
    }
   }
   await p.getByText("Long-term rockfish ramp",{exact:true}).click();
   assert.equal(await p.locator("#abc-values tbody tr").count(),28);
   assert.deepEqual(errors,[]);
   console.log(width,"passed");
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
