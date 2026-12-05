const assert = require('node:assert/strict');
const fs = require('node:fs');
process.chdir(require("node:path").resolve(__dirname,"../../.."));

const {createServer} = require('node:http');
const {chromium} = require('playwright');
const {createInstrumenter} = require('istanbul-lib-instrument');
const {createCoverageMap} = require('istanbul-lib-coverage');
const ts = require('typescript');

const instrumenter = createInstrumenter({parserPlugins:['typescript'], compact:false});
const original = fs.readFileSync('game.ts','utf8');
const bundle = ts.transpileModule(instrumenter.instrumentSync(original,'game.ts'), {
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}
}).outputText;
const map = createCoverageMap({'game.ts':instrumenter.lastFileCoverage()});
const assets = {
  '/': ['text/html', fs.readFileSync('index.html')],
  '/game.js': ['text/javascript',bundle],
  '/styles.css': ['text/css',fs.readFileSync('styles.css')],
};
const server = createServer((req,res)=>{
  const asset = assets[req.url.split('?')[0]];
  if (!asset){ res.writeHead(404).end(); return; }
  res.writeHead(200,{'content-type':asset[0]}).end(asset[1]);
});
const time = new Date('2026-01-01T12:00:00Z');
async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:'+server.address().port+'/';
  const browser = await chromium.launch();
  async function scenario(test,{saved, blocked, random=0}={}){
    const page=await browser.newPage();
    try{
      page.setDefaultTimeout(5000);await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
      const errors=[]; page.on('pageerror',error=>errors.push(error.message));
      await page.clock.install({time});
      await page.addInitScript(({saved,blocked,random})=>{
        let seed=0;Math.random=()=>((++seed*0.23456789)%1);
        if(blocked){window.webkitAudioContext=window.AudioContext;Object.defineProperty(window,'AudioContext',{value:undefined});}
        if(saved!==undefined) localStorage.setItem('neon-step-district-best-result',saved);
      },{saved,blocked,random});
      await page.goto(url+(random===1?'?autoplay=1':''));await page.clock.pauseAt(+time+1000);
      await test(page);
      assert.deepEqual(errors,[]);
      map.merge(await page.evaluate(()=>globalThis.__coverage__));
    }finally{await page.close();}
  }
  try{
    await scenario(async page=>{
      await page.locator('#startButton').dispatchEvent('click');
      assert.equal(await page.locator('#startButton').isDisabled(),true);
      await page.clock.runFor(3780);
      await page.clock.runFor(4000);
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.locator('#perfectCount').textContent(),'1');
      await page.clock.runFor(820);
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.locator('#greatCount').textContent(),'1');
      await page.clock.runFor(810);
      await page.keyboard.press('ArrowUp');
      assert.equal(await page.locator('#goodCount').textContent(),'1');
      await page.clock.runFor(775);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#missCount').textContent(),'1');
      await page.keyboard.press('Space');
      assert.equal(await page.locator('#overlayTitle').textContent(),'Paused');
      const before=await page.locator('#timeValue').textContent();
      await page.clock.runFor(2500);
      assert.equal(await page.locator('#timeValue').textContent(),before);
      await page.locator('#startButton').dispatchEvent('click');
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      assert.equal(await page.locator('#overlayTitle').textContent(),'Paused');
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.locator('#missCount').textContent(),'2');
      await page.clock.fastForward(20000);
      assert.match(await page.locator('#overlayTitle').textContent(),/Stage Failed/);
      assert.match(await page.locator('#overlayBody').textContent(),/New best/);
      await page.locator('#startButton').dispatchEvent('click');
      assert.equal(await page.locator('#scoreValue').textContent(),'0');
    },{saved:'{broken',blocked:true});
    await scenario(async page=>{
      assert.match(await page.locator('#overlayBody').textContent(),/Autoplay/);
      await page.locator('#startButton').dispatchEvent('click');
      await page.clock.runFor(3800);await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#missCount').textContent(),'0');await page.clock.runFor(76200);
      assert.equal(await page.locator('#overlayTitle').textContent(),'Stage Clear: S');
      assert.match(await page.locator('#overlayBody').textContent(),/unbeaten/);
      assert.match(await page.locator('#bestValue').textContent(),/9999999/);
    },{random:1,saved:JSON.stringify({score:9999999,grade:'S',maxCombo:200})});
    console.log(JSON.stringify(map.getCoverageSummary().toJSON(),null,2));
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
