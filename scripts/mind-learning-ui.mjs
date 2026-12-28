import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
export async function runLearningUI(base,gameId,root){
  const browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  const checks=[],pending=new Set(),failed=[];let page;
  try{
    page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[],external=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:'))external.push(r.url());});
    page.on('request',request=>pending.add(request.url()));page.on('requestfinished',request=>pending.delete(request.url()));page.on('requestfailed',request=>{pending.delete(request.url());failed.push({url:request.url(),reason:request.failure()?.errorText});});
    await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof MindTeaching!=='undefined'&&typeof MindCurriculum!=='undefined'&&!!dash);
    await page.evaluate(id=>api('state?id='+id).then(g=>MindReview.open(g,3)),gameId);
    await page.waitForSelector('#mindCoachChallenge');await page.selectOption('#mindCoach','auto');
    await page.waitForFunction(()=>MindReview.state.r?.entries.find(e=>e.ply===3)?.explanation?.coach==='akira');
    await page.locator('summary').filter({hasText:'Personalizar revisão e voz'}).click();
    await page.selectOption('#mindLevel','auto');await page.selectOption('#mindFilter','socratic');
    assert.equal(await page.locator('#mindDetail').isVisible(),false);assert.equal(await page.locator('#mindGraph').isVisible(),false);
    await page.click('#mindRevealEvidence');await page.waitForFunction(()=>document.querySelector('#mindDetail')?.textContent.includes('Move Consequences')&&!document.querySelector('#mindDetail').hidden);
    await page.selectOption('#mindCoach','nexus');await page.waitForFunction(()=>MindReview.state.r?.entries.find(e=>e.ply===3)?.explanation?.coach==='nexus');
    await page.click('#mindCoachChallenge');await page.waitForSelector('#mindQuestionForm');await page.selectOption('#mindQuestionValue','0');await page.click('#mindQuestionForm button.primary');
    await page.waitForFunction(()=>document.querySelector('#mindQuestionFeedback')?.textContent.includes('Resposta conferida'));
    checks.push('UI: seleção automática, modo socrático, revelação explícita e resposta conferida');
    await page.selectOption('#mindFilter','custom');await page.click('#mindCustomReview > summary');await page.locator('[data-mreview-concept="mate"]').check();
    assert.equal(await page.locator('#mindMoves [data-mply]:visible').count(),1);await page.locator('#mindPrev').focus();await page.keyboard.press('Home');assert.equal(await page.locator('#mindAt').innerText(),'0 / 4');await page.click('#mindNext');assert.equal(await page.locator('#mindAt').innerText(),'4 / 4');
    checks.push('UI: filtros personalizados controlam lista, teclado e navegação');
    await page.evaluate(()=>MindReview.trainers());await page.waitForSelector('#mindCreator');await page.click('#mindCreator > summary');await page.waitForSelector('#mindCreatorAdvanced');
    await page.fill('#mcName','UI didática completa');await page.fill('#mcSpecialty','Finais verificados');await page.selectOption('#mcBase','leonard');
    await page.selectOption('#mcCommunication','gentle');await page.focus('#mcRigor');await page.keyboard.press('End');await page.fill('#mcFrequency','0');await page.selectOption('#mcDetails','beginner');
    await page.check('#mcDemonstrations');await page.uncheck('#mcVariants');await page.click('#mindCreatorAdvanced details > summary');await page.check('[data-mfocus="fortress"]');await page.check('[data-mfocus="zugzwang"]');
    await page.click('#mindCoachForm button.primary');await page.waitForFunction(()=>document.querySelector('.mindTrainerGrid')?.textContent.includes('UI didática completa'));
    let coach=await page.evaluate(async()=>{const c=(await api('mind',{cmd:'catalogue'})).coaches.filter(c=>c.name==='UI didática completa');if(c.length!==1)throw Error('Duplicate Creator submission');return c[0];});
    assert.equal(coach.rigor,5);assert.equal(coach.question_frequency,0);assert.equal(coach.variants,false);assert.equal(coach.details,'beginner');assert.deepEqual(coach.focus,['fortress','zugzwang']);
    await page.locator('section.mindCard').filter({has:page.getByRole('heading',{name:'UI didática completa',exact:true})}).getByRole('button',{name:'Editar treinador',exact:true}).click();
    await page.fill('#mcName','UI editada');await page.selectOption('#mcCommunication','direct');await page.click('#mindCoachForm button.primary');
    await page.waitForFunction(()=>document.querySelector('.mindTrainerGrid')?.textContent.includes('UI editada'));
    const edited=await page.evaluate(async id=>(await api('mind',{cmd:'catalogue'})).coaches.find(c=>c.id===id),coach.id);assert.equal(edited.communication,'direct');assert.equal(edited.name,'UI editada');
    checks.push('UI: Creator salva e edita ajustes sem duplicar treinadores');
    await page.click('#mindAutomaticCoach');await page.evaluate(id=>api('state?id='+id).then(g=>MindReview.open(g,3)),gameId);
    assert.equal(await page.locator('#mindCoach').inputValue(),'auto');assert.equal(await page.locator('#mindLevel').inputValue(),'auto');
    await page.selectOption('#mindCoach','nexus');
    await page.evaluate(()=>MindReview.learning());await page.waitForSelector('#mindCurriculumCreate');
    await page.selectOption('#mindCurriculumDuration','7');await page.selectOption('#mindCurriculumMinutes','5');await page.click('#mindCurriculumCreate');
    await page.waitForFunction(()=>document.querySelectorAll('#mindCurriculumBody .mindPlanDay').length===7);
    await page.locator('#mindCurriculumBody [data-mactivity]').first().click();await page.waitForSelector('#mindQuestionForm');
    // NEXUS asks the recorded evaluation perspective, independently of which personal position is chosen.
    await page.selectOption('#mindQuestionValue','0');await page.click('#mindQuestionForm button.primary');
    await page.waitForFunction(()=>document.querySelector('#mindQuestionFeedback')?.textContent.includes('Resposta conferida'));
    await page.locator('#mindPlanReturn button').first().click();
    await page.waitForFunction(()=>document.querySelector('#mindCurriculumBody .mindPlanActivity')?.textContent.includes('Atividade verificada'));
    checks.push('UI: currículo abre posição, recebe o resultado e recupera progresso no retorno');
    await page.screenshot({path:path.join(root,'reports/mind-curriculum.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    await page.screenshot({path:path.join(root,'reports/mind-curriculum-mobile.png'),fullPage:true});
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.equal(failed.filter(r=>r.url.includes('/static/')).length,0);checks.push('UI: responsividade 390px, sem erros JavaScript nem requisições externas');
    return checks;
  }catch(error){
    await fs.writeFile(path.join(root,'reports/mind-learning-ui-diagnostic.json'),JSON.stringify({timestamp:new Date().toISOString(),error:error.message,pending:[...pending],failed},null,2)+'\n');
    if(page)await page.screenshot({path:path.join(root,'reports/mind-learning-failure.png'),fullPage:true}).catch(()=>{});
    throw error;
  }finally{await browser.close();}
}
