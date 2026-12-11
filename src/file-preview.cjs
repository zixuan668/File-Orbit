const fs=require('node:fs/promises');
const path=require('node:path');
const imageTypes={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.bmp':'image/bmp'};
const textTypes=new Set(['.txt','.md','.csv','.tsv','.json','.xml','.log','.py','.js','.ts','.css','.html','.r','.sql','.yaml','.yml']);
async function previewFile(filename){
 if(typeof filename!=='string'||!path.isAbsolute(filename))throw new Error('文件路径无效');
 const ext=path.extname(filename).toLowerCase();
 const file=await fs.open(filename,'r');
 try{
  const stat=await file.stat();if(!stat.isFile())throw new Error('请选择文件');
  const kind=imageTypes[ext]?'image':ext==='.pdf'?'pdf':textTypes.has(ext)?'text':null;
  if(!kind)return {kind:'unsupported',message:'此格式请用系统程序打开'};
  const limit=kind==='text'?128*1024:16*1024*1024;
  if(kind!=='text'&&stat.size>limit)return {kind:'unsupported',message:'文件超过 16 MB，请用系统程序打开'};
  const buffer=Buffer.alloc(Math.min(stat.size,limit));const {bytesRead}=await file.read(buffer,0,buffer.length,0);const data=buffer.subarray(0,bytesRead);
  if(kind==='text')return {kind,text:data.toString('utf8'),truncated:stat.size>limit};
  return {kind,mime:imageTypes[ext]||'application/pdf',data:data.toString('base64')};
 }finally{await file.close();}
}
module.exports={previewFile};
