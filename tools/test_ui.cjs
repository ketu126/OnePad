const path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const server=require("../driver/onepad.cjs");
(async()=>{
 await new Promise((ok,err)=>server.once("error",err).listen(3228,"127.0.0.1",ok));
 const browser=await chromium.launch({channel:"msedge",headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  page.on("pageerror",e=>console.error(e.message));
  await page.goto("http://127.0.0.1:3228/");
  await page.locator('#primary button').nth(9).click();
  await page.locator('#tlImage option').nth(3).waitFor({state:'attached'});
  assert.equal(await page.locator('#tlImage option').count(),4);
  await page.selectOption('#tlImage','PadRight');
  assert(await page.locator('#tlWrite').isEnabled());
  const hash4=await page.locator('#tlDigest').innerText();
  await page.selectOption('#tlRate','2');
  assert.notEqual(await page.locator('#tlDigest').innerText(),hash4);
  await page.selectOption('#tlRate','4');
  assert.equal(await page.locator('#tlDigest').innerText(),hash4);
  if(process.env.OP_SCREENSHOT)await page.screenshot({path:process.env.OP_SCREENSHOT});
  const guide=await browser.newPage({viewport:{width:1170,height:1050}});
  await guide.goto('http://127.0.0.1:3228/wiring.html');
  for(const [i,role] of ['PadLeft','PadRight','PadUSB'].entries()){
    await guide.locator('nav button').nth(i).click();
    assert.equal(await guide.locator('tbody tr').count(),i===2?7:29);
    assert.equal(await guide.locator('.used').count(),i===2?4:26);
    assert.equal(await guide.locator('#file').innerText(),role+'.bin');
    if(process.env.OP_DOCS)await guide.pdf({path:path.resolve(__dirname,'../hardware/'+role+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
    if(!i&&process.env.OP_SCREENSHOT)await guide.screenshot({path:path.join(path.dirname(process.env.OP_SCREENSHOT),'wiring.png')});
  }
  await guide.setViewportSize({width:390,height:840});
  assert(await guide.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await guide.close();
  console.log("PASS 3 wiring schedules, 29/29/7 signals, mobile width");
  await page.reload();
  await page.addScriptTag({path:path.resolve(__dirname,'../tests/check.js')});
  await page.locator('body').filter({hasText:/PASS_ONEPAD|FAIL_ONEPAD/}).waitFor({timeout:55000});
  const status=(await page.locator("body").innerText()).trim();
  assert.equal(status,"PASS_ONEPAD");
  console.log("PASS_ONEPAD - Edge, 12 tabs, mock WebHID, mappings, save and readback, BDT list");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());

