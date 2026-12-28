import {api,gh,repository} from './update-release-lib.mjs';
import {signingKey} from './update-signing.mjs';
const owner=api('GET','user');
for(const channel of ['testing','official-build','official']){
  const existing=api('GET',`repos/${repository}/environments/${channel}`,undefined,{optional:true});
  if(!existing)api('PUT',`repos/${repository}/environments/${channel}`,channel==='official'?{reviewers:[{type:'User',id:owner.id}],prevent_self_review:false}:{});
  if(channel==='official'){
    const env=api('GET',`repos/${repository}/environments/official`);
    if(!env.protection_rules?.some(rule=>rule.type==='required_reviewers'&&rule.reviewers?.some(r=>r.reviewer?.id===owner.id)))throw Error('The official environment requires owner review; existing protection was left unchanged.');
  }
  try{gh(['secret','set','TAURI_SIGNING_PRIVATE_KEY','--repo',repository,'--env',channel],{input:signingKey(channel==='official-build'?'official':channel)});}catch{throw Error('Could not configure the protected channel signing secret.');}
  console.log(`GitHub environment ${channel} configured${channel==='official'?' with owner approval required':''}.`);
}
