/* Lightweight text/EPUB reader. EPUB content is rendered as text, never as
   executable HTML. PDF uses the browser's original document viewer. */
(() => {
  'use strict';
  const decoder=new TextDecoder('utf-8');
  const limit=50*1024*1024;
  const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
  function crc(bytes){let value=0xffffffff;for(const byte of bytes)value=crcTable[(value^byte)&255]^(value>>>8);return (value^0xffffffff)>>>0;}
  async function zip(blob){
    const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer),files=new Map();let end=-1;
    for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
    if(end<0)throw Error('EPUB 压缩目录不完整。');
    const count=view.getUint16(end+10,true);let cursor=view.getUint32(end+16,true),total=0;
    if(count>4096||view.getUint16(end+4,true)!==0||view.getUint16(end+6,true)!==0)throw Error('不支持此 EPUB 压缩结构。');
    for(let i=0;i<count;i++){
      if(cursor+46>bytes.length||view.getUint32(cursor,true)!==0x02014b50)throw Error('EPUB 目录损坏。');
      const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),checksum=view.getUint32(cursor+16,true),packed=view.getUint32(cursor+20,true),size=view.getUint32(cursor+24,true),length=view.getUint16(cursor+28,true),extra=view.getUint16(cursor+30,true),comment=view.getUint16(cursor+32,true),offset=view.getUint32(cursor+42,true);
      const name=decoder.decode(bytes.subarray(cursor+46,cursor+46+length));cursor+=46+length+extra+comment;total+=size;
      if(flags&1||![0,8].includes(method)||total>limit||size>limit||name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||files.has(name))throw Error('EPUB 包含加密、不安全或过大的内容。');
      files.set(name,{method,checksum,packed,size,offset});
    }
    return {async read(name){
      const item=files.get(name);if(!item||item.offset+30>bytes.length||view.getUint32(item.offset,true)!==0x04034b50)throw Error('EPUB 缺少章节：'+name);
      const start=item.offset+30+view.getUint16(item.offset+26,true)+view.getUint16(item.offset+28,true);
      if(start+item.packed>bytes.length)throw Error('EPUB 章节不完整。');
      const packed=bytes.subarray(start,start+item.packed);let output=packed;
      if(item.method===8){
        const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')),reader=stream.getReader(),chunks=[];let size=0;
        try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>item.size||size>limit){await reader.cancel();throw Error('EPUB 解压内容超出声明大小。');}chunks.push(next.value);}}finally{reader.releaseLock();}
        output=new Uint8Array(size);let index=0;for(const chunk of chunks){output.set(chunk,index);index+=chunk.length;}
      }
      if(output.length!==item.size||crc(output)!==item.checksum)throw Error('EPUB 章节校验失败。');
      return decoder.decode(output);
    }};
  }
  function xml(text){text=text.replace(/<!DOCTYPE\s+html(?:\s+PUBLIC\s+"[^"]*"\s+"[^"]*"|\s+SYSTEM\s+"[^"]*")?\s*>/i,'');if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('不支持包含外部实体的 EPUB。');const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw Error('EPUB 信息文件损坏。');return doc;}
  async function open(blob,extension){
    if(extension==='pdf')return {kind:'pdf'};
    if(extension==='txt'){
      const buffer=await blob.arrayBuffer();let text=decoder.decode(buffer);if((text.match(/\ufffd/g)||[]).length>3)text=new TextDecoder('gb18030').decode(buffer);
      const chapters=[];for(let i=0;i<text.length;i+=12000)chapters.push({title:'第 '+(chapters.length+1)+' 段',text:text.slice(i,i+12000)});
      if(!chapters.length)throw Error('文本文件为空。');return {kind:'text',chapters,chapter:async i=>chapters[i].text};
    }
    const archive=await zip(blob),container=xml(await archive.read('META-INF/container.xml'));
    const packagePath=container.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');if(!packagePath)throw Error('EPUB 缺少阅读目录。');
    const opf=xml(await archive.read(packagePath)),base=new URL(packagePath,'https://epub.invalid/'),manifest=new Map();
    for(const item of opf.getElementsByTagName('item')){const href=item.getAttribute('href')||'';const resolved=new URL(href,base);if(resolved.origin!=='https://epub.invalid'||!['application/xhtml+xml','text/html'].includes(item.getAttribute('media-type')))continue;manifest.set(item.getAttribute('id'),decodeURIComponent(resolved.pathname.slice(1)));}
    const chapters=Array.from(opf.getElementsByTagName('itemref')).map(ref=>manifest.get(ref.getAttribute('idref'))).filter(Boolean).map((path,i)=>({path,title:'第 '+(i+1)+' 章'}));
    if(!chapters.length)throw Error('EPUB 没有可读取的文本章节；加密书籍暂不支持。');
    return {kind:'text',title:opf.getElementsByTagNameNS('*','title')[0]?.textContent,chapters,async chapter(i){
      const html=await archive.read(chapters[i].path),doc=xml(html.replace(/<!DOCTYPE\s+html\s*>/i,''));
      doc.querySelectorAll('script,style,iframe,object,embed,svg,form,link,meta').forEach(node=>node.remove());
      const body=doc.getElementsByTagNameNS('*','body')[0]||doc.documentElement;
      const blocks=Array.from(body.querySelectorAll('h1,h2,h3,h4,p,li,pre,blockquote')).map(node=>node.textContent.trim()).filter(Boolean);
      return blocks.length?blocks.join('\n\n'):body.textContent.trim();
    }};
  }
  window.ZhiliaoLibraryFormats={open,limit,async describe(file){
    const extension=file.name.split('.').pop().toLowerCase();if(!['pdf','epub','txt'].includes(extension))throw Error('请选择 PDF、EPUB 或 TXT 文件。');
    if(!file.size||file.size>limit)throw Error('请选择非空且不超过 50 MB 的文件。');
    if(extension==='pdf'&&!decoder.decode(new Uint8Array(await file.slice(0,1024).arrayBuffer())).includes('%PDF-'))throw Error('这个文件不是有效的 PDF。');
    const content=await open(file,extension);
    const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer()),id=Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,'0')).join('');
    return {id,extension,title:String(content.title||file.name.replace(/\.[^.]+$/,'')).trim().slice(0,180)};
  }};
})();
