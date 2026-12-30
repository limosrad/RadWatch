$("addFolder").onclick=()=>openFolder(false);$("editFolder").onclick=()=>openFolder(true);$("deleteFolder").onclick=deleteCurrentFolder;
$("dateRange").onchange=()=>{let c=$("dateRange").value==="custom";$("dateFrom").disabled=$("dateTo").disabled=!c};
$("saveCriteria").onclick=()=>{
 captureCriteria();
 const folder=current();
 if(folder?.kind==="default"){
  state.folderCriteriaDefaults=state.folderCriteriaDefaults||{};
  state.folderCriteriaDefaults[folder.id]=folderCriteria(folder);
 }
 if(folder)rememberOpeningFolderCriteria(folder);
 persist();
 showStatus("Folder criteria saved as this folder's default.");
};
$("resetCriteria").onclick=()=>{
 const folder=current();
 const openingCriteria=folder&&openingFolderCriteria[folder.id];
 if(!folder||!openingCriteria)return;
 Object.assign(folder,folderCriteria({...folder,...openingCriteria}));
 persist();
 renderCriteria();
 showStatus("Search criteria reset to this folder's opening or last-saved settings.");
};
$("searchBtn").onclick=search;
$("toggleCriteria").onclick=()=>{$("criteriaBody").classList.toggle("hidden");$("toggleCriteria").textContent=$("criteriaBody").classList.contains("hidden")?"Show":"Hide"};
$("bookmarksView").onclick=()=>{view="bookmarks";currentPage=1;render()};
$("allView").onclick=()=>{view="all";currentPage=1;render()};
$("exportData").onclick=()=>{let blob=new Blob([JSON.stringify({schemaVersion:1,folders:state.folders,bookmarks:state.bookmarks,customJournals:state.customJournals||[],folderCriteriaDefaults:state.folderCriteriaDefaults||{},openAccessLookup:state.openAccessLookup===true,excludePaidArticles:state.excludePaidArticles===true},null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="radwatch-preferences.json";a.click();URL.revokeObjectURL(a.href)};
$("importData").onclick=()=>$("importFile").click();
$("restoreDefaults").onclick=async()=>{
 if(!confirm("Restore the original default folders? Your user-created folders and all bookmarks will be preserved."))return;
 try{await restoreDefaultFolders()}catch(error){showStatus("Could not load default preferences.json.",true);console.error(error)}
};
$("resetAll").onclick=async()=>{
 if(!confirm("Completely reset RadWatch? This will delete all user-created folders and bookmarks from this browser. This cannot be undone unless you have exported a backup."))return;
 try{await resetAllPreferences()}catch(error){showStatus("Could not load default preferences.json.",true);console.error(error)}
};
$("importFile").onchange=async e=>{
 const file=e.target.files[0];
 if(!file)return;
 try{
  const imported=normalizePreferences(JSON.parse(await file.text()));
  const defaults=await loadDefaultPreferences();
  const defaultNames=new Set(defaults.folders.map(folder=>folder.name.toLowerCase()));
  imported.folders.forEach(folder=>{
   if(folder.id.startsWith("default-")||defaultNames.has(folder.name.toLowerCase()))folder.kind="default";
  });
  state=imported;
  rememberAllOpeningFolderCriteria();
  active=state.folders[0]?.id||null;
  view="folder";
  persist();
  render();
  showStatus("Preferences imported.");
 }catch(x){showStatus("That preferences file is not valid.",true)}
 e.target.value="";
};

function syncOpenAccessControls(){
 $("openAccessLookup").checked=state.openAccessLookup===true;
 $("excludePaidArticles").checked=state.excludePaidArticles===true;
 $("excludePaidArticles").disabled=state.openAccessLookup!==true;
}

$("openAccessLookup").addEventListener("change",()=>{
 state.openAccessLookup=$("openAccessLookup").checked;
 syncOpenAccessControls();
 persist();
 showStatus(state.openAccessLookup
   ? "Open-access lookup enabled. Searches may take considerably longer."
   : "Open-access lookup disabled. Exclude paid articles is unavailable until the lookup is enabled.");
});

$("excludePaidArticles").addEventListener("change",()=>{
 state.excludePaidArticles=$("excludePaidArticles").checked;
 persist();
 showStatus(state.excludePaidArticles
   ? "Known paid articles will be excluded; articles with unknown access status will remain visible."
   : "Paid-article exclusion disabled.");
});

(async()=>{
 await initializeState();
 syncOpenAccessControls();
 render();
})();

// Folder manager controls.
$("manageFolders").onclick = openFolderManager;
$("closeFolderManager").onclick = () => $("folderManagerDialog").close();
$("managerAddFolder").onclick = addManagedFolder;
$("managerSaveFolder").onclick = saveManagedFolder;
$("managerDeleteFolder").onclick = deleteManagedFolder;
$("managerDateRange").onchange = () => {
  const custom = $("managerDateRange").value === "custom";
  $("managerDateFrom").disabled = $("managerDateTo").disabled = !custom;
};
$("managerTypesAll").onclick = () => document.querySelectorAll('input[name="managerArticleType"]').forEach(input => input.checked = true);
$("managerTypesNone").onclick = () => document.querySelectorAll('input[name="managerArticleType"]').forEach(input => input.checked = false);
$("managerJournalsAll").onclick = () => document.querySelectorAll('input[name="managerJournal"]').forEach(input => input.checked = true);
$("managerJournalsNone").onclick = () => document.querySelectorAll('input[name="managerJournal"]').forEach(input => input.checked = false);


// Custom journal catalogue controls.
let editingCustomJournalIssn = null;
function renderJournalCatalogue(){
 const query=($("journalCatalogueSearch").value||"").trim().toLowerCase();
 const builtins=JOURNALS.map(j=>({...j,kind:"default"}));
 const customs=state.customJournals||[];
 const journals=[...builtins,...customs].filter(j=>!query||j.name.toLowerCase().includes(query)||j.issn.toLowerCase().includes(query)).sort((a,b)=>a.name.localeCompare(b.name));
 $("journalCount").textContent=`${builtins.length+customs.length} total · ${customs.length} custom`;
 $("journalCatalogueList").innerHTML=journals.map(j=>`<div class="journal-catalogue-item"><div><strong>${esc(j.name)}</strong><div class="tiny muted">${esc(j.issn)} · ${j.kind==="custom"?"Custom":"Built-in"}</div></div>${j.kind==="custom"?`<div class="journal-item-actions"><button type="button" data-journal-edit="${esc(j.issn)}">Edit</button><button type="button" class="danger" data-journal-delete="${esc(j.issn)}">Delete</button></div>`:""}</div>`).join("")||'<p class="tiny muted">No journals match your search.</p>';
 $("journalCatalogueList").querySelectorAll("[data-journal-edit]").forEach(b=>b.onclick=()=>editCustomJournal(b.dataset.journalEdit));
 $("journalCatalogueList").querySelectorAll("[data-journal-delete]").forEach(b=>b.onclick=()=>deleteCustomJournal(b.dataset.journalDelete));
}
function openJournalManager(){editingCustomJournalIssn=null;resetJournalForm();$("journalCatalogueSearch").value="";renderJournalCatalogue();$("journalManagerDialog").showModal();}
function resetJournalForm(){editingCustomJournalIssn=null;$("customJournalForm").reset();$("journalFormHeading").textContent="Add a custom journal";$("saveCustomJournal").textContent="Add journal";}
function editCustomJournal(issn){const journal=(state.customJournals||[]).find(j=>j.issn===issn);if(!journal)return;editingCustomJournalIssn=issn;$("customJournalName").value=journal.name;$("customJournalIssn").value=journal.issn;$("journalFormHeading").textContent="Edit custom journal";$("saveCustomJournal").textContent="Save changes";$("customJournalName").focus();}
function validIssn(value){const v=value.toUpperCase();if(!/^\d{4}-\d{3}[\dX]$/.test(v))return false;const digits=v.replace("-","");let sum=0;for(let i=0;i<7;i++)sum+=Number(digits[i])*(8-i);const check=(11-(sum%11))%11;return (check===10?"X":String(check))===digits[7];}
function saveCustomJournal(event){event.preventDefault();const name=$("customJournalName").value.trim();const issn=$("customJournalIssn").value.trim().toUpperCase();if(!name){showStatus("Enter a journal title.",true);return;}if(!validIssn(issn)){showStatus("Enter a valid ISSN, including its check digit (for example, 1234-5679).",true);return;}if(JOURNALS.some(j=>j.issn===issn)){showStatus("That ISSN belongs to a built-in journal already.",true);return;}if((state.customJournals||[]).some(j=>j.issn===issn&&j.issn!==editingCustomJournalIssn)){showStatus("A journal with that ISSN already exists.",true);return;}const old=editingCustomJournalIssn;const entry={name,issn,journalTerm:`${issn}[IS]`,kind:"custom"};if(old){state.customJournals=state.customJournals.filter(j=>j.issn!==old);state.customJournals.push(entry);if(old!==issn)state.folders.forEach(f=>{f.journals=(f.journals||[]).map(id=>id===old?issn:id);});showStatus("Custom journal updated.");}else{state.customJournals.push(entry);showStatus("Custom journal added. It is now available in folder journal selections.");}persist();resetJournalForm();renderJournalCatalogue();if(view==="folder")renderCriteria();}
function deleteCustomJournal(issn){const journal=(state.customJournals||[]).find(j=>j.issn===issn);if(!journal)return;const used=state.folders.filter(f=>(f.journals||[]).includes(issn));const message=used.length?`Delete “${journal.name}”? It is selected in ${used.length} folder(s), so it will also be removed from those folder selections. Bookmarks are unaffected.`:`Delete “${journal.name}”? Bookmarks are unaffected.`;if(!confirm(message))return;state.customJournals=state.customJournals.filter(j=>j.issn!==issn);state.folders.forEach(f=>{f.journals=(f.journals||[]).filter(id=>id!==issn);});persist();if(editingCustomJournalIssn===issn)resetJournalForm();renderJournalCatalogue();if(view==="folder")renderCriteria();showStatus(`“${journal.name}” removed from the journal catalogue.`);}
$("manageJournals").onclick=openJournalManager;
$("closeJournalManager").onclick=()=>$("journalManagerDialog").close();
$("journalCatalogueSearch").oninput=renderJournalCatalogue;
$("customJournalForm").onsubmit=saveCustomJournal;
$("cancelJournalEdit").onclick=resetJournalForm;


// Abstract preview and page navigation ergonomics.
$("closeAbstract").onclick=()=>$("abstractDialog").close();
$("closeAbstractBottom").onclick=()=>$("abstractDialog").close();
$("backToTop").onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
window.addEventListener("scroll",()=>{
  $("backToTop").classList.toggle("visible",window.scrollY>450);
},{passive:true});
$("resultLimit").addEventListener("change",()=>{
  const input=$("resultLimit");
  input.value=String(Math.min(1000,Math.max(1,Number(input.value)||50)));
});
$("managerResultLimit").addEventListener("change",()=>{
  const input=$("managerResultLimit");
  input.value=String(Math.min(1000,Math.max(1,Number(input.value)||50)));
});


// Responsive mobile navigation: collapsed by default, closes after choosing a view/folder.
const mobileSidebarToggle = document.getElementById('mobileSidebarToggle');
const appShell = document.querySelector('.app');
if (mobileSidebarToggle && appShell) {
  mobileSidebarToggle.addEventListener('click', () => {
    const isOpen = appShell.classList.toggle('sidebar-open');
    mobileSidebarToggle.setAttribute('aria-expanded', String(isOpen));
    mobileSidebarToggle.textContent = isOpen ? '✕ Close library & settings' : '☰ Library & settings';
  });
  document.getElementById('appSidebar')?.addEventListener('click', event => {
    if (window.matchMedia('(max-width: 850px)').matches &&
        event.target.closest('.folder, #folderList button')) {
      appShell.classList.remove('sidebar-open');
      mobileSidebarToggle.setAttribute('aria-expanded', 'false');
      mobileSidebarToggle.textContent = '☰ Library & settings';
    }
  });
}
