import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {hash,read,root} from './update-release-lib.mjs';
const directory=path.resolve(process.argv[2]);assert.ok(process.argv[2]);await fs.mkdir(directory,{recursive:false});
const {version}=await read(path.join(root,'src-alive/tauri.conf.json')),installer='ci-setup.exe',source=path.join(root,'target/release/bundle/nsis','Chess Context Lab ALIVE_'+version+'_x64-setup.exe');
await fs.copyFile(source,path.join(directory,installer));await fs.mkdir(path.join(directory,'payload'));await fs.copyFile(path.join(root,'target/release/chess-context-lab-alive.exe'),path.join(directory,'payload/chess-context-lab-alive.exe'));
await fs.writeFile(path.join(directory,'build.json'),JSON.stringify({kind:'ci-unsigned-not-publishable',channel:'official',version,installer,installerSha256:await hash(path.join(directory,installer))},null,2)+'\n');
