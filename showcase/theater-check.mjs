// 仅在本机按需读取分片。不开外部链接、不解包到磁盘、不运行脚本。
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import yauzl from 'yauzl';
const MiB=1048576,pieceSize=8*MiB;

export class PackageProblem extends Error {}
const check=(ok,text)=>{if(!ok)throw new PackageProblem(text);};
class Parts extends yauzl.RandomAccessReader {
  constructor(read){super();this.load=read;}
  async *range(lo,hi) {
    for(let p=lo;p<hi;) {
      const index=Math.floor(p/pieceSize);
      if(this.index!==index) {
        const raw=await this.load(index);
        if(!raw)throw Object.assign(Error('缺少分片'),{code:'ENOENT'});
        this.raw=Buffer.from(raw);this.index=index;
      }
      const part=this.raw.subarray(p%pieceSize,p%pieceSize+hi-p);
      check(part.length,'文件不完整。');
      yield part;p+=part.length;
    }
  }
  _readStreamForRange(lo,hi) {return Readable.from(this.range(lo,hi),{objectMode:false});}
}

const paths={theater:'stage/document.json',effects:'effects/document.json'};
const object=x=>x && typeof x==='object' && !Array.isArray(x);
function parse(body,warnings){
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(body);
  const root=JSON.parse(raw);
  // 检查解析后的键值，覆盖 JSON 转义、数组中的对象及常用命名方式。报告不带原值。
  function visit(value,depth){
    check(depth<=96,'文档层级过深，请分开导出。');
    if(!value || typeof value!=='object')return;
    for(const name in value){
      if(!Object.hasOwn(value,name))continue;
      const child=value[name];
      if(child==null || child==='')continue;
      const key=name.toLowerCase().replace(/[-_]/g,'');
      if(/^(sourceworldid|sourceworldname|sourceinputchannelid|ownerid|userid)$/.test(key))
        warnings.add('包含来源世界、频道或成员标识，请核对隐私');
      if(/^(script|javascript|js)$/.test(key) || (typeof child==='string' && /https?:|<script|<iframe/i.test(child)))
        warnings.add('含外部链接或嵌入内容，需人工复核');
      check(!/^(accesstoken|refreshtoken|authtoken|password|privatekey|apikey)$/.test(key),
        '包内疑似含有私人凭据，请移除后重新导出。');
      if(typeof child==='object')visit(child,depth+1);
    }
  }
  visit(root,0);
  return root;
}

function verifyContents(m,doc,entries,kind){
  check(object(m)&&m.schemaVersion===1&&Number.isInteger(m.packageVersion)&&m.packageVersion>=1&&
    m.packageVersion<=5,'找不到受支持的豹聊小剧场清单。');
  check((m.packageKind||(m.packageVersion===1&&'theater'))===kind,'包类型和所选类型不符，请核对舞台包或特效包。');
  check(object(doc)&&m.document?.path===paths[kind],'缺少对应的舞台或特效文档。');
  const declared=new Set(['manifest.json']);
  const list=v=>{
    check(v==null||Array.isArray(v)&&v.every(object),'清单附件列表无效。');
    return v||[];
  };
  function add(file){
    check(object(file)&&typeof file.path==='string'&&!declared.has(file.path),'清单附件路径缺失或重复。');
    const e=entries.get(file.path.normalize('NFC').toLowerCase());
    check(e?.sha&&e.name===file.path&&Number.isSafeInteger(file.size)&&file.size===e.length,'清单中的附件缺失或大小不符。');
    check(typeof file.sha256==='string'&&file.sha256.toLowerCase()===e.sha,'附件内容与清单校验值不符，请重新导出。');
    declared.add(file.path);
  }
  add(m.document);
  for(const file of [m.effectOrganizer,m.worldPresentation,m.sceneOverlayPresets])if(file!=null)add(file);
  const ids=rows=>{
    const set=new Set();
    for(const {id} of list(rows)){
      check(typeof id==='string'&&id.trim()&&!set.has(id),'清单中的资源标识缺失或重复。');
      set.add(id);
    }
    return set;
  };
  const resources=ids(m.resources),audio=ids(m.audio);
  ids(m.appearanceAssets);
  for(const r of m.resources||[]){
    add(r.original);for(const part of list(r.variants))add(part.file);
  }
  for(const r of m.audio||[])add(r.file);
  for(const r of m.appearanceAssets||[]){
    add(r.source);
    for(const part of [r.display,r.fallback])if(part!=null)add(part);
  }
  for(const e of entries.values())check(!e.sha||declared.has(e.name),'包内含未在清单声明的附件。');
  if(kind==='effects'){
    check(m.packageVersion>=2&&m.worldPresentation==null&&!m.appearanceAssets?.length&&doc.version===1&&
      Array.isArray(doc.effects)&&doc.effects.length,'特效包版本、世界资料或特效文档不适用。');
    const seen=new Set();
    for(const e of doc.effects){
      const id=e?.object?.id;
      check(['scene','persistent'].includes(e?.scope)&&e.object?.kind==='effect'&&typeof id==='string'&&id.trim()&&
        !seen.has(id),'请检查特效的作用范围、类型和标识。');
      seen.add(id);
    }
    function refs(v){
      if(!v||typeof v!=='object')return;
      for(const [key,value] of Object.entries(v)){
        if((key==='resourceId'||key==='assetId')&&value)
          check((key==='assetId'?audio:resources).has(value),'特效引用了未打包的资源。');
        refs(value);
      }
    }
    refs(doc);
  }else{
    check(object(doc.scenes)&&[doc.persistentObjects,doc.characters,doc.resources].every(v=>v==null||object(v)),
      '舞台文档缺少场景或对象格式不符。');
    const objects=items=>{
      check(items==null||object(items),'舞台对象集合无效。');
      for(const v of Object.values(items||{})){
        check(object(v),'舞台对象无效。');
        check(m.packageVersion>=5||(!v.coordinateSpace&&v.viewportX==null&&v.viewportY==null),
          '含视口坐标的舞台需第 5 版包，请使用豹聊重新导出。');
      }
    };
    for(const s of Object.values(doc.scenes)){check(object(s),'舞台场景无效。');objects(s.objects);}
    objects(doc.persistentObjects);objects(doc.characters);
  }
}

