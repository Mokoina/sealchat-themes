import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseRelease, collect, render, build} from './build.mjs';

const series = randomUUID();
function release(overrides={}) {
  const tag = 'work-'+randomUUID(), sha = 'a'.repeat(64);
  const name = 'sealchat-'+sha.slice(0,16)+'.json';
  const fields = {schema:'sealchat-v1',series,edition:1,group:'themes',title:'示例',
    author:'匿名',version:'',info:'',...overrides};
  return {tag_name:tag, published_at:'2026-01-01T00:00:00Z',draft:false,prerelease:false,
    body:'SHA-256 '+sha+'\n\n```json\n'+JSON.stringify(fields)+'\n```',
    assets:[{state:'uploaded',size:200,digest:'sha256:'+sha,name,
      browser_download_url:'https://github.com/Mokoina/sealchat-themes/releases/download/'+tag+'/'+name}]};
}
test('排除草稿、预发布和无关标签，空展厅可独立使用',async()=>{
  const list = await collect(async()=>Response.json([{draft:true},{draft:false,prerelease:true},{...release(),tag_name:'other'}]));
  assert.deepEqual(list,[]);
  assert.match(render(list),/展厅正在布置中/);
  const parent = await mkdtemp(join(tmpdir(),'showcase-'));
  const out = join(parent,'site');
  try {
    await build(list,out);
    assert.deepEqual((await readdir(out)).sort(),['filter.js','index.html','style.css']);
    await assert.rejects(build(list,out));
  } finally {await rm(parent,{recursive:true});}
});
test('跨页按版次归组，保留旧版下载',async()=>{
  let page = 0;
  const list = await collect(async(url,opts)=>{
    assert.equal(opts.redirect,'error');
    assert.ok(url.endsWith('page='+(++page)));
    return Response.json(page===1?[release(),...Array(99).fill({draft:true})]:[release({edition:2,version:'修订版'})]);
  });
  assert.equal(list.length,1);
  assert.equal(list[0][0].version,'修订版');
  assert.equal(render(list).match(/class="download"/g).length,2);
  assert.match(render(list),/历史版本/);
});
test('错误附件或摘要、异常地址、冲突版次和网络错误阻止更新',async()=>{
  for (const change of [{state:'new'},{size:0},{digest:''},{browser_download_url:'https://example.org'},{name:'example.html'}]) {
    const row = release();
    Object.assign(row.assets[0],change);
    assert.throws(()=>parseRelease(row));
  }
  assert.throws(()=>parseRelease(release({group:'cards'})));
  assert.throws(()=>parseRelease({...release(),body:''}));
  await assert.rejects(collect(async()=>Response.json([release(),release()])));
  await assert.rejects(collect(async()=>new Response(null,{status:503})));
});
test('对文字做转义，忽略额外字段',()=>{
  const html = render([[parseRelease(release({title:'"><i>文本</i>',unknown:'忽略此字段'}))]]);
  assert.doesNotMatch(html,/<i>|忽略此字段/);
  assert.match(html,/&quot;&gt;&lt;i&gt;/);
  assert.match(html,/kagangtuya-star\/sealchat"/);
});
