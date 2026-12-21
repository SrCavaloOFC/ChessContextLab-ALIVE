import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..');
const session=JSON.parse(await fs.readFile(path.join(root,'reports',process.env.CCL_NATIVE_UI_REPORT||'mind-native-ui-session.json'),'utf8'));
const downloads=path.join(process.env.USERPROFILE,'Downloads');
for(const [name,to] of [['ChessContextLab-ALIVE.webm','mind-studio-native.webm'],['mind-studio-export.json','mind-studio-native-export.json']]){
  const stem=path.parse(name),candidates=[];for(const file of await fs.readdir(downloads)){if(file===name||file.startsWith(stem.name+' (')&&file.endsWith(stem.ext)){const stat=await fs.stat(path.join(downloads,file));if(stat.mtimeMs>=Date.parse(session.timestamp))candidates.push({file,mtime:stat.mtimeMs});}}candidates.sort((a,b)=>b.mtime-a.mtime);assert.ok(candidates.length,'No download from the owned native test session: '+name);const source=path.join(downloads,candidates[0].file),stat=await fs.stat(source);
  assert.ok(stat.mtimeMs>=Date.parse(session.timestamp),'Download predates the owned test session');
  await fs.copyFile(source,path.join(root,'reports',to));
}
const report=JSON.parse(await fs.readFile(path.join(root,'reports/mind-studio-native-export.json'),'utf8'));
const bytes=await fs.readFile(path.join(root,'reports/mind-studio-native.webm'));
assert.equal(report.game,session.id);assert.equal(report.from,4);assert.equal(report.to,4);
assert.equal(report.bytes,bytes.length);assert.equal(bytes.toString('hex',0,4),'1a45dfa3');
assert.equal(report.microphoneUsed,false);assert.equal(report.systemAudioCaptured,false);assert.equal(report.systemVolumeChanged,false);
const state=await (await fetch('http://127.0.0.1:'+session.port+'/api/state?id='+session.id)).json();
assert.equal(state.history.length,4);assert.equal(report.timeline[0].fen,state.history[3].fen);
const browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try{
  const page=await browser.newPage();
  const decoded=await page.evaluate(async base64=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),context=new AudioContext();let audio;
    try{const pcm=await context.decodeAudioData(bytes.buffer.slice(0));let peak=0;for(const value of pcm.getChannelData(0))peak=Math.max(peak,Math.abs(value));audio={duration:pcm.duration,channels:pcm.numberOfChannels,sampleRate:pcm.sampleRate,peak};}finally{await context.close();}
    const url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'})),video=document.createElement('video');video.muted=true;
    try{await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(Error('Native exported video cannot be decoded'));video.src=url;});
      await new Promise(resolve=>{video.onseeked=resolve;video.currentTime=1;});const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext('2d').drawImage(video,0,0);
      return {audio,video:{width:video.videoWidth,height:video.videoHeight},frame:canvas.toDataURL('image/png')};
    }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
  },bytes.toString('base64'));
  assert.ok(decoded.audio.peak>.001);assert.ok(Math.abs(decoded.audio.duration-report.sourceAudioSeconds)<2);
  assert.equal(decoded.video.width,report.width);assert.equal(decoded.video.height,report.height);
  await fs.writeFile(path.join(root,'reports/mind-studio-native-frame.png'),Buffer.from(decoded.frame.split(',')[1],'base64'));
  const result={status:'passed',timestamp:new Date().toISOString(),version:session.version,rules:session.rules,nativeWebView2Tested:true,actualNativeDownload:true,independentDecoder:'Separate Chrome page; application CSP unchanged',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,report,decodedAudio:decoded.audio,decodedVideo:decoded.video,historyPreserved:true,physicalPlaybackAudited:false};
  await fs.writeFile(path.join(root,'reports',process.env.CCL_NATIVE_STUDIO_REPORT||'mind-studio-native-integration.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({status:result.status,bytes:result.bytes,decodedAudio:result.decodedAudio,decodedVideo:result.decodedVideo}));
}finally{await browser.close();}
