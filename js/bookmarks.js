function showStatus(msg,error=false){$("status").textContent=msg;$("status").classList.remove("hidden","error");if(error)$("status").classList.add("error")}

function bookmarkEntries(){
 return Object.entries(state.bookmarks||{}).filter(([,saved])=>saved&&saved.article);
}

function renderBookmarkTools(entries){
 const tools=$("bookmarkTools");
 tools.classList.remove("hidden");
 const select=$("bookmarkTagFilter"), currentTag=select.value;
 const tags=new Map();
 entries.forEach(([,saved])=>(saved.tags||[]).forEach(tag=>{
  const clean=String(tag).trim();
  if(clean&&!tags.has(clean.toLocaleLowerCase()))tags.set(clean.toLocaleLowerCase(),clean);
 }));
 select.innerHTML='<option value="">All tags</option>'+[...tags.entries()].sort((a,b)=>a[1].localeCompare(b[1])).map(([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`).join("");
 select.value=tags.has(currentTag)?currentTag:"";
 $("bookmarkSearch").oninput=()=>{currentPage=1;renderBookmarks()};
 select.onchange=()=>{currentPage=1;renderBookmarks()};
 $("clearBookmarkFilters").onclick=()=>{
  $("bookmarkSearch").value="";
  select.value="";
  currentPage=1;
  renderBookmarks();
 };
 $("refreshBookmarkOA").onclick=refreshBookmarkOpenAccess;
}

function accessBadge(article){
 if(article?.isOpenAccess===true)return '<span class="access-badge open" title="Open-access article">🔓 Open access</span>';
 if(article?.isOpenAccess===false)return '<span class="access-badge closed" title="Not identified as open access">🔒 Not open access</span>';
 return '<span class="access-badge unknown" title="Open-access status unavailable">Access status unknown</span>';
}

async function refreshBookmarkOpenAccess(){
 const button=$("refreshBookmarkOA");
 const unknownEntries=bookmarkEntries().filter(([,saved])=>saved.article.isOpenAccess!==true&&saved.article.isOpenAccess!==false);
 if(!unknownEntries.length){showStatus("All bookmarked articles already have a known open-access status.");return;}
 const records=unknownEntries.map(([,saved])=>saved.article);
 button.disabled=true;
 button.textContent="Refreshing…";
 showStatus(`Checking open-access status for ${records.length} bookmarked article${records.length===1?"":"s"}…`);
 try{
  const result=await enrichOpenAccess(records);
  persist();
  const stillUnknown=records.filter(article=>article.isOpenAccess!==true&&article.isOpenAccess!==false).length;
  let message=`Open-access status refreshed for ${result.matched} of ${result.total} bookmarked article${result.total===1?"":"s"}.`;
  if(stillUnknown)message+=` ${stillUnknown} remain Unknown because Europe PMC had no matching record or a request failed.`;
  if(result.failedBatches)message+=` ${result.failedBatches} batch request${result.failedBatches===1?"":"s"} failed.`;
  showStatus(message,result.matched===0&&result.failedBatches>0);
 }catch(error){
  console.error("Could not refresh bookmarked open-access status:",error);
  showStatus("Could not refresh open-access status. Please try again later.",true);
 }finally{
  button.disabled=false;
  button.textContent="Refresh OA status";
  if(view==="bookmarks")renderBookmarks();
 }
}

function renderBookmarks(){
 const entries=bookmarkEntries();
 renderBookmarkTools(entries);
 const query=$("bookmarkSearch").value.trim().toLocaleLowerCase();
 const selectedTag=$("bookmarkTagFilter").value;
 const filtered=entries.filter(([id,saved])=>{
  const a=saved.article,tags=saved.tags||[];
  const haystack=[id,a.title,a.authors,a.journal,a.abstract,a.category,a.date,saved.note,...tags].join(" ").toLocaleLowerCase();
  const tagMatch=!selectedTag||tags.some(tag=>String(tag).trim().toLocaleLowerCase()===selectedTag);
  return (!query||haystack.includes(query))&&tagMatch;
 });
 currentPage=Math.min(currentPage,Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)));
 const pageItems=filtered.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE);
 $("resultSummary").textContent=filtered.length===entries.length
  ? `${entries.length} saved article${entries.length===1?"":"s"}`
  : `${filtered.length} of ${entries.length} saved articles`;
 $("updatedAt").textContent="";
 $("results").innerHTML=pageItems.length?pageItems.map(([id,saved])=>{
  const a=saved.article,tags=saved.tags||[];
  return `<article class="article"><div class="row"><span class="tag">${esc(a.category||"")}</span><span class="meta">PMID ${esc(id)}</span></div>
   <h3><a href="${esc(a.url||`https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(id)}/`)}" target="_blank" rel="noopener">${esc(a.title||"Untitled article")}</a></h3>
   <div class="meta">${esc(a.authors||"Authors not listed")} · <b>${esc(a.journal||"Journal not listed")}</b> · ${esc(a.date||"")}</div>
   <div>${(a.pubtypes||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}${accessBadge(a)}</div>
   ${tags.length?`<div class="taglist">${tags.map(t=>`<span class="tag">#${esc(t)}</span>`).join("")}</div>`:""}
   ${saved.note?`<p class="tiny"><b>Note:</b> ${esc(saved.note)}</p>`:""}
   <div class="article-actions"><button data-abstract="${esc(id)}" data-abstract-source="bookmark">▤ Abstract</button><button data-unbookmark="${esc(id)}">★ Remove bookmark</button><button data-tag="${esc(id)}">✎ Edit tags & note</button><button data-pubmed="${esc(id)}">PubMed ↗</button>${a.doi?`<button data-doi="${esc(a.doi)}">DOI ↗</button>`:""}</div></article>`;
 }).join(""):(entries.length?`<div class="panel empty"><div style="font-size:30px">⌕</div><b>No matching bookmarks</b><p class="tiny">Try another search term or choose a different tag.</p></div>`:`<div class="panel empty"><div style="font-size:30px">▣</div><b>No bookmarks yet</b><p class="tiny">Save an article from a search result using the ☆ Bookmark / tag button. It will appear here.</p></div>`);
 $("results").insertAdjacentHTML("beforeend",paginationMarkup(filtered.length));
 bindPagination();
 document.querySelectorAll("[data-unbookmark]").forEach(button=>button.onclick=()=>{
  delete state.bookmarks[button.dataset.unbookmark];
  persist();
  renderBookmarks();
 });
 document.querySelectorAll("[data-tag]").forEach(button=>button.onclick=()=>openTag(button.dataset.tag));
 document.querySelectorAll("[data-doi]").forEach(button=>button.onclick=()=>window.open("https://doi.org/"+encodeURIComponent(button.dataset.doi),"_blank","noopener"));
 document.querySelectorAll("[data-pubmed]").forEach(button=>button.onclick=()=>{
  const saved=state.bookmarks[button.dataset.pubmed];
  const url=saved?.article?.url||`https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(button.dataset.pubmed)}/`;
  window.open(url,"_blank","noopener");
 });
 document.querySelectorAll("[data-abstract]").forEach(button=>button.onclick=()=>showAbstract(button.dataset.abstract));
}

function renderArticles(){
 const total=articles.length;
 currentPage=Math.min(currentPage,Math.max(1,Math.ceil(total/PAGE_SIZE)));
 const pageArticles=articles.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE);
 $("results").innerHTML=pageArticles.length?pageArticles.map(a=>{
  let saved=state.bookmarks[a.id],tags=saved?.tags||[];
  return `<article class="article"><div class="row"><span class="tag">${esc(a.category||"")}</span><span class="meta">${a.citations!==undefined?esc(a.citations)+" citations · ":""}PMID ${esc(a.id)}</span></div>
  <h3><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a></h3>
  <div class="meta">${esc(a.authors||"Authors not listed")} · <b>${esc(a.journal)}</b> · ${esc(a.date)}</div>
  <div>${(a.pubtypes||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}${accessBadge(a)}</div>
  ${tags.length?`<div class="taglist">${tags.map(t=>`<span class="tag">#${esc(t)}</span>`).join("")}</div>`:""}
  <div class="article-actions"><button data-abstract="${esc(a.id)}">▤ Abstract</button><button data-save="${esc(a.id)}">${saved?"★ Bookmarked":"☆ Bookmark / tag"}</button><button data-tag="${esc(a.id)}">✎ Tags & note</button><button onclick="window.open('${esc(a.url)}','_blank')">PubMed ↗</button>${a.doi?`<button onclick="window.open('https://doi.org/${esc(a.doi)}','_blank')">DOI ↗</button>`:""}</div></article>`;
 }).join(""):`<div class="panel empty"><div style="font-size:30px">⌕</div><b>No articles to display yet</b><p class="tiny">Choose a folder, review its criteria, then select Search PubMed.</p></div>`;
 $("results").insertAdjacentHTML("beforeend",paginationMarkup(total));
 bindPagination();
 document.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>toggleBookmark(b.dataset.save));
 document.querySelectorAll("[data-tag]").forEach(b=>b.onclick=()=>openTag(b.dataset.tag));
 document.querySelectorAll("[data-abstract]").forEach(b=>b.onclick=()=>showAbstract(b.dataset.abstract));
}

function paginationMarkup(total){
 const pages=Math.ceil(total/PAGE_SIZE);
 if(pages<=1)return "";
 const first=(currentPage-1)*PAGE_SIZE+1,last=Math.min(currentPage*PAGE_SIZE,total);
 return `<nav class="pagination" data-total="${total}" aria-label="Article pages">
  <span class="tiny muted">Showing ${first}–${last} of ${total}</span>
  <div class="pagination-controls">
   <button type="button" data-page="prev" ${currentPage===1?"disabled":""}>← Previous</button>
   <span class="page-indicator">Page ${currentPage} of ${pages}</span>
   <button type="button" data-page="next" ${currentPage===pages?"disabled":""}>Next →</button>
  </div>
 </nav>`;
}
function bindPagination(){
 document.querySelectorAll("[data-page]").forEach(button=>button.onclick=()=>{
  const total=Number(button.closest(".pagination")?.dataset.total||0);
  const pages=Math.ceil(total/PAGE_SIZE);
  currentPage=Math.max(1,Math.min(pages,currentPage+(button.dataset.page==="next"?1:-1)));
  if(view==="bookmarks")renderBookmarks();else renderArticles();
  $("resultSummary").scrollIntoView({behavior:"smooth",block:"start"});
 });
}
function showAbstract(id){
 const article=articles.find(a=>String(a.id)===String(id))||state.bookmarks[id]?.article;
 if(!article)return;
 $("abstractTitle").textContent=article.title||"Abstract preview";
 $("abstractMeta").textContent=[article.authors,article.journal,article.date,`PMID ${id}`].filter(Boolean).join(" · ");
 $("abstractContent").textContent=article.abstract||"No abstract is available in the PubMed record.";
 $("abstractPubmedLink").href=article.url||`https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(id)}/`;
 const doiLink=$("abstractDoiLink");
 if(article.doi){doiLink.href="https://doi.org/"+encodeURIComponent(article.doi);doiLink.classList.remove("hidden");}
 else{doiLink.href="#";doiLink.classList.add("hidden");}
 const metadata=[article.category,...(article.pubtypes||[])].filter(Boolean);
 $("abstractMetadata").innerHTML=(metadata.length?`<div class="metadata-group"><span class="metadata-label">Article type</span>${metadata.map(value=>`<span class="tag">${esc(value)}</span>`).join("")}</div>`:"")+`<div class="metadata-group">${accessBadge(article)}</div>`;
 $("abstractDialog").showModal();
}
function toggleBookmark(id){
 let a=articles.find(x=>x.id===id)||state.bookmarks[id]?.article;if(!a)return;
 if(state.bookmarks[id])delete state.bookmarks[id];else state.bookmarks[id]={article:a,tags:[],note:""};
 persist();renderArticles();
}
function openTag(id){
 selectedArticle=articles.find(x=>x.id===id)||state.bookmarks[id]?.article;if(!selectedArticle)return;
 let saved=state.bookmarks[id]||{article:selectedArticle,tags:[],note:""};
 $("articleTags").value=saved.tags.join(", ");$("articleNote").value=saved.note||"";
 $("tagDialog").showModal();
 $("tagForm").onsubmit=e=>{if(e.submitter?.value!=="save")return;e.preventDefault();state.bookmarks[id]={article:selectedArticle,tags:$("articleTags").value.split(",").map(x=>x.trim()).filter(Boolean),note:$("articleNote").value};persist();$("tagDialog").close();if(view==="bookmarks")renderBookmarks();else renderArticles()};
}
