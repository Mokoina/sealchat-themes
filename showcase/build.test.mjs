import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseRelease, collect, render, build, catalogReadme, refreshReadme} from './build.mjs';

import {manifest,releaseNotes} from './distribute.mjs';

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
test('发行说明只接收两项布尔值，兼容旧说明与新目录',()=>{
  const row=release(),source={id:row.tag_name.slice(5),series,author:'匿名',name:'示例',group:'themes',
    file:{filename:'test.json',sha256:'a'.repeat(64),size:200}};
  assert.equal(releaseNotes(source),row.body);
  for(const aiCode of [true,false])for(const aiAssets of [true,false]){
    const work={...source,aiCode,aiAssets,scope:'封面范围',exhibit:{ai:{scope:'封面范围'}}};
    const body=releaseNotes(work);
    assert.ok(body.startsWith('AI 辅助编程　'+(aiCode?'是':'否')+'　·　含 AI 生成素材　'+(aiAssets?'是':'否')));
    assert.deepEqual(parseRelease({...row,body}),parseRelease(row));
    assert.doesNotMatch(body+JSON.stringify(manifest(work)),/封面范围|scope|exhibit/);
  }
  assert.throws(()=>manifest({...source,aiAssets:'yes',aiCode:false}));
  assert.throws(()=>releaseNotes({...source,aiAssets:false}));
  assert.throws(()=>parseRelease({...row,body:'AI 辅助编程　未知\n\n'+row.body}));
});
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
const original='开头\n<!-- workshop-catalog:start -->\n旧目录\n<!-- workshop-catalog:end -->\n结尾';
test('目录按版次选择作品链接，旧版和变体保留，重复生成不改变文件',async()=>{
  const first=release({version:'v1'}), second=release({edition:2,version:'v2'}), other=release({series:randomUUID()});
  const rows=await collect(async()=>Response.json([first,other,second,{...first,draft:true}]));
  const md=catalogReadme(original,rows);
  assert.ok(md.includes('[示例](https://github.com/Mokoina/sealchat-themes/releases/tag/'+second.tag_name+') | v2'));
  assert.ok(md.includes('[v1](https://github.com/Mokoina/sealchat-themes/releases/tag/'+first.tag_name+')'));
  assert.match(md,/主题展览\]\(#主题展览\)（2）/);
  assert.equal(md.match(/releases\/tag/g).length,3);
  assert.equal(md,catalogReadme(md,rows.reverse()));
  assert.doesNotMatch(md,/旧目录|SHA-256/);
  for (const bad of ['',original+original,original.split('<!-- workshop-catalog:end -->')[0]]) {
    assert.throws(()=>catalogReadme(bad,rows));
  }
});
test('不让作者字段在目录插入新列、链接、标签或提及',()=>{
  const item=parseRelease(release({author:'<br>|@user\n#1',title:'x](https://example.org) [图',version:'|<!--',unknown:'私有'}));
  const md=catalogReadme(original,[[item]]);
  assert.equal(md.split('\n').find(x=>x.includes('releases/tag')).split('|').length,6);
  assert.doesNotMatch(md,/https:\/\/example|<br>|@user|#1\n|私有/);
  assert.ok(md.startsWith('开头\n')&&md.endsWith('\n结尾'));
});
test('只向主分支公开说明写入变化，冲突、读取失败和错误分支不覆盖目录',async()=>{
  const env={GITHUB_REF:'refs/heads/main',GITHUB_REPOSITORY:'Mokoina/sealchat-themes',GH_TOKEN:'test',GITHUB_EVENT_NAME:'schedule'};
  const row=release(), sha='1'.repeat(40);
  let file=original,updates=0,failRead=false;
  const send=async(url,o)=>{
    assert.equal(o.redirect,'error');
    if(url.includes('/releases?'))return failRead?new Response(null,{status:503}):Response.json([row]);
    assert.ok(url.startsWith('https://api.github.com/repos/Mokoina/sealchat-themes/contents/.github/README.md'));
    if(o.method==='GET')return Response.json({path:'.github/README.md',type:'file',encoding:'base64',content:Buffer.from(file).toString('base64'),sha});
    const body=JSON.parse(o.body);
    assert.equal(body.branch,'main');
    assert.equal(body.sha,sha);
    if(++updates>1)return new Response(null,{status:409});
    file=Buffer.from(body.content,'base64').toString();
    return Response.json({});
  };
  assert.equal(await refreshReadme(env,send),true);
  assert.equal(await refreshReadme(env,send),false);
  await assert.rejects(refreshReadme({...env,GITHUB_REF:'refs/heads/other'},send));
  failRead=true;
  await assert.rejects(refreshReadme(env,send),/503/);
  assert.equal(updates,1);
  file=original;failRead=false;
  await assert.rejects(refreshReadme(env,send),/409/);
});

test('按展区区分整套主题、更多创作与单件小剧场包，兼容旧文本，拒绝错区与超限',()=>{
 const item=(group,ext,size=4096)=>{
   const row=release({group}),asset=row.assets[0];
   for(const k of ['name','browser_download_url'])asset[k]=asset[k].replace(/\.json$/,'.'+ext);
   asset.size=size;
   return parseRelease(row);
 };
 for(const ext of ['json','txt','zip'])assert.equal(item('extras',ext).ext,ext);
 assert.equal(item('theater','zip',200*1048576).group,'theater');
 assert.throws(()=>item('theater','json'));
 assert.throws(()=>item('theater','zip',200*1048576+1));
 assert.equal(item('themes','zip',2*1048576).group,'themes');
 assert.equal(item('themes','zip',2*1048576+1).group,'themes');
 assert.equal(item('themes','zip',5*1048576).group,'themes');
 assert.throws(()=>item('themes','zip',5*1048576+1));
 assert.throws(()=>item('themes','html'));
 assert.throws(()=>item('cards','zip'));
});

test('常规原件允许恰好 5 MiB，超出一个字节即拒绝分发',()=>{
 for(const [group,ext] of [['themes','json'],['themes','zip'],['cards','html'],['extras','json'],['extras','zip'],['extras','txt']]){
   const input=size=>manifest({id:randomUUID(),name:'测试',author:'匿名',group,
     file:{filename:'test.'+ext,sha256:'b'.repeat(64),size}});
   for(const size of [2*1048576,2*1048576+1,5*1048576])assert.equal(input(size).size,size);
   assert.throws(()=>input(5*1048576+1),/分发资料格式无效/);
 }
});
