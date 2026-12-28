import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = 'Mokoina/sealchat-themes';
const releases = 'https://github.com/' + repo + '/releases';
const groups = {themes:'主题展览', cards:'人物卡模板', theater:'小剧场', extras:'更多创作'};
const identity = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/;
const extensions = {themes:['json','zip'], cards:['htm','html'], theater:['zip'], extras:['txt','json','html','htm','zip']};
function requireValid(ok) {
  if (!ok) throw Error('发布记录与工坊格式不符，请核对版本说明和附件。');
}
function label(value, max, required = false) {
  requireValid(typeof value === 'string' && value.length <= max && (!required || value.trim()));
  return value.trim();
}

// 仅使用已经公开、带有完整工坊说明的版本。遇到异常停止构建，保留此前页面。
export function parseRelease(row) {
  if (row.draft !== false || row.prerelease !== false || !row.tag_name?.startsWith('work-')) return null;
  const tag = row.tag_name;
  requireValid(identity.test(tag.slice(5)) && Number.isFinite(Date.parse(row.published_at)));
  const match = /^(?:AI 辅助编程　[是否]　·　含 AI 生成素材　[是否]\n\n)?SHA-256 ([a-f0-9]{64})\n\n```json\n([^\n]+)\n```$/.exec(row.body?.replaceAll('\r\n','\n'));
  requireValid(match && match[2].length < 8192 && row.assets?.length === 1);
  const [,sha,source] = match;
  const m = JSON.parse(source);
  requireValid(m.schema === 'sealchat-v1' && identity.test(m.series) && Object.hasOwn(groups,m.group)
    && Number.isSafeInteger(m.edition) && m.edition > 0);
  const [asset] = row.assets;
  const ext = asset.name.split('.').pop();
  const name = 'sealchat-' + sha.slice(0,16) + '.' + ext;
  const url = releases + '/download/' + tag + '/' + name;
  requireValid(extensions[m.group].includes(ext) && asset.name === name && asset.state === 'uploaded'
    && asset.browser_download_url === url && asset.digest === 'sha256:' + sha
    && Number.isSafeInteger(asset.size) && asset.size > 0 && asset.size <= (m.group==='theater'?200:m.group==='themes'&&ext==='zip'?2:16) * 1024 * 1024);
  return {tag, series:m.series, edition:m.edition, group:m.group, title:label(m.title,64,true),
    author:label(m.author,36,true), version:label(m.version,40), info:label(m.info,80),
    date:new Date(row.published_at).toISOString(), url, sha, size:asset.size, ext};
}

