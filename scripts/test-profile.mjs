import fs from 'node:fs/promises';
import path from 'node:path';
// Keep temporary copied databases with build artifacts, separate from reports.
// CCL_TEST_PROFILE_ROOT can place them on another volume without changing tests.
export async function testProfile(root,prefix){
  if(!/^[a-z0-9-]+-$/.test(prefix))throw Error('Invalid test-profile prefix');
  const base=process.env.CCL_TEST_PROFILE_ROOT||path.join(root,'dist','.test-profiles');
  await fs.mkdir(base,{recursive:true});return fs.mkdtemp(path.join(base,prefix));
}
