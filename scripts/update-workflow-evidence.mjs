import assert from 'node:assert/strict';
import {api,repository} from './update-release-lib.mjs';
export function updateEvidenceName(channel,version,commit,sha){
  assert.ok(['official','testing'].includes(channel));assert.match(version,/^\d+\.\d+\.\d+$/);assert.match(commit,/^[a-f0-9]{40}$/);assert.match(sha,/^[a-f0-9]{64}$/);
  return 'ccl-'+channel+'-update-'+version+'-'+commit+'-'+sha;
}
export function requireTestingUpdate(testing,request=api){
  const expected=updateEvidenceName('testing',testing.version,testing.source_commit,testing.platforms['windows-x86_64'].sha256),owner=repository.split('/')[0];
  for(let page=1;page<=10;page++){
    const runs=request('GET','repos/'+repository+'/actions/runs?status=success&per_page=100&page='+page).workflow_runs;
    for(const run of runs){
      if(run.path?.split('@')[0]!=='.github/workflows/update-channels.yml'||run.conclusion!=='success'||run.actor?.login!==owner)continue;
      const artifact=request('GET','repos/'+repository+'/actions/runs/'+run.id+'/artifacts?per_page=100').artifacts.find(a=>a.name===expected&&!a.expired);
      if(artifact){const job=request('GET','repos/'+repository+'/actions/runs/'+run.id+'/jobs?per_page=100').jobs.find(j=>j.name==='Verify published Testing update'&&j.conclusion==='success');if(job)return {runId:run.id,url:run.html_url,artifactId:artifact.id,artifactName:artifact.name};}
    }
    if(runs.length<100)break;
  }
  throw Error('The exact Testing installer must pass its real updater workflow before Official preparation or promotion');
}
