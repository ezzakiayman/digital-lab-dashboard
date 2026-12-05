const id = (key) => document.getElementById(key);
const filters = ["period","week","level","kind","person","statusFilter","search"].map(id);
const [period,week,level,kind,person,statusFilter,search] = filters;
const states = {running:"En cours",done:"Terminé",paused:"En pause",correction:"En correction",todo:"Pas commencé",missing:"Pas de storyboard",unset:"Statut vide",other:"Autre statut"};
const formatter = new Intl.DateTimeFormat("fr-MA",{timeZone:"Africa/Casablanca",dateStyle:"short",timeStyle:"short"});
const norm = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim().replace(/\s+/g," ");
const missing = "Non renseigné";
let snapshot, canViewDetails=false, unassignedOnly=new URLSearchParams(location.search).get("non-attribues")==="1", page=1, totalPages=1, isLoading=false;
const pageSize=20;
const group = (value) => {
  const s=norm(value);
  if (/^en cours\b/.test(s)) return "running";
  if (/^(termine|finalise|valide)e?s?$/.test(s)) return "done";
  if (/pause|suspendu/.test(s)) return "paused";
  if (/correct|rectif|corriger/.test(s)) return "correction";
  if (/pas commence|a faire|non commence/.test(s)) return "todo";
  if (/pas de storyboard|sans storyboard/.test(s)) return "missing";
  return s ? "other" : "unset";
};
function node(tag,value,cls) {
 const item=document.createElement(tag);
 if(value!==undefined) item.textContent=value;
 if(cls) item.className=cls;
 return item;
}
function periodTitle(p,w) {return "P"+p+" / Sem. "+w;}
function lessonLabel(value) {return value.replace(/^lesson\s*/i,"Leçon ") || "—";}
function safeLink(url,label) {
 try {
  const address=new URL(url);
  if (address.protocol!=="https:" || address.username || address.password) return null;
  const link=node("a",label);
  link.href=address.href;
  link.target="_blank";
  link.rel="noopener noreferrer";
  return link;
 } catch {return null;}
}
function options(select,values) {
 const current=select.value;
 select.length=1;
 for(const [value,text] of values) {
  const option=node("option",text);
  option.value=value;
  select.append(option);
 }
 select.value=values.some(([v])=>String(v)===current)?current:"";
}
const distinct = arr => [...new Set(arr)];
const ascending = arr => distinct(arr).sort((a,b)=>a-b);
function setWeeks() {
 options(week,ascending(snapshot.scopes.filter(x=>!period.value || String(x.period)===period.value).map(x=>x.week)).map(w=>[w,"Semaine "+w]));
}
function details(row) {
 id("detailTitle").textContent=lessonLabel(row.lesson)+" • "+row.kind;
 id("detailCaption").textContent=periodTitle(row.period,row.week)+" • "+row.level+"AC • "+row.cell;
 const list=id("fields");
 list.replaceChildren();
 for(const field of row.fields) {
  const content=node("dd");
  const link=field.url && safeLink(field.url,field.value || "Ouvrir le fichier");
  content.append(link || document.createTextNode(field.value));
  list.append(node("dt",field.label+" ("+field.column+")"),content);
 }
 id("sheet").href=row.sheet;
 id("dialog").showModal();
}
function scoped(row) {
 return (!period.value || String(row.period)===period.value) && (!week.value || String(row.week)===week.value)
  && (!level.value || row.level===level.value) && (!kind.value || row.kind===kind.value)
  && (!person.value || (row.person||"_")===person.value)
  && (!search.value.trim() || norm([row.lesson,row.person,row.status,row.kind,row.cell,...(row.fields??[]).map(x=>x.value)].join(" ")).includes(norm(search.value)));
}
const unassignedStoryboard = (row) => Boolean(row.storyboardLinked ?? row.storyboard) && !row.person.trim();

