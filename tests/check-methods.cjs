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
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(url+"#view=species&area=goa&stock=Northern+rockfish&period=first&bio=1&selection=inferred");
    for(const [mode,count,expected] of [["inferred",4,"4770.885"],["common",4,"4726.864"],["ramp",13,"0.061667"]]){
      if(mode!=="inferred") await p.getByText(mode==="common"?"Common F40%":"Tier 3 ramp",{exact:true}).click();
      await p.locator("#abc-img").evaluate(i=>i.decode());
      assert.deepEqual(errors,[]);
      assert.ok(p.url().includes("selection="+mode));
      assert.equal(await p.locator("#abc-values tbody tr").count(),count);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const [d]=await Promise.all([p.waitForEvent("download"),p.click("#abc-csv")]);
      const data=fs.readFileSync(await d.path(),"utf8");
      assert.ok(data.includes(expected));
      assert.equal(data.trim().split("\n").length,count+1);
      if(mode==="ramp"){
        const [s]=await Promise.all([p.waitForEvent("download"),p.click("#abc-svg")]);
        assert.match(fs.readFileSync(await s.path(),"utf8"),/projak timing/);
      }
    }
    await p.click("#abc-evidence summary");
    assert.match(await p.innerText("#abc-rates"),/0.0621718/);
    assert.ok(await p.locator("#abc-period").isHidden());
    await p.getByText("Inferred F40%",{exact:true}).click();
    await p.selectOption("#abc-period","second");
    assert.match(await p.innerText("#abc-numbers"),/4,718.3/);
    await p.getByText("Compare 3 selectivity experiments",{exact:true}).click();
    await p.getByText("ADMB vs projak",{exact:true}).click();
    assert.deepEqual(errors,[]);
    console.log(width,"passed");
    await p.close();
  }
 }finally{await browser.close();}
})();
