const byId = id => document.getElementById(id);
const filters = ["period","week", "kind", "level", "person"].map(byId);
const [period, week, kind, level, person] = filters;
const number = new Intl.NumberFormat("fr-FR");
const clock = new Intl.DateTimeFormat("fr-MA", {
  timeZone: "Africa/Casablanca", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
const missing = "Non renseigné";
const keys = ["videos", "slides", "millis", "slideCoverage", "timeCoverage"];
let snapshot = null;
let sort = "videos";
let descending = true;
let loading = false;

const totals = (rows) => rows.reduce((sum, entry) => {
  for (const key of keys) sum[key] += entry[key];
  return sum;
}, Object.fromEntries(keys.map(key => [key, 0])));

function time(ms) {
  const seconds = Math.round(ms / 1000);
  return number.format(Math.floor(seconds / 60)) + "\u00a0min " + String(seconds % 60).padStart(2, "0") + "\u00a0s";
}

function addOption(select, value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  select.append(option);
}

function setOptions(select, items) {
  const previous = select.value;
  select.length = 1;
  for (const [value, label] of items) addOption(select, value, label);
  select.value = items.some(([value]) => String(value) === previous) ? previous : "";
}

function coverage(field, known, count, completeLabel) {
  byId(field).textContent = known === count ? completeLabel : known + " / " + count + " vidéos documentées";
  byId(field).classList.toggle("partial", known < count);
}

function renderTable(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.person)) grouped.set(row.person, []);
    grouped.get(row.person).push(row);
  }
  const ranked = Array.from(grouped, ([name, entries]) => ({name, ...totals(entries)}));
  ranked.sort((a, b) => {
    if (!a.name || !b.name) return Number(!a.name) - Number(!b.name);
    return (descending ? b[sort] - a[sort] : a[sort] - b[sort]) || a.name.localeCompare(b.name, "fr");
  });
  const body = byId("ranking");
  const focusedPerson = body.contains(document.activeElement) ? document.activeElement.dataset.person : undefined;
  body.replaceChildren();
  if (!ranked.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = "Aucune vidéo avec ces filtres.";
  }
  for (const data of ranked) {
    const row = body.insertRow();
    row.classList.toggle("unassigned", !data.name);
    const link = document.createElement("button");
    link.type = "button";
    link.className = "person-name";
    link.dataset.person = data.name || "_";
    link.textContent = data.name || missing;
    link.setAttribute("aria-pressed", String(person.value === link.dataset.person));
    link.addEventListener("click", () => {
      person.value = person.value === link.dataset.person ? "" : link.dataset.person;
      render();
    });
    row.insertCell().append(link);
    if (link.dataset.person === focusedPerson) link.focus({preventScroll:true});
    row.insertCell().textContent = number.format(data.videos);
    const slideCell = row.insertCell();
    slideCell.textContent = data.slideCoverage ? number.format(data.slides) : "—";
    slideCell.title = data.slideCoverage + " storyboards comptés sur " + data.videos;
    const timeCell = row.insertCell();
    timeCell.textContent = data.timeCoverage ? time(data.millis) : "—";
    timeCell.title = data.timeCoverage + " durées mesurées sur " + data.videos;
  }
}

function svg(tag, props) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  return node;
}

function setWeeks(){
  snapshot.weeks = [...new Set(snapshot.scopes.filter(([p])=>!period.value || p===+period.value).map(([,w])=>w))].sort((a,b)=>a-b);
  setOptions(week,snapshot.weeks.map(w=>[w,"Semaine "+w]));
}
function draw(rows) {
  const chart = byId("chart");
  const focusedWeek = chart.contains(document.activeElement) ? document.activeElement.dataset.week : undefined;
  const grouped = snapshot.weeks.map(w => {
    const entries = rows.filter(row => row.week === w);
    return ["VM","VDP"].map(type => totals(entries.filter(row => row.kind === type)).videos);
  });
  const max = Math.max(1, ...grouped.map(([vm, vdp]) => vm + vdp));
  chart.replaceChildren();
  grouped.forEach(([vm, vdp], i) => {
    const w = String(snapshot.weeks[i]);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bar-row";
    button.dataset.week = w;
    button.setAttribute("aria-pressed", String(w === week.value));
    button.setAttribute("aria-label", "Semaine " + w + ", " + vm + " VM et " + vdp + " VDP");
    const label = document.createElement("span");
    label.textContent = "Sem. " + w;
    const bar = svg("svg", {viewBox:"0 0 " + max + " 12", preserveAspectRatio:"none", "aria-hidden":"true"});
    bar.append(svg("rect", {width:max,height:12,class:"track"}), svg("rect", {width:vm,height:12,class:"vm"}),
               svg("rect", {x:vm,width:vdp,height:12,class:"vdp"}));
    const count = document.createElement("strong");
    count.textContent = number.format(vm + vdp);
    button.append(label, bar, count);
    button.addEventListener("click", () => {
      week.value = week.value === w ? "" : w;
      render();
    });
    chart.append(button);
    if (w === focusedWeek) button.focus({preventScroll:true});
  });
}

