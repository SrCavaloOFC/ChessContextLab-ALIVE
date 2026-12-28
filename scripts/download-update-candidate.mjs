import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gh,repository} from './update-release-lib.mjs';
const[version,channel,directory]=process.argv.slice(2);assert.match(version||'',/^\d+\.\d+\.\d+$/);assert.ok(['official','testing'].includes(channel));assert.ok(directory&&path.isAbsolute(directory));
await fs.mkdir(directory,{recursive:false});const tag=`ccl-v${version}-${channel}`;
gh(['release','download',tag,'--repo',repository,'--dir',directory,...[`ChessContextLab-${version}-${channel}-setup.exe`,`ChessContextLab-${version}-${channel}-setup.exe.sig`,'latest.json','PUBLIC-QUALIFICATION.json','release-evidence.zip'].flatMap(name=>['--pattern',name])]);
const command=String.raw`Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[System.IO.Compression.ZipFile]::OpenRead((Join-Path $env:CCL_CANDIDATE 'release-evidence.zip'))
try { foreach($entry in $zip.Entries){
    if(!$entry.Name){continue}
    if($entry.FullName.Replace('\','/') -cnotmatch '^(build\.json|qualification\.json|qualification-reports/[a-z0-9-]+\.json)$'){throw 'Unexpected release evidence entry'}
} } finally { $zip.Dispose() }
[System.IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $env:CCL_CANDIDATE 'release-evidence.zip'),$env:CCL_CANDIDATE)`;
const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{env:{...process.env,CCL_CANDIDATE:directory},windowsHide:true,encoding:'utf8'});assert.equal(result.status,0,'Candidate evidence could not be safely extracted');
console.log('Candidate downloaded; signatures and source will be checked before publication.');
