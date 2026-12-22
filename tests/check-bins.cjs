const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto((process.argv[2]||pathToFileURL("doc/_site/abc-decomposition.html").href)+
      "#view=species&area=goa&stock=Pacific+cod&period=feb&bio=1&panel=bins");
    for(const [base,abc,width] of [["November","41,937",1280],["February","33,626",390]]){
      await page.setViewportSize({width,height:900});
      await page.locator('#abc-controls select').first().selectOption(base,{timeout:4000});
      assert((await page.innerText("#abc-numbers")).includes(abc));
      for(const key of ["weight_kg","length_cm","N_million","change"]){
        await page.locator("#abc-controls select").last().selectOption(key);
        await page.locator("#abc-img").evaluate(img=>img.decode());
        assert.equal(await page.locator("#abc-values tbody tr").count(),11);
        assert(page.url().includes("metric="+key));
      }
      console.log(base,await page.innerText("#abc-numbers"),await page.evaluate(()=>document.documentElement.scrollWidth));
    }
    await page.reload();
    assert((await page.innerText("#abc-numbers")).includes("33,626"));
    await page.click('[data-panel="refit"]');
    assert(await page.isVisible("#refit-choice"));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})();
