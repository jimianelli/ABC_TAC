// The tabs must fit the selected stock, and links saved with any view must still open.
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright");
(async()=>{
 const url=process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 const pollock=["species","drivers","age","inputs","stocks"], ramp=["species","stocks","timing"], other=["species","stocks"];
 const rampStocks={goa:["Pollock","Pacific cod","Dusky rockfish","Pacific ocean perch","Northern rockfish"],bsai:["Greenland turbot","Pacific cod"]};
 try{
  for(const width of [320,390,820,1280]){
   const p=await browser.newPage({viewport:{width,height:900}});
   const errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   const tabs=()=>p.locator("#abc-views button:visible").evaluateAll(b=>b.map(x=>x.dataset.view));
   const pressed=()=>p.locator('#abc-views button[aria-pressed="true"]:visible').evaluateAll(b=>b.map(x=>x.dataset.view));
   const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"overflow at "+width);
   const open=async hash=>{await p.goto("about:blank");await p.goto(url+hash);};
   await open("");
   for(const area of ["bsai","goa"]){
    await p.selectOption("#abc-area",area);
    for(const stock of await p.locator("#abc-stock option").allTextContents()){
     await p.selectOption("#abc-stock",stock);
     const ebs=area==="bsai" && stock==="EBS pollock";
     assert.deepEqual(await tabs(),ebs?pollock:rampStocks[area].includes(stock)?ramp:other,area+" "+stock);
     assert.deepEqual(await pressed(),[ebs?"drivers":"species"],area+" "+stock);
     await fits();
    }
   }
   // Another stock can be chosen directly from each EBS pollock tab.
   for(const view of ["drivers","age","inputs"]){
    // Links saved before the tabs followed the stock name whichever stock was last open.
    for(const saved of ["","&area=goa&stock=Pollock","&area=bsai&stock=Yellowfin+sole"]){
     await open("#view="+view+"&case=y2027"+saved);
     assert.deepEqual(await pressed(),[view]);
     assert.deepEqual(await tabs(),pollock);
     assert.equal(await p.inputValue("#abc-area"),"bsai");
     assert.equal(await p.inputValue("#abc-stock"),"EBS pollock");
     assert.ok(p.url().includes("case=y2027"));
     assert.ok(await p.locator("#abc-period").isHidden());
     assert.ok(await p.locator(width>940?"#abc-options":"#abc-small").isVisible());
     await fits();
    }
    await p.selectOption("#abc-stock","Yellowfin sole");
    assert.deepEqual(await tabs(),other);
    assert.deepEqual(await pressed(),["species"]);
    assert.ok(await p.locator("#abc-period").isVisible());
    assert.ok((await p.locator(".mast h1").textContent()).includes("Yellowfin sole"));
   }
   // Fishing years carry over between EBS pollock and the next stock.
   await open("#view=drivers&case=first");
   if(width>940) await p.click('[data-choice="second"]'); else await p.selectOption("#abc-small","second");
   await p.selectOption("#abc-stock","Yellowfin sole");
   assert.equal(await p.inputValue("#abc-period"),"second");
   // Regional totals keeps the selected stock.
   await p.click('[data-view="stocks"]');
   assert.deepEqual(await pressed(),["stocks"]);
   assert.ok(await p.locator("#abc-filter").isHidden());
   await p.click('[data-view="species"]');
   assert.equal(await p.inputValue("#abc-stock"),"Yellowfin sole");
   // A saved timing link opens whichever stock it names.
   await open("#view=species&area=bsai&stock=Yellowfin+sole&selection=seven");
   assert.deepEqual(await pressed(),["timing"]);
   await open("#view=species&area=goa&stock=Unknown&bio=0");
   assert.equal(await p.inputValue("#abc-stock"),"Pollock");
   assert.deepEqual(await tabs(),ramp);
   assert.deepEqual(errors,[]);
   console.log(width,"passed");
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
