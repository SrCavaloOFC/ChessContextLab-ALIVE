import assert from 'node:assert/strict';
export function requiredProofs(channel){
  assert.ok(['official','testing'].includes(channel));
  return new Map([
    ['test-drag-recovery','drag-recovery.json'],['test-flow-motion','flow-motion-integration.json'],
    ['test-update-ui','update-ui.json'],['test-update-signatures','update-signatures.json'],
    ['test-update-release-policy','update-release-policy.json'],
    ['test-update-native','updates-'+channel+'-native.json'],
    ['test-alive-native','desktop-'+channel+'-native.json'],['test-channel-install','installed-preservation.json']
  ]);
}
export function assertQualification(build,qualification){
  assert.equal(qualification.schemaVersion,2,'A full installed qualification is required');
  assert.equal(qualification.status,'passed');assert.equal(qualification.sourceCommit,build.sourceCommit);
  assert.equal(qualification.installerSha256,build.installerSha256);assert.equal(qualification.executableSha256,build.executableSha256);
  assert.deepEqual(qualification.sourceHashes,build.sourceHashes);
  assert.match(qualification.installedExecutableSha256||'',/^[a-f0-9]{64}$/,'Installed executable proof is required');
  const expected=requiredProofs(build.channel);
  assert.deepEqual(qualification.checks.map(p=>p.test).sort(),[...expected.keys()].sort());
  for(const p of qualification.checks){assert.equal(p.status,'passed');assert.equal(p.file,'qualification-reports/'+expected.get(p.test));assert.match(p.sha256,/^[a-f0-9]{64}$/);}
}
