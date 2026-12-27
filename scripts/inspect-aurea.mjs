import fs from 'node:fs/promises';
import path from 'node:path';
import {flowHarness,root} from './flow-harness.mjs';
const h=await flowHarness('aurea-preview-'),errors=[],external=[];
try{
 const page=await h.page({setup:page=>{page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!/^http:\/\/127\.0\.0\.1:|^data:|^blob:/.test(r.url()))external.push(r.url());});}});
 await page.waitForFunction(()=>typeof Aurea!=='undefined'&&Aurea.metrics!==null);
 const folder=path.join(root,'reports/aurea-preview');await fs.mkdir(folder,{recursive:true});
 for(const [width,height]of [[2560,1440],[1366,768],[390,844]]){await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(folder,`home-${width}.png`),fullPage:true});console.log(JSON.stringify({width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),primaryNav:await page.locator('#rail nav>button').count()}));}
 console.log(JSON.stringify({errors,external,metrics:await page.evaluate(()=>({valid:Aurea.metrics.validAttempts,unique:Aurea.metrics.uniqueSolved,day:Aurea.metrics.todayDate})),broken:await page.evaluate(()=>[...document.images].filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.src))}));
}finally{await h.close();}
