import { readProjectFile, sha256, base64, openManagedProject } from './managed-project.mjs';

const validId = /^[a-z][a-z0-9-]*$/;
function fail(message) { throw new Error(message); }

export async function openObjectProject(directory) {
  const project = await openManagedProject(directory);
  project.objectRevisions = new Map();
  return project;
}

export async function readObjectFootprint(project, id) {
  const item = project.index.resources.find(resource => resource.kind === 'object' && resource.id === id && resource.format === 'maverick-object-v1');
  if (!item?.data) fail(`Unknown managed footprint: ${id}`);
  const bytes = await (await readProjectFile(project.directory, item.data)).arrayBuffer();
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (data.schemaVersion !== 1 || data.id !== id || !Array.isArray(data.footprint)) fail(`Invalid managed footprint: ${id}`);
  project.objectRevisions ??= new Map();
  project.objectRevisions.set(item.data, await sha256(bytes));
  return data;
}

export function createObjectFootprintBundle(project, id, data) {
  if (project.index.schemaVersion < 5) fail('Managed footprints require project schema v5. Preview and apply an upgrade first.');
  const item = project.index.resources.find(resource => resource.kind === 'object' && resource.id === id);
  if (!item || !validId.test(id) || !(item.visualFactory === true || item.script && item.export)) fail(`Unknown indexed object: ${id}`);
  if (item.format && item.format !== 'maverick-object-v1') fail(`Object ${id} uses another managed format.`);
  if (data?.schemaVersion !== 1 || data.id !== id || !Array.isArray(data.footprint) || !data.footprint.length) fail(`Invalid footprint data for ${id}`);
  const offsets = new Set();
  for (const cell of data.footprint) {
    if (!Number.isSafeInteger(cell?.dx) || !Number.isSafeInteger(cell?.dy) || typeof cell?.solid !== 'boolean' ||
        typeof cell?.interaction !== 'boolean' || offsets.has(`${cell.dx},${cell.dy}`)) fail(`Invalid or duplicate footprint cell for ${id}`);
    offsets.add(`${cell.dx},${cell.dy}`);
  }
  if (!offsets.has('0,0') || (data.visualHeight !== undefined && (!Number.isFinite(data.visualHeight) || data.visualHeight < 0))) fail(`Invalid footprint anchor or visual height for ${id}`);
  const relative = item.data ?? `src/content/objects/${id}.object.json`;
  const expected = item.data ? project.objectRevisions?.get(relative) : null;
  if (item.data && !/^[a-f0-9]{64}$/.test(expected ?? '')) fail(`Footprint ${id} must be reopened before export.`);
  const index = { ...project.index, resources: project.index.resources.map(resource => resource === item
    ? { ...resource, format: 'maverick-object-v1', data: relative } : resource) };
  return { schemaVersion: 2, expectedRevision: project.revision, expectedFiles: { [relative]: expected }, index,
    writes: [{ path: relative, contentBase64: base64(new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n')) }], deletes: [] };
}
