const {readFileSync, lstatSync} = require('node:fs');
const {join} = require('node:path');

function readExample(file, track = () => {}) {
  const root = join(__dirname, '../examples');
  const manifest = join(root, 'public-files.json');
  track(manifest);
  const reviewed = JSON.parse(readFileSync(manifest, 'utf8'))['cms-ai-agent'];
  if (!/^(?:[a-z-]+\/)*[a-zA-Z][\w.-]*\.ts$/.test(file) || !reviewed.includes(file)) {
    throw Error('未列入練習包的 TypeScript 檔案 ' + file);
  }
  const path = join(root, 'cms-ai-agent', file);
  track(path);
  if (!lstatSync(path).isFile()) throw Error('請只嵌入實體檔案 ' + file);
  return readFileSync(path, 'utf8').trimEnd();
}

module.exports = function includeExample(source) {
  return source.replace(/^```example\r?\n([^\r\n]+)\r?\n```[ \t]*$/gm, (_, file) => {
    const code = readExample(file, path => this.addDependency(path));
    // Even a Markdown example inside a TypeScript string must stay literal.
    const ticks = Math.max(2, ...(code.match(/`+/g) || []).map(run => run.length));
    const fence = '`'.repeat(ticks + 1);
    return fence + 'ts title="' + file + '"\n' + code + '\n' + fence;
  });
};
module.exports.readExample = readExample;
