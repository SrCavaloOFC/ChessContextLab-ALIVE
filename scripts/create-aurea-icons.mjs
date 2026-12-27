import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..');
const knight=await fs.readFile(path.join(root,'src-alive/resources/static/aurea-knight.svg'),'utf8');
const svg=knight.replace('<path fill=', '<rect width="48" height="48" rx="10" fill="#080c10"/><path fill=');
const browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try {
 const page=await browser.newPage();const sizes=[16,24,32,48,64,128,256],images=[];
 for(const size of sizes){const png=await page.evaluate(async({svg,size})=>{const img=new Image();img.src='data:image/svg+xml;base64,'+btoa(svg);await img.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d').drawImage(img,0,0,size,size);return canvas.toDataURL('image/png').split(',')[1];},{svg,size});images.push(Buffer.from(png,'base64'));}
 const header=Buffer.alloc(6+16*sizes.length);header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);let offset=header.length;
 images.forEach((image,index)=>{const at=6+16*index;header[at]=header[at+1]=sizes[index]===256?0:sizes[index];header.writeUInt16LE(1,at+4);header.writeUInt16LE(32,at+6);header.writeUInt32LE(image.length,at+8);header.writeUInt32LE(offset,at+12);offset+=image.length;});
 await fs.writeFile(path.join(root,'src-alive/ChessContextLab-Aurea.ico'),Buffer.concat([header,...images]));
 console.log('Original knight mark rendered into seven Windows icon sizes.');
}finally{await browser.close();}
