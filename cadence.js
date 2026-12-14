const el=s=>document.getElementById(s), filters=['person','level','kind','period'];
const fmt=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
const label=d=>d.slice(8)+'/'+d.slice(5,7);
const item=(tag,text,cls)=>{const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x};
let rows=[],version='';
function reset(){
 el('start').value=rows[0][0];el('end').value=rows.at(-1)[0];
 filters.forEach(k=>el(k).value='');render();
}
function bars(parent,list,max,axis){
 for(const type of ['VM','VDP']){
  const n=list.filter(r=>r[3]===type).length;
  const bar=item('span','',type.toLowerCase());
  bar.style[axis]=100*n/max+'%';parent.append(bar);
 }
}
function rank(id,list,col){
 const box=el(id);box.replaceChildren();
 const groups=new Map();
 for(const r of list){
  const key=col===2?r[col]+'AC':r[col]||'Non renseigné';
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
 }
 const sorted=[...groups].sort((a,b)=>b[1].length-a[1].length);
 for(const [name,g] of sorted){
  const line=item('div','','rank'),track=item('div','','track');
  bars(track,g,sorted[0][1].length,'width');
  const n=g.filter(r=>r[3]==='VM').length;
  line.title=name+' · '+n+' VM · '+(g.length-n)+' VDP';
  line.append(item('span',name),track,item('strong',g.length));box.append(line);
 }
}
function render(){
 const a=el('start').value,b=el('end').value;
 el('report').hidden=true;
 if(!a||!b||a>b||!el('controls').checkValidity()){el('notice').textContent='Vérifiez les dates de début et de fin.';return}
 const list=rows.filter(r=>r[0]>=a&&r[0]<=b&&filters.every((k,i)=>!el(k).value||String(r[i+1]||'_')===el(k).value));
 el('notice').textContent=list.length?'':'Aucune vidéo terminée pour cette sélection.';
 if(!list.length)return;
 el('report').hidden=false;
 const days=[];
 for(let t=Date.parse(a);t<=Date.parse(b);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  days.push([date,list.filter(r=>r[0]===date)]);
 }
 const active=days.filter(d=>d[1].length).length;
 const peak=days.reduce((p,d)=>d[1].length>p[1].length?d:p);
 const max=4*Math.ceil(peak[1].length/4);
 el('metrics').replaceChildren();
 for(const [title,n] of [['Vidéos terminées',list.length],['Jours actifs',active],['Vidéos / jour',list.length/days.length],['Vidéos / jour actif',list.length/active],['Pic du '+label(peak[0]),peak[1].length]]){
  const card=item('div',title);card.append(item('strong',fmt(n)));el('metrics').append(card);
 }
 el('axis').replaceChildren(...[4,3,2,1,0].map(n=>item('span',n*max/4)));
 const chart=el('days');chart.replaceChildren();
 days.forEach(([date,g],i)=>{
  const btn=item('button',''),n=g.filter(r=>r[3]==='VM').length;
  const desc=new Date(date).toLocaleDateString('fr-FR',{dateStyle:'long',timeZone:'UTC'})+' · '+g.length+' au total · '+n+' VM · '+(g.length-n)+' VDP';
  btn.setAttribute('aria-label',desc);btn.title=desc;
  const show=()=>el('readout').textContent=desc;
  btn.onmouseenter=btn.onfocus=btn.onclick=show;
  if(date===peak[0])show();
  bars(btn,g,max,'height');btn.style.setProperty('--height',100*g.length/max+'%');
  if(g.length)btn.append(item('b',g.length));
  if(i%Math.min(4,Math.ceil(days.length/12))===0){
   const x=item('small',label(date));if(!i)x.style.left='0';else if(i>=days.length-1)x.style.right='0';btn.append(x);
  }
  chart.append(btn);
 });
 rank('people',list,1);rank('levels',list,2);rank('formats',list,3);
}
async function read(){
 try{
  const res=await fetch('./cadence.json',{cache:'no-store'});
  if(!res.ok)throw Error();
  const data=await res.json();if(!data.rows.length)throw Error();
  el('sync').textContent='Données du '+new Date(data.updated).toLocaleString('fr-FR',{timeZone:'Africa/Casablanca',dateStyle:'short',timeStyle:'short'});
  if(version===data.updated)return;
  const initial=!rows.length,follow=initial||el('end').value===rows.at(-1)[0];
  rows=data.rows;version=data.updated;
  for(const k of ['start','end']){el(k).min=rows[0][0];el(k).max=rows.at(-1)[0]}
  filters.forEach((k,i)=>{
   const select=el(k),old=select.value;
   select.replaceChildren(new Option(['Tous les animateurs','Tous','Tous','Toutes'][i],''));
   for(const v of [...new Set(k==="period" && data.scopes ? data.scopes.map(s=>s[0]) : rows.map(r=>r[i+1]))].sort()){
    select.add(new Option([v||'Non renseigné',v+'AC',v,'P'+v][i],v||'_'));
   }
   if([...select.options].some(o=>o.value===old))select.value=old;
  });
  if(follow)el('end').value=rows.at(-1)[0];
  if(initial)reset();else render();
 }catch{el('sync').textContent='Mise à jour indisponible';if(!rows.length)el('notice').textContent='Chargement impossible. Rechargez la page.'}
}
el('controls').onchange=render;
el('controls').onreset=e=>{e.preventDefault();reset()};
read();setInterval(read,120000);