export async function collect(send = fetch, token = '') {
  const families = new Map(), seen = new Set();
  const headers = {Accept:'application/vnd.github+json', 'User-Agent':'SealChat-Showcase'};
  if (token) headers.Authorization = 'Bearer ' + token;
  for (let page=1; ; page++) {
    if (page > 100) throw Error('请核对发布记录总数。');
    const res = await send(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`,
      {headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw Error('读取发布记录失败 HTTP ' + res.status);
    const rows = await res.json();
    requireValid(Array.isArray(rows));
    for (const row of rows) {
      const r = parseRelease(row);
      if (!r) continue;
      const versions = families.get(r.series) || [];
      requireValid(!seen.has(r.tag) && versions.every(v => v.group === r.group && v.edition !== r.edition));
      seen.add(r.tag);
      versions.push(r);
      families.set(r.series,versions);
    }
    if (rows.length < 100) break;
  }
  return [...families.values()].map(rows => rows.sort((a,b) => b.edition-a.edition))
    .sort(([a],[b]) => b.date.localeCompare(a.date) || a.tag.localeCompare(b.tag));
}

const begin = '<!-- workshop-catalog:start -->', end = '<!-- workshop-catalog:end -->';
// 作品文字不能创建表格列、链接、提及或新行。链接只来自已核验的固定仓库和发布标签。
function cell(s) {
  return s.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim()
    .replace(/[&<>|\\[\]()*_`~!@#:/]/g, c=>'&#'+c.charCodeAt(0)+';');
}
export function catalogReadme(source, families) {
  const parts=source.split(begin);
  const remainder=parts[1]?.split(end);
  requireValid(parts.length===2 && !parts[0].includes(end) && remainder.length===2);
  const lines=[], sections=[];
  const link=(r,label)=>{
    requireValid(r.tag.startsWith('work-') && identity.test(r.tag.slice(5)));
    return '['+cell(label)+']('+releases+'/tag/'+r.tag+')';
  };
  const order=new Intl.Collator('zh-Hans-CN',{numeric:true});
  for (const [key,title] of Object.entries(groups)) {
    const rows=families.filter(([r])=>r.group===key)
      .sort(([a],[b])=>order.compare(a.title,b.title)||a.tag.localeCompare(b.tag));
    if (!rows.length) continue;
    sections.push('['+title+'](#'+title+')（'+rows.length+'）');
    lines.push('### '+title,'','| 作品 | 当前版本 | 公开署名 | 历史版本 |','| --- | --- | --- | --- |');
    for (const [r,...older] of rows) {
      const past=older.map(o=>link(o,o.version||'第 '+o.edition+' 版')).join(' · ');
      lines.push('| '+[link(r,r.title),cell(r.version)||'—',cell(r.author),past||'—'].join(' | ')+' |');
    }
    lines.push('');
  }
  requireValid(families.every(([r])=>Object.hasOwn(groups,r.group)));
  const nav=sections.join('　·　')||'暂无已公开的作品。';
  return parts[0]+begin+'\n'+[nav,'',...lines].join('\n')+'\n'+end+remainder[1];
}

// 只更新 main 的公开说明。读取后有并发修改时由 GitHub 拒绝写入，下次从头核对。
export async function refreshReadme(env,send=fetch) {
  requireValid(env.GITHUB_REPOSITORY===repo && env.GITHUB_REF==='refs/heads/main' && env.GH_TOKEN &&
    ['workflow_dispatch','schedule'].includes(env.GITHUB_EVENT_NAME));
  const url='https://api.github.com/repos/'+repo+'/contents/.github/README.md';
  const request=async (suffix,body)=>{
    const res=await send(url+suffix,{method:body?'PUT':'GET',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+env.GH_TOKEN,Accept:'application/vnd.github+json',
        'Content-Type':'application/json','User-Agent':'SealChat-Showcase'},
      ...(body?{body:JSON.stringify(body)}:{})});
    if (res.status!==200) throw Error('公开目录读写失败 HTTP '+res.status);
    return res.json();
  };
  const file=await request('?ref=main');
  requireValid(file.type==='file' && file.encoding==='base64' && file.path==='.github/README.md' &&
    /^[a-f0-9]{40}$/.test(file.sha));
  const before=Buffer.from(file.content,'base64').toString('utf8');
  const after=catalogReadme(before,await collect(send,env.GH_TOKEN));
  if (before===after) return false;
  await request('',{message:'按工坊公开发布记录更新作品目录',branch:'main',sha:file.sha,
    content:Buffer.from(after).toString('base64')});
  return true;
}

const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
function edition(r) {
  return `<section>
    <div><strong>${esc(r.version || '第 '+r.edition+' 版')}</strong><time datetime="${r.date}">${r.date.slice(0,10)}</time></div>
    ${r.info ? '<p>'+esc(r.info)+'</p>' : ''}
    <footer><a href="${r.url}" class="download">下载 ${r.ext.toUpperCase()} ↓</a>
      <small>${Math.ceil(r.size/1024)} KB</small><a href="${releases}/tag/${r.tag}">发布记录 ↗</a></footer>
    <details><summary>核对 SHA-256</summary><code>${r.sha}</code></details>
  </section>`;
}
function card([current,...older]) {
  const keys = [current,...older].flatMap(r => [r.title,r.author,r.version,r.info,r.ext]).join(' ');
  return `<article id="${current.tag}" data-group="${current.group}" data-search="${esc(keys)}">
    <span>${groups[current.group]}</span><h2>${esc(current.title)}</h2>
    <p>${esc(current.author)}</p>${edition(current)}
    ${older.length ? `<details class="history"><summary>历史版本（${older.length}）</summary>${older.map(edition).join('')}</details>` : ''}
  </article>`;
}
export function render(rows) {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>作品展厅 · 豹聊 · 纸上剧场工坊</title>
<link rel="stylesheet" href="./style.css"><script src="./filter.js" defer></script></head>
<body><header><b>豹聊 · 纸上剧场工坊</b><nav>
<a href="${releases}">工坊发布记录 ↗</a>
<a href="https://github.com/kagangtuya-star/sealchat">豹聊项目仓库 ↗</a></nav></header>
<main><div class="hero">
<svg aria-hidden="true" viewBox="0 0 260 140" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M8 111q38-20 66-3t66-7 106-2M28 121q28-7 40-3m83-9 64-4" stroke-dasharray="4 6"/>
<path d="M64 50 219 16l-55 79-29-19-23 15-6-24z" fill="#fcf5de"/>
<path d="m64 50 155-34-109 51 2 24 13-21 94-54m-94 54 40 25"/>
<path d="m32 58 11 1m-6-6v12m140 17 7 2m-3-6-1 10M54 24l4 10 9 2-9 2-3 9-2-9-9-2 8-2z" stroke="#c48153"/>
</svg>
<small>SEALCHAT　/　社区作品</small><h1>作品展厅</h1><p>为每一个故事，装点独属于它的舞台。</p></div>
<div class="filters" hidden><div role="group" aria-label="选择展区">
${Object.entries({all:'全部',...groups}).map(([key,title])=>`<button type="button" data-filter="${key}" aria-pressed="${key==='all'}">${title}</button>`).join('')}
</div><input type="search" aria-label="搜索作品" placeholder="搜索作品、署名或版本"></div>
<p class="count" aria-live="polite">共 ${rows.length} 件作品</p>
<div class="shelf">${rows.map(card).join('')}</div>
<div id="empty"${rows.length?' hidden':''}>${rows.length?'没有匹配的作品，请试试其他关键词或展区。':'展厅正在布置中，首批作品发布后会出现在这里。'}</div></main>
<footer class="end">请核对适用版本，下载前保留原有文件。<a href="https://github.com/${repo}">工坊仓库 ↗</a></footer>
</body></html>`;
}

export async function build(rows, out) {
  // 只写入全新目录，避免部署意外混入的旧文件。
  await mkdir(out);
  await writeFile(resolve(out,'index.html'),render(rows));
  for (const file of ['style.css','filter.js']) {
    await writeFile(resolve(out,file),await readFile(new URL(file,import.meta.url)));
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if(process.argv[2]==='--readme'){
    console.log(await refreshReadme(process.env)?'已更新公开目录':'公开目录已是最新');
  }else{
    const rows = await collect(fetch,process.env.GH_TOKEN);
    await build(rows,resolve('_site'));
    console.log('已生成展厅，作品数量',rows.length);
  }
}
