import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const signingRoot=path.join(process.env.LOCALAPPDATA||'', 'ChessContextLab','UpdateSigning');
const root=path.resolve(import.meta.dirname,'..');
function powershell(code,{input,env={}}={}){
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',code],{input,encoding:'utf8',windowsHide:true,env:{...process.env,...env}});
  if(result.status!==0)throw Error('Não foi possível acessar o cofre de assinatura do usuário Windows.');
  return result.stdout.trim();
}
export function signingKey(channel){
  if(!['official','testing'].includes(channel))throw Error('Canal inválido');
  if(process.env.TAURI_SIGNING_PRIVATE_KEY)return process.env.TAURI_SIGNING_PRIVATE_KEY;
  return powershell("Add-Type -AssemblyName System.Security; $raw=[System.IO.File]::ReadAllBytes($env:CCL_KEY_FILE); $plain=[System.Security.Cryptography.ProtectedData]::Unprotect($raw,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([System.Text.Encoding]::UTF8.GetString($plain))",{env:{CCL_KEY_FILE:path.join(signingRoot,channel+'.key.dpapi')}});
}
export async function initializeSigning(){
  if(process.platform!=='win32'||!process.env.LOCALAPPDATA)throw Error('A inicialização do cofre exige Windows.');
  const publicFile=path.join(root,'src-alive/update-keys.json');
  try{const keys=JSON.parse(await fs.readFile(publicFile,'utf8'));for(const channel of ['official','testing']){await fs.access(path.join(signingRoot,channel+'.key.dpapi'));if(!keys[channel])throw Error('Chave pública ausente');}return keys;}catch(error){if(error.code!=='ENOENT')throw error;}
  await fs.mkdir(signingRoot,{recursive:true});
  powershell("$sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value; & icacls.exe $env:CCL_KEY_DIR /inheritance:r /grant:r ('*'+$sid+':(OI)(CI)F') | Out-Null; if($LASTEXITCODE -ne 0){exit 1}",{env:{CCL_KEY_DIR:signingRoot}});
  const keys={};
  for(const channel of ['official','testing']){
    const secret=path.join(signingRoot,channel+'.key'),protectedFile=secret+'.dpapi';
    try{await fs.access(protectedFile);throw Error('O cofre já contém uma chave. Restaure o arquivo público correspondente antes de continuar.');}catch(error){if(error.code!=='ENOENT')throw error;}
    const generated=spawnSync(process.execPath,[path.join(root,'node_modules/@tauri-apps/cli/tauri.js'),'signer','generate','--ci','-w',secret],{windowsHide:true,encoding:'utf8',env:{...process.env,CI:'true',TAURI_SIGNING_PRIVATE_KEY_PASSWORD:''}});
    if(generated.status!==0)throw Error('Não foi possível gerar a chave de atualização.');
    try{
      keys[channel]=(await fs.readFile(secret+'.pub','utf8')).trim();
      const privateKey=await fs.readFile(secret,'utf8');
      powershell("Add-Type -AssemblyName System.Security; $raw=[System.Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd()); $sealed=[System.Security.Cryptography.ProtectedData]::Protect($raw,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [System.IO.File]::WriteAllBytes($env:CCL_KEY_FILE,$sealed)",{input:privateKey,env:{CCL_KEY_FILE:protectedFile}});
    }finally{await fs.unlink(secret).catch(()=>{});}
  }
  await fs.writeFile(publicFile,JSON.stringify(keys,null,2)+'\n');return keys;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  await initializeSigning();console.log('Chaves públicas preparadas; chaves privadas protegidas pelo Windows, fora do repositório.');
}
