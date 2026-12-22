const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const url=process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href;
  for(const width of [1280,390]) for(const period of ["first","second"]){
   const p=await browser.newPage({viewport:{width,height:900}});
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   await p.goto(url+"#view=species&area=goa&stock=Northern+rockfish&period="+period+"&bio=1&selection=experiments");
   await p.locator("#abc-img").evaluate(i=>i.decode());
   assert.deepEqual(errors,[]);
   assert.equal(await p.locator("#abc-values tbody tr").count(),3);
   for(const id of ["csv","svg"]){
    const [d]=await Promise.all([p.waitForEvent("download"),p.click("#abc-"+id)]);
    const body=fs.readFileSync(await d.path(),"utf8");
    if(id==="csv"){
     assert.equal(body.trim().split("\n").length,4);
     for(const v of (period==="first"?["4229.16","3120.89","4765.97"]:["4100.33","3086.49","4713.43"])) assert.ok(body.includes(v));
    }else assert.match(body,/<svg/);
   }
   await p.getByText("Historical inputs",{exact:true}).click();
   assert.equal(await p.locator("#abc-hrows tr").count(),5);
   await p.selectOption("#abc-hf","BSAI");
   assert.equal(await p.locator("#abc-hrows tr").count(),12);
   await p.selectOption("#abc-hf","");
   assert.equal(await p.locator("#abc-hrows polyline").count(),50);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const [historyCSV]=await Promise.all([p.waitForEvent("download"),p.click("#abc-hcsv")]);
   assert.equal(fs.readFileSync(await historyCSV.path(),"utf8").trim().split("\n").length,32);
   await p.click("#abc-controls button:last-child");
   await p.getByText("Compare 3 selectivity experiments",{exact:true}).click();
   assert.ok(p.url().includes("selection=experiments"));
   assert.deepEqual(errors,[]);
   console.log(width,period,"passed");
   await p.close();
  }
 }finally{await browser.close();}
})();
