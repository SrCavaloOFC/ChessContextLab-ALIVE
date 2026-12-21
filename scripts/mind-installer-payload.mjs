import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
// Tauri temporarily marks the NSIS payload NSS, then restores the compiler
// output to UNK. Ship the actual installed binary in the portable archive too.
export async function installerExecutable(root,installer,destination){
 const compiler=await fs.readFile(path.join(root,'target/release/chess-context-lab-alive.exe'));
 const sevenZip=process.env.CCL_7ZIP||path.join(process.env.ProgramFiles||'C:/Program Files','7-Zip/7z.exe');
 const result=spawnSync(sevenZip,['e',installer,'chess-context-lab-alive.exe','-so','-bd','-bb0'],{windowsHide:true,maxBuffer:64*1024*1024});
 assert.equal(result.status,0,result.stderr?.toString()||String(result.error));
 const binary=result.stdout,prefix='__TAURI_BUNDLE_TYPE_VAR_',marker=compiler.indexOf(prefix);
 assert.ok(marker>=0,'Tauri bundle marker missing');
 assert.equal(compiler.indexOf(prefix,marker+1),-1,'Ambiguous bundle marker');
 const oldType=compiler.toString('ascii',marker+prefix.length,marker+prefix.length+3);
 assert.ok(['UNK','NSS'].includes(oldType),'Unexpected compiler bundle type');
 const expected=Buffer.from(compiler);expected.write('NSS',marker+prefix.length,'ascii');
 assert.ok(binary.equals(expected),'Installer differs from compiler output beyond the documented Tauri bundle marker');
 assert.equal(binary.toString('ascii',0,2),'MZ');
 await fs.writeFile(destination,binary);
 return {status:'passed',method:'Read-only NSIS extraction through 7-Zip; exact byte comparison allowing only Tauri bundle metadata',bytes:binary.length,compilerExecutableSha256:hash(compiler),embeddedExecutableSha256:hash(binary),compilerBundleType:oldType,installedBundleType:'NSS',bundleMarkerOffset:marker};
}
