import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {read,root,requireCI,readFeed,releaseForTag,api,repository,assertAdvance} from './update-release-lib.mjs';
import {pinPromotion} from './update-approval-policy.mjs';
import {requireTestingUpdate} from './update-workflow-evidence.mjs';
const operation=process.env.CCL_UPDATE_OPERATION;
assert.ok(['verify-only','testing','retest-testing','prepare-official','promote-official'].includes(operation));
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();assert.match(commit,/^[a-f0-9]{40}$/);
if(process.env.CCL_UPDATE_SOURCE)assert.equal(commit,process.env.CCL_UPDATE_SOURCE);
const version=(await read(root+'/src-alive/tauri.conf.json')).version;assert.match(version,/^\d+\.\d+\.\d+$/);requireCI(commit);
const channel=['verify-only','testing','retest-testing'].includes(operation)?'testing':'official',result={operation,channel,version,commit,environment:channel==='testing'?'testing':'official-build'};
if(operation==='testing')assertAdvance(readFeed('testing'),{channel:'testing',version,source_commit:commit});
if(operation==='retest-testing'){const tested=readFeed('testing');assert.equal(tested?.version,version);assert.equal(tested?.source_commit,commit);}
if(channel==='official'){
  const tested=readFeed('testing');assert.equal(tested?.version,version);assert.equal(tested?.source_commit,commit);requireTestingUpdate(tested);
  if(operation==='promote-official'){
    const pin=pinPromotion(tested,releaseForTag('ccl-v'+version+'-official'));
    const environment=api('GET','repos/'+repository+'/environments/official');assert.ok(environment.protection_rules.some(r=>r.type==='required_reviewers'&&r.reviewers.some(x=>x.reviewer.login===repository.split('/')[0])));
    Object.assign(result,{testing_sha:pin.testingInstallerSha256,official_sha:pin.officialInstallerSha256,release_id:String(pin.officialReleaseId)});
    if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,'## Official approval required\n\nVersion **'+version+'**, source `'+commit+'`.\n\nTesting installer: `'+pin.testingInstallerSha256+'`\n\nPrepared Official installer: `'+pin.officialInstallerSha256+'`\n\nTest the [Testing copy](https://github.com/'+repository+'/releases/tag/ccl-v'+version+'-testing) before approving the **official** environment. A changed candidate invalidates this approval.\n');
  }
}
if(process.env.GITHUB_OUTPUT)await fs.appendFile(process.env.GITHUB_OUTPUT,Object.entries(result).map(([k,v])=>`${k}=${v}`).join('\n')+'\n');
console.log(JSON.stringify(result));
