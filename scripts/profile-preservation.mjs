import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const hash=b=>createHash('sha256').update(b).digest('hex'),quote=s=>'"'+s.replaceAll('"','""')+'"';
async function games(root){
  const found={};async function walk(rel=''){
    for(const e of await fs.readdir(path.join(root,'games',rel),{withFileTypes:true})){
      const name=path.join(rel,e.name);assert.ok(!e.isSymbolicLink(),'Test profiles must not contain links');
      if(e.isDirectory())await walk(name);else found[name.replaceAll('\\','/')]=hash(await fs.readFile(path.join(root,'games',name)));
    }
  }await walk();return found;
}
export async function profileSnapshot(root,previous){
  const databases={};
  for(const name of ['training.sqlite3','library.sqlite3','tactics.sqlite3']){
    const db=new DatabaseSync(path.join(root,'data',name),{readOnly:true});
    try{
      assert.deepEqual(db.prepare('PRAGMA integrity_check').all().map(r=>Object.values(r)[0]),['ok'],name+' integrity');
      const tables={};
      const names=previous?Object.keys(previous.databases[name]):db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r=>r.name);
      for(const table of names){
        const columns=previous?previous.databases[name][table].columns:db.prepare('PRAGMA table_info('+quote(table)+')').all().map(c=>c.name).filter(c=>!(name==='library.sqlite3'&&table==='files'&&c==='stamp'));
        const query=db.prepare('SELECT '+columns.map(quote).join(',')+' FROM '+quote(table));query.setReadBigInts(true);
        const rows=[];for(const row of query.iterate())rows.push(hash(JSON.stringify(row,(_k,v)=>typeof v==='bigint'?{integer:v.toString()}:v)));
        tables[table]={columns,rows:rows.sort()};
      }
      databases[name]=tables;
    }finally{db.close();}
  }
  return {schemaVersion:1,databases,games:await games(root)};
}
export function assertPreserved(before,after){
  let tables=0,rows=0;
  for(const [name,items]of Object.entries(before.databases))for(const [table,old]of Object.entries(items)){
    const current=after.databases[name][table];assert.deepEqual(current.columns,old.columns);
    const available=new Map();for(const row of current.rows)available.set(row,(available.get(row)||0)+1);
    for(const row of old.rows){assert.ok((available.get(row)||0)>0,'Existing data changed: '+name+'/'+table);available.set(row,available.get(row)-1);rows++;}tables++;
  }
  for(const [file,digest]of Object.entries(before.games))assert.equal(after.games[file],digest,'Saved PGN changed: '+file);
  return {status:'passed',databases:3,tables,existingRowsPreserved:rows,savedGamesPreserved:Object.keys(before.games).length,integrity:'ok',derivedLibraryFileTimestampsIgnored:true};
}
export async function verifyInstalledExecutable(expected,installed){
  const source=await fs.readFile(expected),actual=await fs.readFile(installed),marker=Buffer.from('__TAURI_BUNDLE_TYPE_VAR_UNK'),offset=source.indexOf(marker);
  if(offset>=0){assert.equal(source.indexOf(marker,offset+1),-1);source.write('NSS',offset+marker.length-3,'ascii');}
  assert.ok(source.equals(actual),'Installed executable differs from qualified payload');return hash(actual);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [mode,input,profile,output]=process.argv.slice(2);let result;
  if(mode==='snapshot')result=await profileSnapshot(input);
  else if(mode==='compare'){const before=JSON.parse((await fs.readFile(input,'utf8')).replace(/^\ufeff/,''));result=assertPreserved(before,await profileSnapshot(profile,before));}
  else if(mode==='executable')result={status:'passed',sha256:await verifyInstalledExecutable(input,profile)};
  else throw Error('Use snapshot, compare or executable');
  const destination=mode==='snapshot'?profile:output;await fs.writeFile(destination,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(mode==='snapshot'?{status:'passed',databases:3}:result));
}
