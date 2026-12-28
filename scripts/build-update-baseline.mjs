import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {buildEnv} from './local-env.mjs';
import {root,read,hash} from './update-release-lib.mjs';
const [channel,directory]=process.argv.slice(2);assert.ok(['testing','official'].includes(channel)&&path.isAbsolute(directory));await fs.mkdir(directory,{recursive:false});
const flavor=channel==='testing'?await read(path.join(root,'src-alive/tauri.testing.conf.json')):{},config={...flavor,version:'0.0.0',bundle:{createUpdaterArtifacts:false,windows:{webviewInstallMode:{type:'downloadBootstrapper',silent:true},nsis:{displayLanguageSelector:false}}}};
const env=buildEnv(root);delete env.TAURI_SIGNING_PRIVATE_KEY;delete env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD;
async function run(file,args,cwd=root){await new Promise((resolve,reject)=>{const c=spawn(file,args,{cwd,env,windowsHide:true,stdio:'inherit'});c.once('error',reject);c.once('exit',code=>code===0?resolve():reject(Error('Baseline build failed '+code)));});}
await run(process.execPath,[path.join(root,'scripts/prepare-mind-resources.mjs')]);
await run('cargo',['build','--release','--locked','-p','ccl-alive','--bin','ccl-alive-tools']);
await fs.mkdir(path.join(root,'src-alive/resources/tools'),{recursive:true});await fs.copyFile(path.join(root,'target/release/ccl-alive-tools.exe'),path.join(root,'src-alive/resources/tools/ccl-alive-tools.exe'));
await run(process.execPath,[path.join(root,'node_modules/@tauri-apps/cli/tauri.js'),'build','--bundles','nsis','--config',JSON.stringify(config)],path.join(root,'src-alive'));
const product=channel==='testing'?'Chess Context Lab TESTES':'Chess Context Lab ALIVE',installer=path.join(directory,'baseline-setup.exe');await fs.copyFile(path.join(root,'target/release/bundle/nsis',product+'_0.0.0_x64-setup.exe'),installer);
await fs.writeFile(path.join(directory,'baseline.json'),JSON.stringify({fixture:true,channel,version:'0.0.0',installerSha256:await hash(installer),neverPublish:true},null,2)+'\n');
console.log('Local updater baseline prepared; it must never be published.');
