import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {api,repository} from './update-release-lib.mjs';
import {assertOwnerReview} from './update-approval-policy.mjs';
assert.equal(process.env.GITHUB_ACTIONS,'true');const run=process.env.GITHUB_RUN_ID;assert.match(run||'',/^\d+$/);
const environment=api('GET','repos/'+repository+'/environments/official'),reviews=api('GET','repos/'+repository+'/actions/runs/'+run+'/approvals');
const review=assertOwnerReview(reviews,environment,repository.split('/')[0]);
const approval={scope:'official',method:'github-environment-review',version:process.env.CCL_VERSION,sourceCommit:process.env.CCL_SOURCE,testingInstallerSha256:process.env.CCL_TESTING_SHA,officialInstallerSha256:process.env.CCL_OFFICIAL_SHA,officialReleaseId:Number(process.env.CCL_RELEASE_ID),reviewedBy:review.user.login,approvedAt:new Date().toISOString(),workflowRun:run};
await fs.writeFile(process.argv[2],JSON.stringify(approval,null,2)+'\n');console.log('Recorded explicit owner approval of the pinned candidate.');
