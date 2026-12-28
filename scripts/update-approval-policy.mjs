import assert from 'node:assert/strict';
export function pinPromotion(testing,release){
  assert.equal(testing.channel,'testing');assert.equal(release.target_commitish,testing.source_commit);
  const name='ChessContextLab-'+testing.version+'-official-setup.exe',asset=release.assets.find(a=>a.name===name);
  assert.match(asset?.digest||'',/^sha256:[a-f0-9]{64}$/);assert.ok(Number.isSafeInteger(release.id)&&release.id>0);
  return {scope:'official',version:testing.version,sourceCommit:testing.source_commit,testingInstallerSha256:testing.platforms['windows-x86_64'].sha256,officialInstallerSha256:asset.digest.slice(7),officialReleaseId:release.id};
}
export function assertPinnedPromotion(pin,build,testing,release){
  assert.equal(pin.scope,'official');assert.equal(pin.version,build.version);assert.equal(pin.sourceCommit,build.sourceCommit);
  assert.equal(pin.testingInstallerSha256,testing.platforms['windows-x86_64'].sha256);
  assert.equal(pin.version,testing.version);assert.equal(pin.sourceCommit,testing.source_commit);
  assert.equal(pin.officialInstallerSha256,build.installerSha256);assert.equal(pin.officialReleaseId,release.id);
  assert.equal(release.assets.find(a=>a.name===build.installer)?.digest,'sha256:'+pin.officialInstallerSha256);
}
export function assertOwnerReview(reviews,environment,owner){
  assert.ok(environment.protection_rules.some(r=>r.type==='required_reviewers'&&r.reviewers.some(x=>x.reviewer.login===owner)),'Official requires owner review');
  const review=reviews.find(r=>r.state==='approved'&&r.user?.login===owner&&r.environments?.some(e=>e.id===environment.id&&e.name==='official'));
  assert.ok(review,'No explicit owner approval for the Official environment');return review;
}
