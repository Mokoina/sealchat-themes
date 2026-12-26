// 唯一可对外分发的内容是作者单独同意、已审核、站长逐份确认的当前作品文件。
import {createHash} from 'node:crypto';
const fail=message=>{throw Error(message);};
const repo='Mokoina/sealchat-themes';
const digest=data=>createHash('sha256').update(new Uint8Array(data)).digest('hex');
export function assetFor(work){
  const extension=work.file?.filename.split('.').pop().toLowerCase();
  if(!work.community || !/^[a-f0-9-]{36}$/.test(work.id)|| !/^[a-f0-9]{64}$/.test(work.file?.sha256)||
      !['json','html','htm','txt'].includes(extension))fail('这份稿件不支持分发。');
  const tag='work-'+work.id;
  const name='sealchat-'+work.file.sha256.slice(0,16)+'.'+extension;
  return {tag,name,url:`https://github.com/${repo}/releases/download/${tag}/${name}`};
}
export function releaseNotes(work){
  const metadata={schema:'sealchat-v1',series:work.series||work.id,edition:work.edition||1,
    group:work.group,title:work.name,author:work.author,version:work.version||'',info:work.info||''};
  const ext=work.file.filename.split('.').pop().toLowerCase();
  if(({json:'themes',htm:'cards',html:'cards',txt:'extras'})[ext]!==work.group||
    !metadata.title||!metadata.author)fail('请核对分发信息。');
  const source=JSON.stringify(metadata).replace(/[`@<>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  return 'SHA-256 '+work.file.sha256+'\n\n```json\n'+source+'\n```';
}
export function releaseTitle(work){
  // 标题供访客阅读。定位和校验仍使用原有标签、附件名与摘要。
  const labels={themes:'主题',cards:'人物卡',extras:'其他创作',theater:'小剧场'};
  const text=value=>typeof value==='string'?value.trim().replace(/\s+/gu,' ')
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gu,'')
    .replaceAll('@','＠').replaceAll('<','＜').replaceAll('>','＞'):'';
  const name=text(work.name),version=text(work.version);
  if(!Object.hasOwn(labels,work.group)||!name)fail('请核对发布标题。');
  return '【'+labels[work.group]+'】'+[name,version].filter(Boolean).join(' · ');
}
export async function distribute(work,data,{enabled,token,confirm,stillLive,send=fetch}={}){
  if(enabled!=='release-enabled'||!token||!work.allowMirror||work.state!=='live'||work.report||
    confirm!==work.file.sha256||data.byteLength!==work.file.size||digest(data)!==confirm)fail('请核对文件、授权、审核状态及分发配置。');
  const {tag,name,url}=assetFor(work),notes=releaseNotes(work),title=releaseTitle(work);
  // 已发布的旧版允许按原规则核对。旧草稿在发布时一并换上新标题。
  const previous=work.firstEdition?[work.name,work.version].filter(Boolean).join(' · '):tag;
  const check=async()=>{if(!await stillLive())fail('作品已变动，同步已停止。请核对仓库草稿。');};
  const request=async(method,path,body,missing=false)=>{
    const upload=method==='BINARY';
    const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','User-Agent':'SealChat-Workshop'};
    if(body) headers['Content-Type']=upload?'application/octet-stream':'application/json';
    const res=await send('https://'+(upload?'uploads':'api')+'.github.com/repos/'+repo+path,{
      method:upload?'POST':method,redirect:'manual',headers,signal:AbortSignal.timeout(12000),
      body:upload?body:body?JSON.stringify(body):undefined
    });
    if(missing&&res.status===404)return null;
    if(!res.ok)fail('仓库未确认同步结果，请检查对应版本和草稿。');
    return res.json();
  };
  function validate(release,published,expectedTitle=title){
    if(release?.tag_name!==tag||!Number.isSafeInteger(release.id)||release.draft!==!published||
      release.prerelease||release.body?.replaceAll('\r\n','\n')!==notes||release.name!==expectedTitle||release.assets?.length!==1)fail('仓库版本不符，已停止。');
    const [asset]=release.assets;
    // GitHub 在标签创建前用临时路径。仅草稿接受同仓库、同文件名的特定形式。
    const route=asset.browser_download_url;
    const temporary=!published&&typeof route==='string'&&route.replace(/\/untagged-[a-f0-9]{20}\//,'/'+tag+'/')===url;
    if(asset.state!=='uploaded'||asset.name!==name||asset.size!==data.byteLength||
      asset.digest!=='sha256:'+confirm||(route!==url&&!temporary))fail('分发文件校验未通过。');
  }
  let existing=await request('GET','/releases/tags/'+tag,null,true);
  // 标签查询不一定返回未公开的草稿。按授权账号可见的列表查找可恢复的版本。
  if(!existing){
    for(let page=1; ; page++){
      const entries=await request('GET','/releases?per_page=100&page='+page);
      if(!Array.isArray(entries))fail('无法核对草稿。');
      const found=entries.filter(r=>r.tag_name===tag);
      if(found.length>1)fail('请先核对重复的仓库版本。');
      if(found.length){existing=found[0];break;}
      if(entries.length<100)break;
      if(page>=10)fail('请先在仓库核对历史草稿。');
    }
  }
  const expected=existing?.name===previous?previous:title;
  if(existing&&!existing.draft){validate(existing,true,expected);await check();return url;}
  if(!existing)await check();
  const draft=existing||await request('POST','/releases',{tag_name:tag,target_commitish:'main',name:title,draft:true,
    body:notes});
  if(draft.tag_name!==tag||!Number.isSafeInteger(draft.id)||draft.draft!==true||draft.prerelease||draft.body?.replaceAll('\r\n','\n')!==notes||
    draft.name!==expected||!Array.isArray(draft.assets))fail('请先核对仓库草稿。');
  const path='/releases/'+draft.id;
  if(!draft.assets.length){
    await check();
    await request('BINARY',path+'/assets?name='+name,data);
  }
  const result=await request('GET',path);
  validate(result,false,expected);
  if(result.body!==draft.body||result.name!==draft.name) fail('仓库草稿内容已变化。');
  await check();
  validate(await request('PATCH',path,{name:title,draft:false,make_latest:'false'}),true);
  return url;
}

// 工坊只发这一版的公开字段。附件取自固定站点，文件名仅由摘要和类型生成。
const site='https://sealchat-themes.mokoina.workers.dev';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const suffixes={themes:['json'],cards:['html','htm'],extras:['txt']};
export function manifest(w){
  const {id,name,author,group}=w;
  const row={id,name,author,group,series:w.series||id,edition:w.edition||1,version:w.version||'',info:w.info||'',
    sha256:w.file.sha256,size:w.file.size,ext:w.file.filename.split('.').pop().toLowerCase()};
  validate(row);
  return row;
}
function validate(r){
  const limits={name:64,author:36,version:40,info:80};
  if(!r||typeof r!=='object'||Object.keys(r).length!==11||
    !uuid.test(r.id)||!uuid.test(r.series)||!Number.isSafeInteger(r.edition)||r.edition<1||
    !Object.hasOwn(suffixes,r.group)||!suffixes[r.group].includes(r.ext)||
    !/^[a-f0-9]{64}$/.test(r.sha256)||!Number.isSafeInteger(r.size)||r.size<=0||r.size>2*1024*1024||
    Object.entries(limits).some(([k,n])=>typeof r[k]!=='string'||r[k].length>n||/[\0-\x1f\u202a-\u202e\u2066-\u2069]/.test(r[k]))||
    !r.name.trim()||!r.author.trim())fail('分发资料格式无效。');
}
async function identity(env,send){
  const target=new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if(target.protocol!=='https:'||!env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)fail('缺少任务身份。');
  target.searchParams.set('audience',site+'/distribution');
  const res=await send(target,{headers:{Authorization:'Bearer '+env.ACTIONS_ID_TOKEN_REQUEST_TOKEN},
    redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok)fail('任务身份申请失败。');
  const {value}=await res.json();
  if(typeof value!=='string'||!value)fail('未获得任务身份。');
  return value;
}
// 仓库令牌只传入固定 GitHub API。作品和返回内容不写到日志、文件或命令行。
export async function run(env=process.env,send=fetch,{verifyOnly=false}={}) {
  if(env.GITHUB_REPOSITORY!==repo||env.GITHUB_REF!=='refs/heads/main'||!env.GH_TOKEN||
     !['schedule','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME))fail('任务环境不符。');
  let ticket;
  try{ticket=await identity(env,send);}catch{fail('oidc-request');}
  const call=async payload=>{
    const r=await send(site+'/distribution',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+ticket},body:JSON.stringify(payload)});
    if(!r.ok){
      // 只诊断固定的服务状态。绝不输出令牌、原始声明、地址参数、作品名或响应正文。
      if(r.status===403){
        let claims;
        try{claims=JSON.parse(Buffer.from(ticket.split('.')[1],'base64url').toString());}catch{fail('oidc-format');}
        const expected={iss:'https://token.actions.githubusercontent.com',aud:site+'/distribution',
          repository:repo,repository_id:'1508029362',repository_owner_id:'78882804',repository_visibility:'public',
          event_name:env.GITHUB_EVENT_NAME,ref:'refs/heads/main',ref_type:'branch',runner_environment:'github-hosted',
          workflow_ref:repo+'/.github/workflows/distribute.yml@refs/heads/main'};
        const field=Object.keys(expected).find(k=>claims[k]!==expected[k]);
        if(field)fail('oidc-field-'+field);
        if(claims.job_workflow_ref&&claims.job_workflow_ref!==expected.workflow_ref)fail('oidc-reusable');
        if(claims.exp-claims.iat>1200||claims.exp*1000<=Date.now())fail('oidc-time');
      }
      fail('workshop-http-'+r.status);
    }
    return r.json();
  };
  const jobs=(await call({action:'list'})).jobs;
  if(!Array.isArray(jobs)||jobs.length>4)fail('清单格式异常。');
  if(verifyOnly)return {pending:jobs.length,failed:0,published:0};
  let published=0,failed=0;
  for(const {work:r,request} of jobs){
    validate(r);
    if(!uuid.test(request))fail('缺少审核编号。');
    const update=action=>call({action,id:r.id,request,sha256:r.sha256});
    const stillLive=async()=> (await update('check')).ok===true;
    try {
      if(!await stillLive())continue;
      const res=await send(site+'/guest/community/file/'+r.id,{redirect:'error',signal:AbortSignal.timeout(18000)});
      if(res.status!==200||res.headers.get('content-type')!=='application/octet-stream')fail('原件无法下载。');
      const bytes=Buffer.from(await res.arrayBuffer());
      const work={id:r.id,series:r.series,edition:r.edition,group:r.group,name:r.name,author:r.author,
        version:r.version,info:r.info,community:true,allowMirror:true,state:'live',
        file:{filename:'work.'+r.ext,sha256:r.sha256,size:r.size}};
      await distribute(work,bytes,{enabled:'release-enabled',token:env.GH_TOKEN,confirm:r.sha256,send,stillLive});
      if(!(await update('done')).ok)fail('站内状态已变化。');
      published++;
    }catch{
      failed++;
      await update('failed').catch(()=>{});
    }
  }
  return {published,failed};
}
