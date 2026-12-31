// 从已审核的网页手册生成项目页。只读取清单内的静态文件，不打包仓库根目录。
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const source = fileURLToPath(new URL('../manual-site/', import.meta.url));
const output = fileURLToPath(new URL('../_manual/', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const allowed = /^(?:index\.html|read-[a-z0-9-]+\.html|reader\.js|paper\.css|search\.json|G\d{2}\.txt|img\/[a-zA-Z0-9_.-]+\.png)$/;
const files = [];
function scan(prefix = '') {
  const dir = join(source, prefix);
  assert(lstatSync(dir).isDirectory());
  for (const name of readdirSync(dir)) {
    const relative = prefix + name;
    if (relative === 'img') { scan('img/'); continue; }
    assert(relative === 'manifest.json' || allowed.test(relative), '未核准的文件 ' + relative);
    assert(lstatSync(join(source, relative)).isFile());
    files.push(relative);
  }
}
scan();
const manifest = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'));
assert.deepEqual(files.sort(), [...Object.keys(manifest.files), 'manifest.json'].sort());
for (const f of ['index.html','paper.css','reader.js','search.json','read-pl.html','read-gm.html','read-missing.html'])
  assert(Object.hasOwn(manifest.files, f), '缺少 ' + f);
const prepared = new Map();
for (const [name, sha] of Object.entries(manifest.files)) {
  assert(allowed.test(name));
  const bytes = readFileSync(join(source, name));
  assert.equal(hash(bytes), sha, name + ' 与清单不一致');
  prepared.set(name, bytes);
}
// GitHub 项目页没有上一级工坊。保留手册自身的相对路径和分享锚点。
const oldBar = 'class="back-workshop" href="../" aria-label="返回工坊"';
const newBar = 'class="back-workshop" href="https://github.com/Mokoina/sealchat-themes" aria-label="返回仓库"';
const page = prepared.get('index.html').toString('utf8');
assert.equal(page.split(oldBar).length, 2, '请先核对手册返回入口');
const home = Buffer.from(page.replace(oldBar, newBar).replace(' 返回工坊</a>', ' 返回仓库</a>'));
assert(!home.includes('href="../"') && home.includes(' 返回仓库</a>'));
prepared.set('index.html', home);
manifest.files['index.html'] = hash(home);
prepared.set('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'));
mkdirSync(output);
for (const [name, bytes] of prepared) {
  const dest = join(output, name);
  mkdirSync(dirname(dest), {recursive:true});
  writeFileSync(dest, bytes, {flag:'wx'});
}
console.log('已生成豹聊手册', manifest.edition, prepared.size, '项');
