import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {read,root,requireCI,readFeed} from './update-release-lib.mjs';
const operation=process.env.CCL_UPDATE_OPERATION;
assert.ok(['testing','prepare-official','promote-official'].includes(operation));
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();assert.match(commit,/^[a-f0-9]{40}$/);
if(process.env.CCL_UPDATE_SOURCE)assert.equal(commit,process.env.CCL_UPDATE_SOURCE);
const version=(await read(root+'/src-alive/tauri.conf.json')).version;assert.match(version,/^\d+\.\d+\.\d+$/);requireCI(commit);
if(operation!=='testing'){const tested=readFeed('testing');assert.equal(tested?.version,version);assert.equal(tested?.source_commit,commit);}
const result={operation,channel:operation==='testing'?'testing':'official',version,commit};
if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,Object.entries(result).map(([k,v])=>`${k}=${v}`).join('\n')+'\n');
console.log(JSON.stringify(result));
