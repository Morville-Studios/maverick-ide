import {checkReleaseFile} from './release-check.mjs'
import {webExportZip} from './ide-export.cjs'
import {runGate} from './ide-service.cjs'
import {createHash} from 'node:crypto'

export function checkedWebBuild(root, project, revision = project.revision(root), snapshot) {
  if (project.revision(root) !== revision) throw Error('Stale export revision.');
  runGate(root, 'build', project);
  const bytes = webExportZip(root, checkReleaseFile, snapshot);
  if (project.revision(root) !== revision) throw Error('Project changed while building.');
  return { bytes, revision, sha256: createHash('sha256').update(bytes).digest('hex') };
}

