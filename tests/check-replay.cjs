const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const url=process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href;
  for(const width of [1280,390]){
   const p=await browser.newPage({viewport:{width,height:920}});
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.goto(url+"#view=species&area=goa&stock=Northern+rockfish&period=first&bio=1&selection=experiments");
   await p.getByText("Historical outputs",{exact:true}).click();
   const count=async expected=>assert.equal(await p.locator("#abc-rrows tr").count(),expected);
   await count(84);
   assert.match(await p.innerText("#abc-rcount"),/Age-specific 24 .*No joint match 60/);
   await p.selectOption("#abc-ry","2024");
   await count(6);
   await p.selectOption("#abc-rm","F40");
   assert.equal(await p.locator("#abc-rrows .pass").count(),12);
   await p.selectOption("#abc-rm","ABC");
   assert.match(await p.innerText("#abc-rrows"),/4.7418/);
   await p.selectOption("#abc-rf","BSAI");
   await count(115);
   assert.match(await p.innerText("#abc-rcount"),/Age-specific 115/);
   await p.selectOption("#abc-rf","");
   await count(343);
   await p.selectOption("#abc-rt","0.01");
   assert.match(await p.innerText("#abc-rcount"),/Age-specific 343 .*Uniform 0 .*Mixed 0/);
   const [d]=await Promise.all([p.waitForEvent("download"),p.click("#abc-rcsv")]);
   assert.equal(fs.readFileSync(await d.path(),"utf8").trim().split("\n").length,344);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   await p.goto(url+"#view=species&area=bsai&stock=Yellowfin+sole&outputs=BSAI");
   await p.reload();
   await p.waitForSelector("#abc-rrows tr");
   await count(115);
   assert.equal(await p.locator("#abc-replay").evaluate(d=>d.open),true);
   assert.deepEqual(errors,[]);
   console.log(width,"passed");
   await p.close();
  }
 }finally{await browser.close();}
})();
