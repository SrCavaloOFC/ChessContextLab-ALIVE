import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),manifest=JSON.parse(await fs.readFile(path.join(root,'data/mind-expression-assets.json'),'utf8'));
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
for(const item of manifest.assets){const bytes=await fs.readFile(path.join(root,item.file));assert.equal(digest(bytes),item.sha256);assert.equal(bytes.readUInt32BE(16)*3,bytes.readUInt32BE(20)*4);}
const original=spawnSync('git',['show','a97aa4d:src-alive/resources/static/mind-coaches-atlas.png'],{cwd:root,windowsHide:true,maxBuffer:10*1024*1024});assert.equal(original.status,0);assert.equal(digest(original.stdout),manifest.assets[0].sha256);
const profile=await testProfile(root,'mind-expression-test-');
const child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{windowsHide:true,env:{...process.env,CHESS_CONTEXT_PORT:'0'},stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));}),base='http://127.0.0.1:'+port;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});const page=await browser.newPage({viewport:{width:1600,height:1100}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:'))external.push(r.url());});
  await page.goto(base);await page.waitForFunction(()=>!!dash);await page.evaluate(()=>MindReview.trainers());await page.waitForSelector('#mindCreatorAdvanced',{state:'attached'});
  const inspected=await page.evaluate(async assets=>{
    const coaches=MindReview.state.catalogue.slice(0,12),host=document.createElement('section');host.id='mindExpressionAudit';host.className='mindCard';
    host.style.cssText='display:grid;grid-template-columns:100px repeat(12,80px);gap:3px;margin:20px 0';
    host.innerHTML='<style>#mindExpressionAudit .mindAtlas{width:80px;min-width:80px;height:80px;border-radius:10px}</style>';
    for(const asset of assets){const label=document.createElement('small');label.textContent=asset.state;host.append(label);for(const coach of coaches)host.insertAdjacentHTML('beforeend',MindReview.portrait(coach.id,asset.state));}
    document.querySelector('#portal').prepend(host);
    const images=await Promise.all(assets.map(asset=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve({state:asset.state,width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(Error(asset.state));img.src='/static/'+asset.file.split('/').at(-1);})));await document.fonts.ready;
    return {images,portraits:[...host.querySelectorAll('.mindAtlas')].map(e=>({state:e.dataset.expression,image:getComputedStyle(e).backgroundImage,position:getComputedStyle(e).backgroundPosition,label:e.getAttribute('aria-label')})),fallback:MindReview.portrait(coaches[0].id,'unknown-expression')};
  },manifest.assets);
  assert.equal(inspected.portraits.length,108);assert.ok(inspected.fallback.includes('data-expression="neutral"'));
  for(let row=0;row<9;row++)for(let col=0;col<12;col++){
    const p=inspected.portraits[row*12+col],state=manifest.assets[row].state;assert.equal(p.state,state);
    assert.ok(p.image.includes(state==='neutral'?'mind-coaches-atlas.png':'mind-coaches-'+state+'.png'));
    assert.ok(p.label.includes(' · '));
    assert.equal(p.position.split(',')[0],(col%4===0?'0%':col%4===3?'100%':col%4===1?'33.3333%':'66.6667%')+' '+Math.floor(col/4)*50+'%');
  }
  await page.locator('#mindExpressionAudit').screenshot({path:path.join(root,'reports/mind-expression-audit.png')});assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await fs.writeFile(path.join(root,'reports/mind-expressions.json'),JSON.stringify({status:'passed',states:9,portraits:108,originalPreserved:true,inspected,nativeWebView2Tested:false},null,2)+'\n');console.log('OK 108 retratos, nove estados, imagens locais, recortes alinhados e original preservado');
}finally{await browser?.close();child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},4000).unref();});}