function render() {
 const scopedRows=snapshot.rows.filter(scoped);
 const statusRows=unassignedOnly?scopedRows.filter(unassignedStoryboard):scopedRows;
 const summary=id("status-board");
 const focus=summary.contains(document.activeElement)?document.activeElement.dataset.card:null;
 summary.replaceChildren();
 for(const key of ["running","done","paused","correction"]) {
  const num=statusRows.filter(r=>group(r.status)===key).length;
  const button=node("button",undefined,"stat "+key);
  button.type="button";
  button.dataset.status=key;
  button.dataset.card=key;
  button.setAttribute("aria-pressed",String(statusFilter.value===key));
  button.append(node("span",states[key]),node("strong",String(num),"value"));
  button.addEventListener("click",()=>{statusFilter.value=statusFilter.value===key?"":key;page=1;render();});
  summary.append(button);
  if(focus===key)button.focus({preventScroll:true});
 }
 const matchesStatus = (r) => !statusFilter.value || group(r.status)===statusFilter.value;
 const available = scopedRows.filter(r=>matchesStatus(r) && unassignedStoryboard(r));
 const noVideo = available.filter(r=>!(r.videoLinked ?? r.video)).length;
 const unassigned = node("button",undefined,"stat unassigned");
 unassigned.type="button";
 unassigned.dataset.card="unassigned";
 unassigned.setAttribute("aria-pressed",String(unassignedOnly));
 unassigned.append(node("span","Storyboards non attribués"),node("strong",String(available.length),"value"),node("span",noVideo+" sans vidéo liée","stat-context"));
 unassigned.addEventListener("click",()=>{
  unassignedOnly=!unassignedOnly;
  const url=new URL(location.href);
  if(unassignedOnly)url.searchParams.set("non-attribues","1");
  else url.searchParams.delete("non-attribues");
  history.replaceState(null,"",url);
  page=1;
  render();
 });
 summary.append(unassigned);
 if(focus==="unassigned")unassigned.focus({preventScroll:true});
 const results=statusRows.filter(matchesStatus)
  .sort((a,b)=>a.period-b.period || a.week-b.week);
 drawPace(results);
 const scopedTabs=snapshot.scopes.filter(s=>(!period.value || String(s.period)===period.value) && (!week.value || String(s.week)===week.value)).length;
 totalPages=Math.max(1,Math.ceil(results.length/pageSize));
 page=Math.min(page,totalPages);
 id("count").textContent=results.length+" ligne"+(results.length===1?"":"s")+" · "+scopedTabs+" onglet"+(scopedTabs===1?"":"s");
 id("page").textContent=page+" / "+totalPages;
 id("prev").disabled=page<=1;
 id("next").disabled=page>=totalPages;
 const table=id("rows");
 table.replaceChildren();
 if(!results.length){
  const row=table.insertRow();const empty=row.insertCell();empty.colSpan=canViewDetails?8:7;empty.textContent="Aucune ligne pour cette sélection.";
 }
 for(const record of results.slice((page-1)*pageSize,page*pageSize)) {
  const row=table.insertRow();
  for(const item of [periodTitle(record.period,record.week),lessonLabel(record.lesson),record.level+"AC",record.kind,record.person||missing])row.insertCell().textContent=item;
  row.insertCell().append(node("span",record.status||states.unset,"badge "+group(record.status)));
  const links=row.insertCell();
  const story=record.storyboard && safeLink(record.storyboard,"Storyboard");
  const video=record.video && safeLink(record.video,"Vidéo");
  if(story)links.append(story);
  if(story && video)links.append(" · ");
  if(video)links.append(video);
  if(!canViewDetails) {
   links.textContent=[record.storyboardLinked?"Storyboard":"",record.videoLinked?"Vidéo":""].filter(Boolean).join(" · ")||"—";
   continue;
  }
  if(!story && !video)links.textContent="—";
  const detail=node("button","Voir");
  detail.type="button";
  detail.setAttribute("aria-label","Voir "+lessonLabel(record.lesson)+" "+record.kind+" "+record.level+"AC "+periodTitle(record.period,record.week));
  detail.addEventListener("click",()=>details(record));
  row.insertCell().append(detail);
 }
}
function message(text) {
 const banner=id("availability");
 banner.hidden=!text;
 banner.textContent=text||"";
}
async function read() {
 if(isLoading)return;
 isLoading=true;
 id("reload").disabled=true;
 try {
  const response=await fetch("https://digital-lab-suivi-production.sablestoat1.chatgpt.site/api/production",{credentials:"omit"});
  if(response.status===401||response.status===403){
   snapshot=undefined;id("content").hidden=true;id("signin").hidden=false;
   id("sync").textContent="Accès privé";
   message(response.status===401?"Connectez-vous avec le compte ChatGPT propriétaire du tableau de bord.":"Ce compte ChatGPT ne dispose pas de l’accès au suivi détaillé.");
   return;
  }
  if(!response.ok)throw new Error();
  const {snapshot:data,error,details}=await response.json();
  id("signin").hidden=details;
  id("detailHeading").hidden=!details;
  if(!data){message("En attente de la première lecture de Google Sheets.");id("sync").textContent="Synchronisation en attente";return;}
  if(data.updated!==snapshot?.updated || Boolean(details)!==canViewDetails){
   canViewDetails=Boolean(details);
   snapshot=data;
   options(period,ascending(data.scopes.map(x=>x.period)).map(p=>[p,"Période "+p]));
   setWeeks();
   options(level,ascending(data.rows.map(x=>Number(x.level))).map(l=>[l,l+"AC"]));
   options(person,distinct(data.rows.map(x=>x.person)).sort((a,b)=>a.localeCompare(b,"fr")).map(name=>[name||"_",name||missing]));
   options(statusFilter,Object.entries(states));
   id("content").hidden=false;
   if(!id("dialog").open)render();
  }
  id("sync").textContent="Mis à jour "+formatter.format(new Date(data.updated));
  message(error?"Synchronisation en retard. Les derniers chiffres confirmés restent affichés.":"");
 }catch{message("Connexion interrompue. Réessayez avec le bouton de rechargement.");}
 finally{isLoading=false;id("reload").disabled=false;}
}
for(const control of filters)control.addEventListener(control===search?"input":"change",()=>{if(control===period)setWeeks();page=1;render();});
options(statusFilter,Object.entries(states));
id("prev").addEventListener("click",()=>{page--;render();});
id("next").addEventListener("click",()=>{page++;render();});
id("reload").addEventListener("click",read);
id("dialog").addEventListener("close",()=>{if(snapshot)render();});
read();
setInterval(read,20000);

