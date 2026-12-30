import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {flowHarness,root,receipt} from './flow-harness.mjs';

const h=await flowHarness('updates-ui-'),checks=[],errors=[],commands=[];let gets=0,offline=false,blockInstall=true;
let state={enabled:true,canInstall:true,channel:'testing',channelLabel:'Testes',currentVersion:'6.1.0',phase:'idle',availableVersion:null,lastError:null};
const pass=label=>{checks.push(label);console.log('OK',label);};
try{
  assert.equal((await h.api('updates')).enabled,false);
  await assert.rejects(()=>h.api('updates',{cmd:'install'}));pass('Servidor de integração não instala software');
  let g=await h.api('start',{mode:'local',side:'white'});g=await h.api('move',{id:g.id,revision:g.revision,uci:'e2e4'});
  let releaseStatus;
  const pendingStatus=new Promise(resolve=>{releaseStatus=resolve;});
  const earlyPage=await h.page({setup:async page=>{
    page.on('pageerror',e=>errors.push(e.stack));
    await page.route('**/api/updates',async route=>{
      await pendingStatus;
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(state)});
    });
  }});
  try{
    await earlyPage.waitForFunction(()=>!!health);
    await earlyPage.click('#settings');await earlyPage.locator('#updatePanel').waitFor({state:'attached'});
    assert.deepEqual(errors,[],'Opening settings before the initial updater response must not throw');
    await earlyPage.locator('#updatePanel').waitFor({state:'visible'});
    assert.equal(await earlyPage.locator('[data-update-check]').isDisabled(),true);
    assert.equal(await earlyPage.locator('[data-update-backup]').textContent(),'');
    releaseStatus();await earlyPage.waitForFunction(()=>CCLUpdates.status?.enabled);
    assert.equal(await earlyPage.locator('[data-update-check]').isDisabled(),false);
    pass('Configurações abertas antes da resposta do atualizador aguardam e recuperam sem erro');
  }finally{releaseStatus();await earlyPage.close();}
  const page=await h.page({setup:async page=>{await page.route('**/api/updates',async route=>{
    if(offline)return route.abort('failed');
    if(route.request().method()==='POST'){
      const cmd=route.request().postDataJSON().cmd;
      if(cmd==='check')await new Promise(resolve=>setTimeout(resolve,200));
      commands.push(cmd);
      if(cmd==='install'&&blockInstall)return route.fulfill({status:400,contentType:'application/json',body:'{"error":"Conclua ou encerre a partida antes de atualizar."}'});
      state.phase=cmd==='check'?'checking':cmd==='download'?'downloading':'installing';state.lastError=null;
    }else gets++;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(state)});
  });}});
  page.on('pageerror',e=>errors.push(e.stack));await page.evaluate(async g=>{show(g);await mainMotion.wait();},g);
  await page.waitForFunction(()=>CCLUpdates.status?.channel==='testing');
  assert.match(await page.locator('.navfoot').textContent(),/6\.1\.0.*TESTES/);assert.equal(await page.locator('body').getAttribute('data-update-channel'),'testing');pass('Cópia de testes identificada no título, rodapé e interface');
  await page.locator('#settings').click();await page.locator('#updatePanel').waitFor({state:'visible'});
  await page.locator('[data-aurea-category=board]').click();assert.equal(await page.locator('#updatePanel').isVisible(),false);
  await page.locator('[data-aurea-category=general]').click();assert.equal(await page.locator('#updatePanel').isVisible(),true);pass('Atualizações aparecem em Geral sem alterar as categorias existentes');
  // Disabling the button is synchronous; observing the command waits for HTTP.
  const checked=page.waitForResponse(r=>r.url().endsWith('/api/updates')&&r.request().method()==='POST'&&r.request().postDataJSON().cmd==='check');
  await page.locator('[data-update-check]').click();assert.equal(await page.locator('[data-update-check]').isDisabled(),true);await checked;assert.deepEqual([...commands],['check']);
  state={...state,phase:'available',availableVersion:'6.1.1',notes:'Notas <script>window.unwanted=true</script>'};await page.waitForFunction(()=>CCLUpdates.status?.phase==='available');
  assert.equal(await page.locator('[data-update-download]').isVisible(),true);assert.equal(await page.evaluate(()=>window.unwanted),undefined);pass('Consulta, disponibilidade e notas funcionam sem executar HTML');
  await page.locator('[data-update-download]').click();state={...state,total:1000,downloaded:400};await page.waitForFunction(()=>document.querySelector('#updatePanel progress')?.value===400);
  assert.equal(await page.locator('[data-update-check]').isDisabled(),true);pass('Download mostra progresso e bloqueia ações duplicadas');
  state={...state,phase:'ready'};await page.waitForFunction(()=>CCLUpdates.status?.phase==='ready');
  await page.locator('[data-update-install]').click();await page.locator('#confirmModal').waitFor({state:'visible'});await page.keyboard.press('Escape');assert.equal(commands.includes('install'),false);pass('Cancelar a confirmação não aplica nem reinicia');
  await page.locator('[data-update-install]').click();await page.locator('#yes').click();await page.waitForFunction(()=>document.querySelector('[data-update-status]')?.textContent.includes('Conclua'));
  await page.waitForTimeout(1600);assert.match(await page.locator('[data-update-status]').textContent(),/Conclua/);pass('Bloqueio por partida em andamento continua legível após a atualização do painel');
  blockInstall=false;await page.locator('[data-update-install]').click();await page.locator('#yes').click();await page.waitForFunction(()=>CCLUpdates.status?.phase==='installing');
  assert.equal(await page.locator('[data-update-check]').isDisabled(),true);pass('Aplicação exige confirmação e apresenta a reinicialização');
  state={...state,phase:'error',lastError:'Download incompleto. Nenhum arquivo foi alterado.'};await page.waitForFunction(()=>CCLUpdates.status?.phase==='error');assert.equal(await page.locator('[data-update-check]').isDisabled(),false);pass('Falha libera nova consulta e informa que a instalação foi preservada');
  offline=true;await page.evaluate(()=>CCLUpdates.refresh());await page.waitForFunction(()=>document.querySelector('[data-update-status]')?.textContent.includes('Falha de comunicação'));
  offline=false;state={...state,phase:'latest',lastError:null,availableVersion:null};await page.waitForFunction(()=>CCLUpdates.status?.phase==='latest');pass('Interface recupera a conexão sem afetar a partida');
  state={...state,channel:'official',channelLabel:'Oficial'};await page.waitForFunction(()=>CCLUpdates.status?.channel==='official');assert.match(await page.locator('.navfoot').textContent(),/OFICIAL/);assert.match(await page.locator('[data-update-description]').textContent(),/aprovadas/);pass('Canal oficial é identificado e descreve a aprovação prévia');
  state={...state,lastInstall:{to:state.currentVersion,backup:'backups/update-fixture.zip'}};
  await page.waitForFunction(()=>document.querySelector('[data-update-backup]')?.textContent.includes('update-fixture.zip'));
  pass('Backup concluído aparece somente quando há registro da versão instalada');
  for(const width of [390,800,1440,3840]){await page.setViewportSize({width,height:960});assert.equal(await page.locator('#updatePanel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);}
  pass('Painel e botões cabem de 390px a 4K');
  await fs.mkdir(path.join(root,'reports/update-ui'),{recursive:true});await page.screenshot({path:path.join(root,'reports/update-ui/official.png')});
  await page.locator('#settingsModal .close').first().click();await page.waitForTimeout(900);const before=gets;await page.waitForTimeout(1500);assert.ok(gets-before<=1);pass('Fechar configurações encerra a consulta periódica');
  const final=await h.api('state?id='+g.id);assert.deepEqual(final.history,g.history);assert.equal(final.id,g.id);assert.deepEqual(errors,[]);pass('Histórico, ID e tabuleiro permanecem intactos');
  await receipt('update-ui.json',{status:'passed',checks,errors,commands,scope:'UI state simulation; real signed Windows update is qualified separately'});
}finally{await h.close();}
