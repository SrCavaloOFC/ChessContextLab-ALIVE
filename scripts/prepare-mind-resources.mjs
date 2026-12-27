import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const names=['COACH_ARCHITECTURE.md','SEMANTIC_ENGINE.md','MOVE_CLASSIFICATION.md','EXPLANATION_SYSTEM.md','COACH_PERSONALITIES.md','COACH_MEMORY.md','LOCAL_AI_GUIDE.md','TTS_GUIDE.md','NARRATION_GUIDE.md','COACH_ART_PROVENANCE.md','REVIEW_USER_GUIDE.md','TEST_REPORT.md','PERFORMANCE_REPORT.md','CHANGELOG.md','KNOWN_ISSUES.md','NEXT_STEPS.md','FEATURE_MATRIX.md','ART_PROVENANCE.md','RESEARCH_NOTES.md'];
names.push('ARCHITECTURE.md','BUILD.md','MIGRATION.md','FLOW_USER_GUIDE.md');
names.push('DESIGN_SYSTEM.md','NAVIGATION_MAP.md','AUREA_ART_PROVENANCE.md','REDESIGN_REPORT.md');
const dir=path.join(root,'src-alive/resources/mind-docs');await fs.mkdir(dir,{recursive:true});for(const name of names)await fs.copyFile(path.join(root,name),path.join(dir,name));
