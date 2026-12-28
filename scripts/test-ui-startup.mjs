import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),measurements=[];
const browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
let child,trace=[],network=[];
try{
  for(let cold=0;cold<3;cold++){
    const profile=await testProfile(root,'ui-startup-test-');trace=[];
    child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{windowsHide:true,env:{...process.env,CHESS_CONTEXT_PORT:'0',CCL_HTTP_TRACE:'1'},stdio:['pipe','pipe','pipe']});
    child.stderr.on('data',data=>trace.push(data.toString()));
    const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Test backend exited '+code)));});
    const base='http://127.0.0.1:'+port;
    for(let index=0;index<10;index++){
      const context=await browser.newContext({viewport:{width:1366,height:768}});network=[];
      const page=await context.newPage(),cdp=await context.newCDPSession(page);
      await cdp.send('Network.enable');
      for(const event of ['requestWillBeSent','responseReceived','dataReceived','loadingFinished','loadingFailed'])cdp.on('Network.'+event,data=>network.push({event,...data}));
      const started=performance.now();
      await page.goto(base,{waitUntil:'load',timeout:15000});
      await page.waitForFunction(()=>!!dash&&typeof MindCurriculum!=='undefined');
      const resources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/static/')).map(r=>({path:new URL(r.name).pathname,duration:r.duration,bytes:r.decodedBodySize})));
      assert.ok(resources.every(r=>r.bytes>0));
      const measurement={cold,index,ms:Math.round(performance.now()-started),staticResources:resources.length,slowest:resources.sort((a,b)=>b.duration-a.duration)[0]};measurements.push(measurement);
      console.log('OK startup',cold,index,measurement.ms+'ms');await context.close();
    }
    const old=child;child=null;old.stdin.end('quit\n');await new Promise(resolve=>old.once('exit',resolve));
  }
  await fs.writeFile(path.join(root,'reports/ui-startup.json'),JSON.stringify({status:'passed',nativeWebView2Tested:false,measurements},null,2)+'\n');
}catch(error){
  await fs.writeFile(path.join(root,'reports/ui-startup-failure.json'),JSON.stringify({error:error.message,measurements,trace,network},null,2)+'\n');throw error;
}finally{await browser.close();if(child){const old=child;old.stdin.end('quit\n');await new Promise(resolve=>{old.once('exit',resolve);setTimeout(()=>{old.kill();resolve();},4000).unref();});}}
