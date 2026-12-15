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
const shipped=process.argv.includes('--shipped');
const layout=instrumenter.lastFileCoverage();
function combine(raw){
  if(shipped)return;
  assert.deepEqual(Object.keys(raw),['game.ts']);
  for(const key of ['statementMap','branchMap','fnMap'])assert.deepEqual(raw['game.ts'][key],layout[key]);
  map.merge(raw);
}
const assets = {
  '/': ['text/html', fs.readFileSync('index.html')],
  '/game.js': ['text/javascript',shipped?fs.readFileSync('game.js'):bundle],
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
  async function scenario(test,{saved, blocked, random=0, manualTime, noAudio, markup, errorsExpected=[]}={}){
    const page=await browser.newPage();
    try{
      page.setDefaultTimeout(5000);await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
      const errors=[]; page.on('pageerror',error=>errors.push(error.message));
      await page.clock.install({time});
      await page.addInitScript(({saved,blocked,manualTime,noAudio})=>{
        let seed=0;Math.random=()=>((++seed*0.23456789)%1);
        if(blocked){window.webkitAudioContext=window.AudioContext;Object.defineProperty(window,'AudioContext',{value:undefined});}
        if(noAudio){
          Object.defineProperty(window,'AudioContext',{value:undefined});
          Object.defineProperty(window,'webkitAudioContext',{value:undefined});
        }
        if(manualTime){
          let time=0,id=0;
          const frames=new Map();
          Object.defineProperty(performance,'now',{value:()=>time});
          window.requestAnimationFrame=callback=>{frames.set(++id,callback);return id;};
          window.cancelAnimationFrame=key=>frames.delete(key);
          window.fixtureFrame=next=>{
            if(next<time)throw Error('Fixture frames must advance');
            time=next;
            const frame=[...frames.values()];frames.clear();
            for(const callback of frame)callback(time);
          };
          // Silence this batch: the original two cases still exercise real Web Audio.
          class SilentAudio {
            currentTime=0;
            destination={};
            createGain(){ return {gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}},connect(){}}; }
            createOscillator(){ return {type:'sine',frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){return this;},start(){},stop(){}}; }
            resume(){} suspend(){} close(){}
          }
          Object.defineProperty(window,'AudioContext',{value:SilentAudio});
        }
        if(saved!==undefined) localStorage.setItem('neon-step-district-best-result',saved);
      },{saved,blocked,manualTime,noAudio});
      if(markup){
        const html=assets['/'][1].toString().replace(...markup);
        await page.route(url,route=>route.fulfill({contentType:'text/html',body:html}));
      }
      await page.goto(url+(random===1?'?autoplay=1':''));await page.clock.pauseAt(+time+1000);
      await test(page);
      assert.deepEqual(errors,errorsExpected);
      combine(await page.evaluate(()=>globalThis.__coverage__));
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
    const keys=['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
    const early=[0,1,2,3,1,0,3,2], later=[0,2,1,3,0,1,3,2,2,1,3,0];
    const notes=[];
    for(let t=4000,i=0;t<34000;t+=740,i++)notes.push([t,early[i%8]]);
    for(let t=34000,i=0;t<58000;t+=560,i++){
      const lane=later[i%12];
      notes.push([t,lane]);
      if(i%8===5)notes.push([t+280,(lane+2)%4]);
    }
    for(let t=58000,i=0;t<72000;t+=460,i++){
      notes.push([t,later[(3*i)%12]]);
      if(i%6===2)notes.push([t+230,(i+1)%4]);
    }
    for(const [grade,offset] of [
      ['A',i=>i%3===0?104:0],['B',i=>i%4===0?0:104],
      ['C',i=>i%4===0?165:104],['D',()=>165],['Failed C',()=>0],
    ]){
      await scenario(async page=>{
        const frame=time=>page.evaluate(t=>window.fixtureFrame(t),time);
        const hit=key=>page.keyboard.press(key);
        assert.equal(await page.locator('#bestValue').textContent(),'None');
        await page.evaluate(()=>dispatchEvent(new Event('blur')));
        await hit('Space');
        assert.match(await page.locator('#overlayTitle').textContent(),/Ready for the first stage/);
        await page.locator('#startButton').dispatchEvent('click');
        await frame(3760);
        const inputs=notes.map(([time,lane],i,all)=>{
          const delay=offset(i);
          const closeNext=all.slice(i+1,i+3).some(([next,nextLane])=>nextLane===lane && next-time<2*delay);
          return [time+(closeNext?-delay:delay),lane];
        }).sort(([a],[b])=>a-b);
        for(const [i,[time,lane]] of inputs.entries()){
          if(grade==='Failed C' && i===20){
            for(let n=0;n<13;n++)await hit(keys[notes[i-1][1]]);
            await frame(3760+time);
            break;
          }
          await frame(3760+time);
          await hit(keys[lane]);
        }
        if(grade==='Failed C'){
          assert.equal(await page.locator('#overlayTitle').textContent(),'Stage Failed: C');
          assert.equal(await page.locator('#perfectCount').textContent(),'20');
        } else {
          await frame(78900);
          assert.equal(await page.locator('#overlayTitle').textContent(),'Stage Clear: '+grade);
          assert.equal(await page.locator('#missCount').textContent(),'0');
        }
      },{manualTime:true});
    }
    await scenario(async page=>{
      await page.locator('#startButton').dispatchEvent('click');
      await page.evaluate(()=>{
        window.fixtureFrame(3760);
        window.fixtureFrame(79000);
      });
      assert.equal(await page.locator('#overlayTitle').textContent(),'Stage Failed: D',
        'when both end conditions happen in one frame, failure cannot become a clear');
    },{manualTime:true});
    await scenario(async page=>{await page.locator('#startButton').dispatchEvent('click');},
      {noAudio:true,errorsExpected:['Web Audio is unavailable']});
    await scenario(async page=>{assert.equal(await page.locator('#startButton').count(),0);},
      {markup:['id="startButton"','id="missing-startButton"'],errorsExpected:['Unexpected element #startButton']});
    if(shipped)console.log('Shipped loopback browser scenarios passed.');
    else console.log(JSON.stringify(map.getCoverageSummary().toJSON(),null,2));
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