function render() {
  if (!snapshot) return;
  const base = snapshot.rows.filter(row =>
    (!kind.value || row.kind === kind.value) && (!level.value || row.level === level.value)
    && (!person.value || (row.person || "_") === person.value));
  const periods=byId("periods");
  const focused=document.activeElement?.dataset.period;
  periods.replaceChildren();
  for(const p of snapshot.periods){
    const items=base.filter(r=>r.period===p && (!week.value || r.week===+week.value));
    const vm=items.filter(r=>r.kind==="VM").length;
    const b=document.createElement("button");
    b.dataset.period=p;
    b.setAttribute("aria-pressed",String(p===+period.value));
    const n=document.createElement("strong");
    n.textContent=items.length;
    b.append("Période "+p,n,vm+" VM · "+(items.length-vm)+" VDP");
    b.onclick=()=>{period.value=+period.value===p?"":String(p);setWeeks();render()};
    periods.append(b);
    if(focused===String(p)) b.focus({preventScroll:true});
  }
  const acrossWeeks=base.filter(r=>!period.value || r.period===+period.value);
  const rows = acrossWeeks.filter(row => !week.value || String(row.week) === week.value);
  const summary = totals(rows);
  byId("videos").textContent = number.format(summary.videos);
  byId("slides").textContent = summary.slideCoverage || !summary.videos ? number.format(summary.slides) : "—";
  byId("duration").textContent = summary.timeCoverage || !summary.videos ? time(summary.millis) : "—";
  byId("breakdown").textContent = totals(rows.filter(row => row.kind === "VM")).videos + " VM / "
    + totals(rows.filter(row => row.kind === "VDP")).videos + " VDP";
  coverage("slide-coverage", summary.slideCoverage, summary.videos, "Total des storyboards");
  coverage("time-coverage", summary.timeCoverage, summary.videos, "Durée cumulée");
  byId("reset").hidden = !filters.some(control => control.value);
  renderTable(rows);
  draw(acrossWeeks);
}

async function read() {
  if (loading) return;
  loading = true;
  const status = byId("status");
  try {
    const response = await fetch("./cadence.json",{cache:"no-store"});
    if(!response.ok) throw Error();
    const data=await response.json();
    if(!data.scopes || !data.rows.every(r=>r.length===8))throw Error();
    if(data.updated!==snapshot?.updated){
      snapshot={updated:data.updated,scopes:data.scopes,periods:[...new Set(data.scopes.map(s=>s[0]))],
        rows:data.rows.map(([,person,level,kind,period,week,slides,millis])=>({
          person,level,kind,period,week,slides,millis,videos:1,slideCoverage:+!!slides,timeCoverage:+!!millis}))};
      setOptions(period,snapshot.periods.map(p=>[p,"Période "+p]));
      setWeeks();
      const names = Array.from(new Set(snapshot.rows.map(row => row.person)));
      names.sort((a, b) => !a || !b ? Number(!a) - Number(!b) : a.localeCompare(b, "fr"));
      setOptions(person, names.map(name => [name || "_", name || missing]));
      filters.forEach(control => control.disabled = false);
      render();
    }
    status.textContent="Données du "+clock.format(new Date(snapshot.updated));
    status.title="Dernière modification publiée · Casablanca";
    status.classList.remove("warning");
  } catch {
    status.textContent = "Actualisation indisponible";
    status.classList.add("warning");
    byId("refresh").disabled = false;
  } finally {
    loading = false;
  }
}

for (const control of filters) control.addEventListener("change", ()=>{if(control===period)setWeeks();render()});
byId("reset").addEventListener("click", () => {
  for (const control of filters) control.value = "";
  render();
  setWeeks();period.focus();
});
for (const button of document.querySelectorAll("[data-sort]")) {
  button.addEventListener("click", () => {
    descending = sort === button.dataset.sort ? !descending : true;
    sort = button.dataset.sort;
    for (const heading of document.querySelectorAll("[data-sort]")) {
      if (heading === button) heading.parentElement.setAttribute("aria-sort", descending ? "descending" : "ascending");
      else heading.parentElement.removeAttribute("aria-sort");
      heading.querySelector("span").textContent = heading === button ? (descending ? "↓" : "↑") : "";
    }
    render();
  });
}
byId("refresh").addEventListener("click", async () => {
  byId("refresh").disabled = true;
  try { await read(); }
  finally { byId("refresh").disabled = false; }
});
read();
setInterval(read, 30000);