function drawPace(rows){
 const weeks=new Map(), metric=id("measure").value;
 let finished=0;
 for(const row of rows){
  const key="P"+row.period+" · S"+row.week;
  if(!weeks.has(key))weeks.set(key,{VM:0,VDP:0});
  const state=group(row.status);
  if(state==="done")finished++;
  const match=metric==="linked"?Boolean(row.videoLinked??row.video):metric==="left"?state!=="done":state===metric;
  if(match)weeks.get(key)[row.kind]++;
 }
 const chart=id("paceRows"), stats=id("paceStats");
 chart.replaceChildren(); stats.replaceChildren();
 if(!rows.length){chart.append(node("p","Aucune ligne pour ces filtres."));return;}
 const max=Math.max(1,...Array.from(weeks.values(),v=>v.VM+v.VDP));
 for(const [key,v] of weeks){
  const line=node("div",undefined,"paceLine"),track=node("div",undefined,"paceTrack");
  track.setAttribute("aria-hidden","true");
  for(const k of ["VM","VDP"]){
   const bar=node("span",undefined,"band"+k);
   bar.style.width=v[k]*100/max+"%";track.append(bar);
  }
  line.append(node("span",key),track,node("span",v.VM),node("span",v.VDP),node("strong",v.VM+v.VDP));
  chart.append(line);
 }
 const fmt=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:1});
 for(const [label,value] of [["Terminées par semaine",fmt(finished/weeks.size)],["Taux de réalisation",fmt(finished*100/rows.length)+" %"],["Reste à terminer",rows.length-finished]]){
  const box=node("div");box.append(node("span",label),node("strong",value));stats.append(box);
 }
 stats.append(node("small",rows.length+" lignes sur "+weeks.size+" semaine(s) avec données · filtres appliqués"));
}
id("measure").addEventListener("change",render);
