const themeKey="radlit_theme";
function applyTheme(theme){document.documentElement.dataset.theme=theme;const b=document.getElementById("themeToggle");if(b)b.textContent=theme==="dark"?"☀ Light mode":"☾ Dark mode";try{localStorage.setItem(themeKey,theme)}catch(e){}}
let savedTheme="light";try{savedTheme=localStorage.getItem(themeKey)||"light"}catch(e){}applyTheme(savedTheme);
document.getElementById("themeToggle").addEventListener("click",()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
const TYPES=["Narrative Review","Systematic Review / Meta-analysis","Society Guidelines","Randomized Controlled Trial","Original Research","Case Report / Case Series","Editorial / Commentary","Unclassified / No Abstract"];
const JOURNALS=[
["Radiology","0033-8419","0401260[jid]"],
["Radiology: Imaging Cancer","2638-616X","Radiol Imaging Cancer[ta]"],
["Radiology: Cardiothoracic Imaging","2638-6135","Radiol Cardiothorac Imaging[ta]"],
["Radiology: Artificial Intelligence","2638-6100","Radiol Artif Intell[ta]"],
["RadioGraphics","0271-5333","Radiographics[ta]"],
["AJR American Journal of Roentgenology","0361-803X","AJR Am J Roentgenol[ta]"],
["American Journal of Neuroradiology (AJNR)","0195-6108","AJNR Am J Neuroradiol[ta]"],
["European Radiology","0938-7994","Eur Radiol[ta]"],
["Radiology Clinics of North America","1557-8275","0123703[jid]"],
["MRI Clinics of North America","1557-9786","9422762[jid]"],
["Skeletal Radiology","0364-2348","Skeletal Radiol[ta]"],
["Journal of Magnetic Resonance Imaging","1053-1807","J Magn Reson Imaging[ta]"],
["Journal of Nuclear Medicine","0161-5505","J Nucl Med[ta]"],
["Eur J Nucl Med Mol Imaging","1619-7070","Eur J Nucl Med Mol Imaging[ta]"],
["Journal of Thoracic Imaging","0883-5993","J Thorac Imaging[ta]"],
["Academic Radiology","1076-6332","Acad Radiol[ta]"],
["Insights into Imaging","1869-4101","Insights Imaging[ta]"],
["Clinical Radiology","0009-9260","Clin Radiol[ta]"],
["Abdominal Radiology","2366-004X","Abdom Radiol NY[ta]"],
["Pediatric Radiology","0301-0449","Pediatr Radiol[ta]"]
].map(([name,issn,journalTerm])=>({name,issn,journalTerm}));
const uid=()=>Math.random().toString(36).slice(2,10);
const defaultFolder=()=>({id:uid(),name:"Neuroradiology",types:["Original Research","Narrative Review","Systematic Review","Meta-analysis","Pictorial Review"],journals:["0195-6108","0033-8419","0938-7994"],range:"30",from:"",to:"",sort:"date",include:"",exclude:"",limit:"50"});

// Built-in journals plus user-managed journal entries.
function allJournals(){return [...JOURNALS,...(state.customJournals||[])];}
