// Current Affairs PDFs, served by netlify/functions/pdfs.mjs. The SSC_/RRB_ filename prefix decides the category.
let pdfs=[],pdfFilter='all';
const pdfList=document.querySelector('#pdflist');
const pdfTitle=file=>file.replace(/^(SSC|RRB)_/,'').replace(/\.pdf$/,'').replace(/_/g,' ');
const pdfSize=bytes=>bytes<1048576?Math.max(1,Math.round(bytes/1024))+' KB':(bytes/1048576).toFixed(1)+' MB';
function renderPdfs(){const list=pdfs.filter(p=>pdfFilter==='all'||p.file.startsWith(pdfFilter.toUpperCase()+'_'));pdfList.innerHTML=list.map(p=>`<div class="resource"><b>${pdfTitle(p.file)}</b><div class="pdfmeta"><span class="tag">${p.file.slice(0,3)}</span>${pdfSize(p.size)}</div><a href="/pdfs/${encodeURIComponent(p.file)}" download>Download PDF ↓</a></div>`).join('')||'<div class="empty">No PDFs available here yet.</div>'}
document.querySelectorAll('#current-affairs .tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('#current-affairs .tab').forEach(x=>x.classList.remove('active'));b.classList.add('active');pdfFilter=b.dataset.filter;renderPdfs()}));
fetch('/api/pdfs').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(list=>{pdfs=list;renderPdfs()}).catch(()=>{pdfList.innerHTML='<div class="empty">PDFs could not be loaded. Please try again later.</div>'});
