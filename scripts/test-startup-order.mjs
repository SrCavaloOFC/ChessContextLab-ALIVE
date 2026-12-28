import assert from 'node:assert/strict';
import {flowHarness,receipt} from './flow-harness.mjs';

const h=await flowHarness('startup-order-'),errors=[],checks=[];
try{
 const page=await h.page({setup:async page=>{
  page.on('pageerror',e=>errors.push(e.message));
  // Exercise the schedule where boot's API requests finish before the last
  // deferred UI module arrives. This used to leave the legacy dashboard open.
  await page.route('**/static/aurea.js',async route=>{
   await new Promise(resolve=>setTimeout(resolve,1000));
   await route.continue();
  });
 }});
 for(const theme of ['classic','pure','contrast','aurea']){
  await h.api('prefs',{aureaTheme:theme});
  await page.reload();
  await page.waitForFunction(theme=>document.readyState==='complete'&&
   Aurea.metrics&&document.querySelector('#aureaHome')&&
   document.body.dataset.aurea===theme,theme);
  assert.equal(await page.locator('#aureaDaily .miniBoard5>i').count(),64);
  checks.push(`Delayed deferred module reload preserves ${theme} and loads AUREA metrics`);
  console.log('OK',checks.at(-1));
 }
 assert.deepEqual(errors,[]);
 await receipt('startup-order.json',{status:'passed',checks,uiErrors:errors});
}finally{await h.close();}
