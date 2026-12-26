// Admin page: sends PDFs to netlify/functions/pdfs.mjs, which checks the key and every file.
const PART_BYTES=4*1024*1024,MAX_BYTES=19*1024*1024;
const keyInput=document.querySelector('#key'),fileInput=document.querySelector('#file'),message=document.querySelector('#message'),uploaded=document.querySelector('#uploaded'),button=document.querySelector('#uploadform button');
const show=(text,ok)=>{message.hidden=false;message.className=ok?'callout':'notice';message.textContent=text};
async function send(method,file,query='',body){
  const r=await fetch('/api/pdfs/'+encodeURIComponent(file)+query,{method,body,headers:{'x-admin-key':keyInput.value.trim(),'content-type':'application/pdf'}});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.message||'The server could not complete the request. Please try again.');
  return data.message;
}
async function loadUploaded(){
  try{const r=await fetch('/api/pdfs');if(!r.ok)throw new Error();const list=await r.json();uploaded.innerHTML=list.map(p=>`<div class="uploadedrow"><span>${p.file}</span><button class="close" type="button" data-file="${p.file}">Delete</button></div>`).join('')||'<p class="muted">No PDFs uploaded yet.</p>'}
  catch{uploaded.innerHTML='<p class="muted">The list could not be loaded.</p>'}
}
document.querySelector('#uploadform').addEventListener('submit',async e=>{
  e.preventDefault();
  const file=fileInput.files[0],name=file.name.replace(/\.pdf$/i,'.pdf'),parts=Math.max(1,Math.ceil(file.size/PART_BYTES));
  if(file.size>MAX_BYTES)return show('The file is larger than 19 MB.',false);
  button.disabled=true;
  try{let done;for(let i=0;i<parts;i++){show(`Uploading… ${Math.round(i/parts*100)}%`,true);done=await send('POST',name,`?part=${i}&parts=${parts}`,file.slice(i*PART_BYTES,(i+1)*PART_BYTES))}show(done,true);fileInput.value=''}
  catch(err){show(err.message,false)}
  button.disabled=false;loadUploaded();
});
uploaded.addEventListener('click',async e=>{
  const file=e.target.dataset.file;if(!file)return;
  if(!keyInput.reportValidity()||!confirm(`Delete ${file}? This cannot be undone.`))return;
  try{show(await send('DELETE',file),true)}catch(err){show(err.message,false)}
  loadUploaded();
});
loadUploaded();
