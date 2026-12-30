import {checkReleaseFile} from './release-check.mjs'
// Inject into the game's own Vite config so production builds need no IDE.
const buildPlugin = String.raw`// Use the modular entries from Maverick's own Three.js dependency. Both
// renderers must share one core, including loaders and material classes.
const { createRequire } = require('node:module');
const engine = createRequire(require.resolve('@morvillestudios/maverick'));
const aliases = [
  { find: /^three$/, replacement: engine.resolve('three/src/Three.js') },
  { find: /^three\/webgpu$/, replacement: engine.resolve('three/src/Three.WebGPU.js') },
  { find: /^three\/tsl$/, replacement: engine.resolve('three/src/Three.TSL.js') },
];
const preload = /vite\/preload-helper/;
const gameplay = /\/@morvillestudios\/maverick\/dist\/esm\//;
const rendering = /\/@morvillestudios\/maverick\/dist\/render3d\/(?!webgpu-(?:surface|presentation))|\/three\/examples\/.*(?:CSM|FXAAShader|Reflector|ConvexGeometry)/;
const core = /\/three\/src\//;
const shaders = { name: 'three-shaders', test: /\/three\/src\/renderers\/shaders\/(?:ShaderChunk|ShaderLib\/)/ };
const actors = { name: 'actors', test: /\/three\/examples\/jsm\/(?:loaders\/GLTFLoader|utils\/(?:SkeletonUtils|BufferGeometryUtils))\.js$/ };
const webgl = /\/three\/src\/renderers\/(?:webgl\/|webxr\/WebXRManager|WebGLRenderer)/;
const game = { name: 'maverick-game', test: gameplay };
const three = { name: 'three-core', test: core };
// Keep the loader pair lazy. The preload helper belongs to the renderer,
// which imports the loaders, to avoid a cycle through the game entry.
const gpuGroups = [
  { name: 'gpu-backend', test: /\/@morvillestudios\/maverick\/dist\/render3d\/webgpu-(?:surface|presentation)|\/three\/src\/renderers\/(?:webgpu|webgl-fallback)\// },
  { name: 'three-gpu', test: /\/three\/src\/(?:renderers\/common|nodes|materials\/nodes)\// },
];
const gameGroups = [
  ...gpuGroups,
  actors,
  shaders,
  { name: 'maverick-render', test: id => webgl.test(id) || rendering.test(id) || preload.test(id) },
  three,
  game,
];
// Room has a larger renderer. Split its shaders and WebGL, and keep
// both GPU backends lazy with the surface that selects between them.
const roomGroups = [
  actors,
  shaders,
  ...gpuGroups,
  { name: 'three-webgl', test: webgl },
  { name: 'maverick-render', test: id => preload.test(id) || rendering.test(id) },
  three,
  { name: 'area-lights', test: /\/three\/examples\/.*RectAreaLight/ },
  game,
];
const gameChunks = {
  name: 'game-chunks',
  apply: 'build',
  writeBundle(options) {
    const fs = require('node:fs');
    const path = require('node:path');
    function scan(dir, prefix) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const name = prefix + entry.name;
        const file = path.join(dir, entry.name);
        if (entry.isSymbolicLink()) throw Error('Unexpected output link: ' + name);
        checkReleaseFile(name, () => entry.isFile() ? fs.readFileSync(file, 'utf8') : '');
        if (entry.isDirectory()) scan(file, name + '/');
      }
    }
    scan(options.dir, '');
  },
  generateBundle(_options, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== 'chunk') continue;
      for (const id of Object.keys(file.modules)) {
        const normalized = id.replaceAll('\\', '/').split('?')[0];
        if (/\/(?:tools\/(?:(?:playtest|interaction-preview|scenery-preview)\.mjs$|editor\/)|\.maverick-ide\/|@modelcontextprotocol\/)/.test(normalized)) {
          this.error('Development-only module in game output: ' + normalized);
        }
      }
    }
  },
  // Three's modular source retains comments and indentation inside GLSL.
  // Only compact static shader literals. Preserve line breaks for directives.
  transform(source, id) {
    // Package the offline loading mark as a local, content-hashed PNG.
    if (/\/@morvillestudios\/maverick\/dist\/esm\/index\.js$/.test(id)) {
      // Only the audited 1.2.1 release. These 81 no-argument TypeScript class
      // factories only define local constructors and methods. Keep referenced
      // classes and leave other engine versions and all game code untouched.
      if (require('node:crypto').createHash('sha256').update(source).digest('hex') === 'f275e0871a3a8f63fb0bf11b3090172468ba56d51920760448140593daa6afc9') {
        source = source.replace(/(var \w+ = )\/\*\* @class \*\/ (?=\(function \(\) \{)/g, '$1/* @__PURE__ */ ');
      }
      const code = source.replace(/(\bvar mark = )'data:image\/png;base64,([A-Za-z0-9+/=]+)'/, (_, declaration, data) => {
        const ref = this.emitFile({ type: 'asset', name: 'loading-mark.png', source: Buffer.from(data, 'base64') });
        return declaration + 'import.meta.ROLLUP_FILE_URL_' + ref;
      });
      return { code, map: null };
    }

    if (!/\/three\/src\/renderers\/shaders\/.*\.glsl\.js$/.test(id)) return;
    // Maverick patches exact GLSL strings in the material templates, skin,
    // morph and lighting chunks. Preserve their internal spacing.
    const keepSpacing = /\/(?:ShaderLib\/|ShaderChunk\/(?:skin|morph|lights_physical))/.test(id);
    const code = source.replace(/\/\* glsl \*\/\x60[^\x60$\\]*\x60/g, shader => {
      const clean = shader.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
        .replace(/^[ \t]+|[ \t]+$/gm, '').replace(/\n+/g, '\n');
      if (keepSpacing) return clean;
      return clean.replace(/,[ \t]+/g, ',').replace(/\( +/g, '(').replace(/ +\)/g, ')')
        .replace(/ *([;{}]) */g, '$1')
        .replace(/ +([+*\/-]?=|==|!=|<=|>=|\*|\/|\+|-) +(?![+*\/-])/g, '$1');
    });
    return { code, map: null };
  },
  config({ root = process.cwd() }) {
    const room = require('node:path').resolve(root, 'public/room.json');
    const groups = require('node:fs').existsSync(room) ? roomGroups : gameGroups;
    return {
      resolve: { alias: aliases },
      build: {
        rolldownOptions: {
          output: { codeSplitting: { includeDependenciesRecursively: false, groups } },
        },
      },
    };
  },
};
`;

export function gameBuildConfig(original = 'module.exports = { plugins: [] };\n') {
  if (!original.includes('plugins: [')) throw Error('Expected Vite plugins in the project template.');
  return 'const checkReleaseFile = ' + checkReleaseFile.toString() + ';' + '\n' + buildPlugin + '\n' + original.replace('plugins: [', 'plugins: [gameChunks, ');
}
