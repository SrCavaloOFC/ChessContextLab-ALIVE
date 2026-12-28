import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {buildEnv} from './local-env.mjs';

const root=path.resolve(import.meta.dirname,'..');
const env=buildEnv(root);
env.CCL_TEST_ENGINE=path.join(root,'src-alive/resources/engine/stockfish/stockfish-windows-x86-64.exe');
function run(file,args,cwd=root){const result=spawnSync(file,args,{cwd,env,windowsHide:true,stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status||1);}
run(process.execPath,[path.join(root,'scripts/prepare-mind-resources.mjs')]);
run('cargo',['test','-p','ccl-core','-p','ccl-alive','-p','chess-context-lab-alive','--locked']);
run('cargo',['build','--release','-p','ccl-alive','--bin','ccl-alive-tools','--locked']);
const tools=path.join(root,'src-alive/resources/tools');fs.mkdirSync(tools,{recursive:true});fs.copyFileSync(path.join(root,'target/release/ccl-alive-tools.exe'),path.join(tools,'ccl-alive-tools.exe'));
run(process.execPath,[path.join(root,'node_modules/@tauri-apps/cli/tauri.js'),'build','--bundles','nsis'],path.join(root,'src-alive'));
