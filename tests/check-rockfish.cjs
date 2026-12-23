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
   await p.goto(url+"#view=species&area=goa&stock=Pacific+ocean+perch&period=first&selection=compare");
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
    await p.selectOption("#abc-stock",stock);
    await p.locator("#abc-controls button").first().click();
    await p.getByText("Compare three rockfish",{exact:true}).click();
    assert.equal(await p.locator("#abc-values tbody tr").count(),6);
   }
   assert.deepEqual(errors,[]);
   console.log(width,"passed");
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
