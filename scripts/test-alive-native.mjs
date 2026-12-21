import {spawn} from 'node:child_process';
import {testProfile} from './test-profile.mjs';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

const root=path.resolve(import.meta.dirname,'..');
const profile=await testProfile(root,'alive-native-');
const app=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe');
const resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
const executableSha256=createHash('sha256').update(await fs.readFile(app)).digest('hex');
const child=spawn(app,['--desktop-test','--data-dir',profile,'--resources',resources],{windowsHide:true,stdio:['ignore','pipe','pipe']});
child.stderr.on('data',b=>process.stderr.write(b));
let status=null;
let exited=false;
child.on('exit',()=>exited=true);
try {
    const deadline=Date.now()+90000;
    while(Date.now()<deadline&&!exited){
        try {
            const db=new DatabaseSync(path.join(profile,'data/training.sqlite3'),{readOnly:true});
            try {
                const raw=db.prepare("SELECT payload FROM kv WHERE key='prefs'").get();
                status=JSON.parse(raw?.payload||'{}').__native_test;
                if(status) break;
            } finally {db.close();}
        } catch {}
        await new Promise(resolve=>setTimeout(resolve,300));
    }
    if(!status||status.status!=='passed') throw Error(JSON.stringify(status)||'WebView2 sem retorno');
    console.log(status);
    const report=process.env.CCL_NATIVE_REPORT||'alive-native.json';
    if(!/^[a-z0-9-]+\.json$/.test(report))throw Error('Invalid native report filename');
    if(createHash('sha256').update(await fs.readFile(app)).digest('hex')!==executableSha256)throw Error('Native executable changed during qualification');
    await fs.writeFile(path.join(root,'reports',report),JSON.stringify({profile,app,executableSha256,...status},null,2));
} finally {if(!exited)child.kill();}
