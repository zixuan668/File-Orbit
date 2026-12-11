const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {previewFile}=require('../src/file-preview.cjs');
test('预览只读原内容，HTML 作为文本，长文本有上限',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'orbit-preview-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'内容.html'),source='<script>alert(1)</script>中文正文';
 await fs.writeFile(file,source);
 assert.deepEqual(await previewFile(file),{kind:'text',text:source,truncated:false});
 assert.equal(await fs.readFile(file,'utf8'),source);
 await fs.writeFile(file,'a'.repeat(140*1024));
 const preview=await previewFile(file);assert.equal(preview.text.length,128*1024);assert.equal(preview.truncated,true);
});
test('图片与 PDF 有大小上限，未知格式有明确退路',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'orbit-preview-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const pdf=path.join(dir,'大文件.pdf'),unknown=path.join(dir,'报告.docx');
 await fs.writeFile(pdf,'');await fs.truncate(pdf,17*1024*1024);
 assert.equal((await previewFile(pdf)).kind,'unsupported');
 await fs.writeFile(unknown,'Office');assert.equal((await previewFile(unknown)).kind,'unsupported');
 await assert.rejects(previewFile(path.join(dir,'不存在.txt')));
 await assert.rejects(previewFile('relative.txt'));
 await assert.rejects(previewFile(dir));
});