export async function inspectTheater(size,read,kind) {
  check(Object.hasOwn(paths,kind),'请选择舞台包或特效包。');
  const warnings=new Set(), entries=new Map();
  let archive,manifest,document,total=0;
  try {
    archive=await yauzl.fromRandomAccessReaderPromise(new Parts(read),size,
      {strictFileNames:true,validateEntrySizes:true,autoClose:false});
    check(archive.entryCount>=2 && archive.entryCount<=10000,'请核对 ZIP 内的文件数量。');
    for await(const entry of archive.eachEntry()) {
      const name=entry.fileName;
      const canonical=name.normalize('NFC').toLowerCase();
      check(name.length<=512 && !/[\\:\x00-\x1f]/.test(name) &&
        !name.replace(/\/$/,'').split('/').some(x=>!x || /[. ]$/.test(x)) &&
        !entries.has(canonical),'文件路径无效或重名，请重新导出。');
      check(!entry.isEncrypted() && [0,8].includes(entry.compressionMethod),'请使用未加密的普通 ZIP 文件。');
      const type=(entry.externalFileAttributes>>>16)&0xf000;
      check([0,0x4000,0x8000].includes(type) && !/\.(?:exe|com|bat|cmd|ps1|lnk|scr|msi|vbs|hta|zip|rar|7z)$/i.test(name),'请移除链接、程序或嵌套压缩包。');
      const length=entry.uncompressedSize;
      total+=length;
      check(Number.isSafeInteger(total)&&total<=512*MiB,'解压后超过试投上限 512 MiB。');
      const record={name,length};
      entries.set(canonical,record);
      if(name.endsWith('/')){check(!length,'目录条目异常。');continue;}
      const json=canonical.endsWith('.json');
      if(json)check(length<=16*MiB,'单份场景或清单过大，请分开导出。');
      let crc=0,seen=0;
      const pieces=[],hash=createHash('sha256');
      for await(const data of await archive.openReadStreamPromise(entry)) {
        seen+=data.length;
        check(seen<=length,'文件体积异常。');
        crc=crc32(data,crc);hash.update(data);
        if(json)pieces.push(data);
      }
      check(seen===length && crc===entry.crc32,'包内文件不完整，请重新导出。');
      record.sha=hash.digest('hex');
      if(json){
        const value=parse(Buffer.concat(pieces),warnings);
        if(name==='manifest.json')manifest=value;
        if(name===paths[kind])document=value;
      }
    }
    verifyContents(manifest,document,entries,kind);
    return {files:entries.size,expanded:total,version:manifest.packageVersion,warnings:[...warnings]};
  } catch(error) {
    if(error instanceof PackageProblem)throw error;
    // 存储故障不是无效稿件，保留已到达的分片。
    if(error.code && /^E[A-Z]+$/.test(error.code))throw error;
    throw new PackageProblem('无法读取 ZIP 或包内文档，请使用完整的豹聊导出包。');
  } finally {archive?.close();}
}
