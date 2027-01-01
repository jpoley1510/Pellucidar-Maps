/* Pellucidar authenticated GM character workspace. Server is the source of truth. */
(() => {
  "use strict";
  const {profiles,seeds}=window.PELLUCIDAR_DATA;
  const ATTR=["Agility","Smarts","Spirit","Strength","Vigor"];
  const CORE=["Athletics","Common Knowledge","Notice","Persuasion","Stealth"];
  const LINK={Academics:"Smarts",Athletics:"Agility",Battle:"Smarts",Boating:"Agility","Common Knowledge":"Smarts",Driving:"Agility",Electronics:"Smarts",Faith:"Spirit",Fighting:"Agility",Focus:"Spirit",Gambling:"Smarts",Hacking:"Smarts",Healing:"Smarts",Intimidation:"Spirit",Language:"Smarts",Notice:"Smarts",Occult:"Smarts",Performance:"Spirit",Persuasion:"Spirit",Piloting:"Agility",Psionics:"Smarts",Repair:"Smarts",Research:"Smarts",Riding:"Agility",Science:"Smarts",Shooting:"Agility",Spellcasting:"Smarts",Stealth:"Agility",Survival:"Smarts",Taunt:"Smarts",Thievery:"Agility","Weird Science":"Smarts"};
  const $=id=>document.getElementById(id), cp=o=>JSON.parse(JSON.stringify(o));
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const text=v=>String(v??"").trim(), num=v=>v===null||v===""||v===undefined?null:Number(v), rank=n=>n==null||n===""?"":n<4?"Novice":n<8?"Seasoned":n<12?"Veteran":n<16?"Heroic":"Legendary";
  const validDie=d=>/^d(?:4|6|8|10|12)(?:\+[1-9]\d?)?$/i.test(text(d));
  const dieNum=d=>{const m=text(d).match(/^d(4|6|8|10|12)(?:\+(\d+))?$/i);return m?Number(m[1])/2-1+Number(m[2]||0):0};
  const half=d=>{const m=text(d).match(/^d(4|6|8|10|12)(?:\+(\d+))?$/i);return m?Number(m[1])/2+Number(m[2]||0):0};
  const getProfile=c=>profiles.find(p=>p.group==="human"&&c.race==="Human"&&p.name===c.ancestry)||profiles.find(p=>p.group==="nonhuman"&&p.name===c.race);
  const field=(name,value,type="text",more="")=>`<label class="field">${esc(name)}<input id="f-${esc(name)}" type="${type}" value="${esc(value??"")}" ${more}></label>`;
  const area=(name,value,wide=true)=>`<label class="field ${wide?"wide":""}">${esc(name)}<textarea id="f-${esc(name)}" rows="3">${esc(value)}</textarea></label>`;
  const select=(name,value,opts)=>`<label class="field">${esc(name)}<select id="f-${esc(name)}">${opts.map(o=>{let a=typeof o==="string"?{value:o,label:o||"Unspecified"}:o;return `<option value="${esc(a.value)}"${a.value===value?" selected":""}>${esc(a.label)}</option>`}).join("")}</select></label>`;
  const safeImage=r=>typeof r.image==="string"&&/^character-art\/N0(?:2[7-9]|3[0-9])\.jpg$/.test(r.image)?r.image:"";
  const portraitSrc=path=>PCA_CONFIG.portrait.replace("N000",path.split("/").pop().replace(".jpg",""));
  const cleanSkills=s=>{const result=Object.create(null);const invalid=[];for(const token of text(s).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)){const m=token.match(/^(.+?)\s+(d(?:4|6|8|10|12)(?:\+\d+)?)$/i);if(!m){invalid.push(token);continue;}const name=Object.keys(LINK).find(k=>k.toLowerCase()===m[1].toLowerCase())||m[1];result[name]=m[2].toLowerCase();}return {skills:result,invalid}};
  const skillText=s=>Object.keys(s).sort().map(k=>k+" "+s[k]).join(", ");
  const withCore=s=>skillText({...Object.fromEntries(CORE.map(k=>[k,"d4"])),...cleanSkills(s).skills});
  const parseMeta=p=>({pace:Number(p?.meta?.match(/^\d+/)?.[0]||6),size:Number(p?.meta?.match(/Size ([+-]?\d+)/)?.[1]||0),armor:Number(p?.meta?.match(/Natural armor (\d+)/)?.[1]||0)});
  const baseDice=p=>p?p.base.map(q=>q.split(" /")[0]):ATTR.map(()=>"d4");
  const maximum=p=>p?p.base.map(q=>q.split("max ")[1]||"d12"):ATTR.map(()=>"d12");
  const derive=c=>({parry:2+half(cleanSkills(c.skills).skills.Fighting)+Number(c.parryModifier||0),toughness:2+half(c.attributes[4])+Number(c.size||0)+Number(c.armor||0)+Number(c.toughnessModifier||0)});
  const seedMap=new Map(seeds.map(s=>[s.id,s]));let records=[],selected="",filter="all",draft=null,dirty=false,persistent=true;
  const setStatus=(s,error=false)=>{$("status").textContent=s;$("status").classList.toggle("status-error",error)};
  function setBusy(value){$("gmMain").setAttribute("aria-busy",String(value));$("gmMain").inert=value}
  function syncState(){records=PCA.current.state.records.map(sanitize);persistent=true;renderManagement()}
  async function saveStore(next){
    setBusy(true);
    try{await PCA.command("gm_replace",{records:next});syncState();return true}
    catch(e){setStatus("Save failed: "+e.message,true);persistent=false;return false}
    finally{setBusy(false)}
  }
  const library=()=>{const overrides=new Map(records.map(r=>[r.id,r]));return [...seeds.map(s=>overrides.get(s.id)||s),...records.filter(r=>!seedMap.has(r.id))]};
  const lookup=id=>library().find(r=>r.id===id);
  const newId=()=>globalThis.crypto?.randomUUID?.()||"local-"+Date.now()+"-"+Math.random().toString(36).slice(2);
  const fresh=kind=>({id:newId(),name:"",kind,wildCard:kind==="Hero",race:"Human",ancestry:"Surface Human",profession:"",rank:"Novice",advances:0,attributes:ATTR.map(()=>"d4"),pace:6,parry:2,toughness:4,size:0,armor:0,skills:withCore(""),gear:"",edges:"",hindrances:"",abilities:"",attacks:"",notes:"",encounter:"",resources:"",roleplay:"",source:"",sizeNote:"",image:"",autoStats:true,parryModifier:0,toughnessModifier:0,bonusAttributes:0,bonusSkills:0,history:"",seed:false});
  function renderList(){const all=library(),q=$("search").value.toLowerCase().trim(),result=all.filter(r=>(filter==="all"||r.kind===filter)&&[r.name,r.id,r.race,r.ancestry,r.profession,r.rank,r.notes].join(" ").toLowerCase().includes(q));$("allCount").textContent=all.length;$("npcCount").textContent=all.filter(r=>r.kind==="NPC").length;$("heroCount").textContent=all.filter(r=>r.kind==="Hero").length;$("resultCount").textContent=result.length+" of "+all.length+" characters";$("characterList").innerHTML=result.map(r=>`<button class="char-card" data-id="${esc(r.id)}" aria-current="${selected===r.id}">${safeImage(r)?`<img src="${esc(portraitSrc(safeImage(r)))}" alt="" loading="lazy">`:`<span class="initials">${esc(r.name.slice(0,2).toUpperCase()||"?")}</span>`}<span><strong>${esc(r.name)}</strong><small>${esc([r.kind,r.wildCard?"Wild Card":"Extra",r.rank].filter(Boolean).join(" · "))}</small><small>${esc(r.ancestry||r.race||"Unspecified")}</small></span></button>`).join("")||'<div class="empty">No matching characters.</div>';}
  function switchAllowed(){return !dirty||confirm("Discard unsaved changes to this character?")}
  function show(id){if(!switchAllowed())return;selected=id;draft=null;dirty=false;renderList();renderSheet(lookup(id));if(matchMedia("(max-width:760px)").matches)$("sheetPane").scrollIntoView({block:"start",behavior:"smooth"})}
  const section=(name,value)=>text(value)?`<section class="sheet-section"><h3 class="section-label">${esc(name)}</h3><p>${esc(value)}</p></section>`:"";
  const stat=(label,value)=>`<div class="stat"><span>${esc(label)}</span><b>${esc(value??"—")}</b></div>`;
  function renderSheet(r){if(!r){$("sheet").innerHTML='<div class="empty"><h2>Choose a character</h2><p>Open an NPC or create a new Hero or NPC.</p></div>';return}
    const local=records.some(x=>x.id===r.id),image=safeImage(r);
    $("sheet").innerHTML=`<div class="sheet-head ${image?"":"no-art"}"><div><p class="eyebrow">${esc([r.kind,r.wildCard?"Wild Card":"Extra",r.id.startsWith("N0")?r.id:"",r.rank||rank(r.advances)].filter(Boolean).join(" · "))}</p><h2>${esc(r.name)}</h2><p>${esc([r.race,r.ancestry,r.profession].filter(Boolean).join(" · "))}</p><p class="lead">${esc(r.notes)}</p>${r.sourcePage?`<p class="result-count">Volume III · p. ${esc(r.sourcePage)}${r.source?" · "+esc(r.source):""}</p>`:""}</div>${image?`<figure><img src="${esc(portraitSrc(image))}" alt="${esc(r.name)} campaign painting"><figcaption>Original campaign painting</figcaption></figure>`:""}</div>
    <div class="action-row sheet-actions"><button class="primary" data-action="edit">Edit character</button><button data-action="duplicate">Duplicate</button><button data-action="print">Print sheet</button><button data-action="export">Export JSON</button>${seedMap.has(r.id)?(local?'<button data-action="restore">Restore original</button>':""):'<button class="danger" data-action="delete">Delete character</button>'}</div>
    <h3 class="sheet-title">Attributes</h3><div class="stats">${ATTR.map((a,i)=>stat(a,r.attributes[i])).join("")}</div>
    <h3 class="sheet-title">Derived statistics</h3><div class="stats secondary">${[["Pace",r.pace],["Parry",r.parry],["Toughness",r.toughness],["Size",r.size],["Armor",r.armor]].map(x=>stat(...x)).join("")}</div>
    ${section("Skills",r.skills)}${section(seedMap.has(r.id)?"Special abilities & Edges (source)":"Edges",r.edges)}${section("Hindrances",r.hindrances)}${section("Special abilities",r.abilities)}${section("Attacks",r.attacks)}${section(seedMap.has(r.id)?"Attacks & gear (source)":"Equipment",r.gear)}${section("Encounter notes",r.encounter)}${section("Resources & contacts",r.resources)}${section("Character & roleplay",r.roleplay)}${section("Size comparison",r.sizeNote)}${section("Advancement history",r.history)}${!seedMap.has(r.id)?section("Advances",r.advances==null?"Not specified":String(r.advances)):""}${section("Template reference",r.templateNote)}${r.kind==="Hero"?'<div class="storage-note">Manage player ownership and single-use advancement permissions in the Player access and advances panel below.</div>':""}`;
  }
  const raceOptions=()=>["Human",...profiles.filter(x=>x.group==="nonhuman").map(p=>p.name)];
  function ancestryOptions(c){if(c.race==="Human")return ["",...profiles.filter(x=>x.group==="human").map(p=>p.name)];const p=profiles.find(x=>x.name===c.race);return ["",...(p?.regions||[]).map(r=>({value:r.name,label:r.name}))]}
  function professionOptions(c){const p=getProfile(c),names=p?.professions.map(t=>t.name)||[];return ["",...new Set([...(c.profession&&!names.includes(c.profession)?[c.profession]:[]),...names])]}
  const dieOptions=(p,i,current)=>{const pool=["d4","d6","d8","d10","d12","d12+1","d12+2","d12+3","d12+4"];return [...new Set([...pool,current])].filter(Boolean)};
  function renderDraft(focus=false){const c=draft,p=getProfile(c),races=raceOptions();if(c.race&&!races.includes(c.race))races.push(c.race);
    const ancestries=ancestryOptions(c);if(c.ancestry&&!ancestries.some(a=>(typeof a==="string"?a:a.value)===c.ancestry))ancestries.push(c.ancestry);
    $("sheet").innerHTML=`<form id="characterForm"><div class="edit-bar"><div><p class="eyebrow">${lookup(c.id)?"Edit character":"New character"}</p><h2 style="font-weight:normal;margin:.2rem 0 .75rem">${esc(c.name||"Character creation")}</h2></div><div class="action-row"><button type="submit" class="primary">Save character</button><button type="button" data-action="cancel">Cancel</button></div></div>
    <div class="form-grid">${field("Name",c.name,"text","required maxlength=120")}${select("Type",c.kind,["Hero","NPC"])}${select("Race",c.race,races)}${select("Ancestry",c.ancestry,ancestries)}${select("Profession",c.profession,professionOptions(c))}${select("Role",c.wildCard?"Wild Card":"Extra",["Wild Card","Extra"])}${field("Advances",c.advances,"number","min=0 max=999 step=1")}${field("Rank / suggested rank",c.rank||rank(c.advances),"text","maxlength=40")}</div>
    <div class="template-box"><strong>Race and profession reference</strong><p>${esc(p?.summary||"Choose an ancestry to load the starting reference.")}</p>${p?`<p>${esc(p.traits)}${p.regionText?" "+esc(p.regionText):""}</p><p><a href="https://jpoley1510.github.io/Pellucidar-Maps/peoples.html#${esc(p.id)}" target="_blank" rel="noopener">Open the full Peoples profile</a></p>`:""}<div class="action-row"><button type="button" data-action="race-base"${p?"":" disabled"}>Apply race base</button><button type="button" data-action="profession-template"${p?.professions.some(t=>t.name===c.profession)?"":" disabled"}>Load profession template</button></div><p>Loading a template replaces attributes, skills and starting derived statistics. Suggested Edges and equipment are reference only.</p>${c.templateNote?`<p>${esc(c.templateNote)}</p>`:""}</div>
    <h3 class="sheet-title">Attributes</h3><div class="form-stats">${ATTR.map((a,i)=>select(a,c.attributes[i],dieOptions(p,i,c.attributes[i]))).join("")}</div>
    <h3 class="sheet-title">Derived statistics</h3><label class="check-label"><input type="checkbox" id="f-Auto" ${c.autoStats?"checked":""}> Calculate Parry and Toughness automatically</label><div class="form-stats">${["Pace","Parry","Toughness","Size","Armor"].map(a=>field(a,c[a.toLowerCase()],"number",a==="Size"?"min=-10 max=20 step=1":"min=0 max=99 step=1")).join("")}</div><div class="form-grid">${field("Parry modifier",c.parryModifier||0,"number","min=-20 max=20 step=1")}${field("Toughness modifier",c.toughnessModifier||0,"number","min=-20 max=20 step=1")}</div>
    <h3 class="sheet-title">Skills, Edges and equipment</h3><div class="form-grid">${area("Skills",c.skills)}${area("Edges",c.edges,false)}${area("Hindrances",c.hindrances,false)}${area("Special abilities",c.abilities)}${area("Attacks",c.attacks,false)}${area("Equipment",c.gear,false)}</div>
    <div class="audit-box"><strong>Starting character budget check</strong><p>For new, unadvanced characters only. Additional points from approved Hindrances may be entered here; racial grants and Edge prerequisites require manual review.</p><div class="form-grid">${field("Bonus attribute points",c.bonusAttributes||0,"number","min=0 max=2 step=1")}${field("Bonus skill points",c.bonusSkills||0,"number","min=0 max=4 step=1")}</div><div id="auditResult" aria-live="polite"></div><button type="button" data-action="audit">Audit draft</button></div>
    <h3 class="sheet-title">Campaign notes</h3><div class="form-grid">${area("Description",c.notes)}${area("Encounter notes",c.encounter)}${area("Resources & contacts",c.resources)}${area("Roleplay",c.roleplay)}${area("Advancement history",c.history||"")}</div>
    <div class="action-row"><button type="submit" class="primary">Save character</button><button type="button" data-action="cancel">Cancel</button></div></form>`;
    updateDerived();if(focus)$("f-Name").focus();
  }
  const val=name=>$("f-"+name)?.value??"";
  function readDraft(){if(!draft||!$("characterForm"))return;const c=draft;
    c.name=text(val("Name"));c.kind=val("Type");c.race=val("Race");c.ancestry=val("Ancestry");c.profession=val("Profession");c.wildCard=val("Role")==="Wild Card";c.advances=num(val("Advances"));c.rank=val("Rank / suggested rank");c.attributes=ATTR.map(a=>val(a));
    for(const a of ["Pace","Parry","Toughness","Size","Armor"])c[a.toLowerCase()]=num(val(a));
    c.parryModifier=num(val("Parry modifier"))||0;c.toughnessModifier=num(val("Toughness modifier"))||0;c.autoStats=$("f-Auto").checked;
    const fields={skills:"Skills",edges:"Edges",hindrances:"Hindrances",abilities:"Special abilities",attacks:"Attacks",gear:"Equipment",notes:"Description",encounter:"Encounter notes",resources:"Resources & contacts",roleplay:"Roleplay",history:"Advancement history"};for(const [k,n] of Object.entries(fields))c[k]=val(n);
    c.bonusAttributes=num(val("Bonus attribute points"))||0;c.bonusSkills=num(val("Bonus skill points"))||0;return c;
  }
  function updateDerived(){if(!draft||!$("characterForm"))return;readDraft();for(const key of ["Parry","Toughness"]){const e=$("f-"+key);e.readOnly=!!draft.autoStats;if(draft.autoStats){const value=derive(draft)[key.toLowerCase()];e.value=value;draft[key.toLowerCase()]=value}}$("f-Role").disabled=draft.kind==="Hero";if(draft.kind==="Hero"){$("f-Role").value="Wild Card";draft.wildCard=true}}
  function audit(c){const p=getProfile(c),base=baseDice(p),max=maximum(p),attrs=c.attributes.map(dieNum),aSpent=attrs.reduce((sum,a,i)=>sum+Math.max(0,a-dieNum(base[i])),0),{skills,invalid}=cleanSkills(c.skills),messages=[];let sSpent=0;const unresolved=[];
    for(const [name,d] of Object.entries(skills)){const linked=LINK[name]??LINK[name.split(" (")[0]],i=ATTR.indexOf(linked),start=CORE.includes(name)?1:0,end=dieNum(d);if(i<0){unresolved.push(name);continue}for(let step=start+1;step<=end;step++)sSpent+=step<=attrs[i]?1:2}
    if(seedMap.has(c.id)||c.advances!==0)messages.push("Experienced/reference character: starting budgets are informational only.");
    else {const aBudget=5+Number(c.bonusAttributes||0),sBudget=12+Number(c.bonusSkills||0);messages.push("Attributes: "+aSpent+" / "+aBudget+" points ("+(aSpent>aBudget?"over budget":aBudget-aSpent+" remaining")+").","Skills: "+sSpent+" / "+sBudget+" points ("+(sSpent>sBudget?"over budget":sBudget-sSpent+" remaining")+").");if(Number(c.bonusAttributes||0)*2+Number(c.bonusSkills||0)>4)messages.push("Bonus points exceed the usual four Hindrance-point pool.")}
    c.attributes.forEach((d,i)=>{if(!validDie(d)||dieNum(d)<dieNum(base[i])||dieNum(d)>dieNum(max[i]))messages.push(ATTR[i]+" is outside the selected race's base/maximum ("+base[i]+" to "+max[i]+").")});
    if(invalid.length)messages.push("Unparsed skill entries: "+invalid.join("; "));
    if(unresolved.length)messages.push("Unrecognized linked attributes: "+unresolved.join(", ")+"; these are not counted.");
    if(!c.autoStats){const d=derive(c);if(c.parry!==d.parry||c.toughness!==d.toughness)messages.push("Manual derived stats differ from basic calculation (Parry "+d.parry+", Toughness "+d.toughness+"). This may be intentional.")}
    messages.push("Review cultural targets, racial grants/limitations, Hindrances, Edge prerequisites, rank, advancement history and equipment with the GM. This is not a complete rules audit.");return messages;
  }
  function renderAudit(){readDraft();$("auditResult").innerHTML="<ul>"+audit(draft).map(m=>"<li>"+esc(m)+"</li>").join("")+"</ul>"}
  function applyTemplate(useProfession){readDraft();const c=draft,p=getProfile(c);if(!p)return;const t=p.professions.find(t=>t.name===c.profession);
    if(useProfession&&!t)return;if(!confirm("Replace attributes, skills and derived stats with this "+(useProfession?"profession template":"race base")+"? Existing Edges, Hindrances and equipment are retained."))return;
    const m=parseMeta(p);c.attributes=baseDice(p);c.pace=m.pace;c.size=m.size;c.armor=m.armor;c.parryModifier=0;c.toughnessModifier=0;c.skills=withCore("");c.autoStats=true;
    if(p.group==="nonhuman"){c.abilities=p.traits;c.templateNote="Race: "+p.name+"; "+p.regionText;}else{c.templateNote="Ancestry: "+p.name+"; "+p.traits;}
    if(useProfession){const dice=t.stats.match(/^((?:d\d+(?:\+\d+)?\/){4}d\d+(?:\+\d+)?)/)?.[1]?.split("/");if(!dice||dice.length!==5){setStatus("Profession template could not be parsed.",true);return;}c.attributes=dice;c.skills=withCore(t.skills);const z=t.stats.slice(t.stats.indexOf(" ")+1).match(/^(\d+)\/(\d+)\/(\d+)/);if(z){c.pace=+z[1];c.parry=+z[2];c.toughness=+z[3];c.autoStats=false;}c.templateNote+="\n"+t.name+": "+t.stats+"; optional Edge / typical gear: "+t.suggestion+" (not granted)."+(p.group==="nonhuman"&&c.ancestry!==p.defaultRegion?" Alternate regional ancestry: recalculate cultural targets and costs.":"");}
    dirty=true;renderDraft();renderAudit();setStatus(useProfession?"Profession template loaded. Review before saving.":"Race base loaded. Allocate attributes and skills before saving.");
  }
  function begin(kind){if(!switchAllowed())return;draft=fresh(kind);selected=draft.id;dirty=false;renderList();renderDraft(true);$("sheetPane").scrollIntoView({block:"nearest"})}
  function edit(r,duplicate=false){if(!switchAllowed())return;draft=cp(r);if(duplicate){draft.id=newId();draft.name=r.name+" (copy)";draft.seed=false;draft.sourcePage=null;draft.source="";draft.image=safeImage(r);selected=draft.id;}else selected=r.id;dirty=duplicate;renderList();renderDraft(true)}
  async function save(e){e.preventDefault();readDraft();if(!draft.name){setStatus("Please enter a name.",true);return}if(!draft.attributes.every(validDie)){setStatus("Enter valid attribute dice.",true);return}if(draft.kind==="Hero")draft.wildCard=true;const r=cp(draft);const next=records.filter(x=>x.id!==r.id);next.push(r);const ok=await saveStore(next);if(!ok){dirty=true;return}dirty=false;draft=null;selected=r.id;renderList();renderSheet(lookup(r.id));setStatus(r.name+" saved to the shared campaign database.")}
  function download(obj,name){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  function exportBackup(){download({format:"pellucidar-character-backup",version:1,campaignName:"Pellucidar: Beyond the Wasteland",records:library()}, "Pellucidar_Characters_Backup.json");setStatus("Backup exported (all current character records).")}
  function fromAppRecord(r){const attrs=ATTR.map(a=>text(r[a.toLowerCase()]));return {...fresh(r.kind==="Player Character"||r.kind==="Hero"?"Hero":"NPC"),name:text(r.name),wildCard:!!r.wildCard,race:text(r.race)||"Human",ancestry:text(r.culturalBackground),profession:text(r.profession),attributes:attrs,pace:num(r.pace),parry:num(r.parry),toughness:num(r.toughness),size:num(r.size),armor:num(r.armor),skills:text(r.skills),attacks:text(r.attacks),gear:text(r.gear),edges:text(r.edges),hindrances:text(r.hindrances),abilities:text(r.abilities),notes:text(r.notes),history:text(r.advancementHistory),advances:num(r.advances),rank:rank(num(r.advances)),autoStats:false,parryModifier:num(r.parryModifier)||0,toughnessModifier:num(r.toughnessModifier)||0}}
  function sanitize(r){if(!r||typeof r!=="object"||typeof r.name!=="string"||!r.name.trim()||!["NPC","Hero"].includes(r.kind)||!Array.isArray(r.attributes)||r.attributes.length!==5||!r.attributes.every(validDie))throw Error("Invalid character record.");const base=fresh(r.kind),o={};for(const key of Object.keys(base))o[key]=Object.hasOwn(r,key)?r[key]:base[key];for(const key of ["sourcePage","templateNote"])if(Object.hasOwn(r,key))o[key]=r[key];o.name=text(o.name).slice(0,120);o.id=text(o.id)||newId();if(!/^[a-zA-Z0-9_-]{1,100}$/.test(o.id))o.id=newId();o.image=safeImage(o);o.seed=seedMap.has(o.id);o.wildCard=o.kind==="Hero"||!!o.wildCard;
    for(const k of ["pace","parry","toughness","size","armor","advances","parryModifier","toughnessModifier","bonusAttributes","bonusSkills"])if(o[k]!==null&&!Number.isFinite(Number(o[k])))throw Error("Invalid numeric field: "+k);else if(o[k]!==null)o[k]=Number(o[k]);
    for(const k of Object.keys(o))if(typeof base[k]==="string"&&typeof o[k]!=="string")o[k]=text(o[k]);return o}
  async function importBackup(e){const file=e.target.files[0];e.target.value="";if(!file)return;if(!switchAllowed())return;try{if(file.size>5_000_000)throw Error("Backup is too large.");const data=JSON.parse(await file.text());let recs;if(data.format==="pellucidar-character-backup"&&data.version===1)recs=data.records.map(sanitize);else if(data.schemaVersion===3&&Array.isArray(data.records))recs=data.records.filter(r=>["NPC","Non-Player Character","Player Character","Hero"].includes(r.kind)).map(fromAppRecord).map(sanitize);else throw Error("Use a Pellucidar character backup or a compatible GM Assistant schemaVersion 3 backup.");if(!recs.length)throw Error("No character records found.");if(!confirm("Import "+recs.length+" characters into the shared campaign database? Matching record IDs will be replaced; other records are retained."))return;
    const merged=new Map(records.map(r=>[r.id,r]));for(const r of recs){const seed=seedMap.get(r.id);if(seed&&JSON.stringify(seed)===JSON.stringify(r))continue;merged.set(r.id,r)}if(await saveStore([...merged.values()])){dirty=false;draft=null;selected="";setStatus("Imported "+recs.length+" records into the shared campaign database.");renderList();renderSheet(null);}
    }catch(err){setStatus("Import failed: "+err.message,true)}}
  async function handleAction(action){const r=lookup(selected);if(action==="edit"&&r)edit(r);if(action==="duplicate"&&r)edit(r,true);if(action==="print")window.print();if(action==="export"&&r)download({format:"pellucidar-character-backup",version:1,records:[r]},r.name.replace(/[^A-Za-z0-9_-]+/g,"_")+".json");
    if(action==="delete"&&r&&!seedMap.has(r.id)&&confirm("Delete "+r.name+" from the shared campaign database? Export a backup first if you want to keep it.")){if(await saveStore(records.filter(x=>x.id!==r.id))){selected="";renderList();renderSheet(null);setStatus("Character deleted from campaign database.")}}
    if(action==="restore"&&r&&seedMap.has(r.id)&&confirm("Discard shared edits and restore the original Volume III profile?")){if(await saveStore(records.filter(x=>x.id!==r.id))){renderList();renderSheet(lookup(r.id));setStatus("Original profile restored.")}}
    if(action==="cancel"&&switchAllowed()){draft=null;dirty=false;renderSheet(r);renderList()}
    if(action==="race-base")applyTemplate(false);if(action==="profession-template")applyTemplate(true);if(action==="audit")renderAudit();
  }
  let controlHero="";
  function renderManagement(){
    const s=PCA.current?.state;
    if(!s)return;
    const heroes=library().filter(r=>r.kind==="Hero");
    const players=PCA.current.players||[];
    if(!heroes.some(r=>r.id===controlHero))controlHero=heroes[0]?.id||"";
    const current=heroes.find(r=>r.id===controlHero);
    if(!current){$("gmControl").innerHTML='<h2>Player access and advances</h2><p>Create a Hero first, then assign that Hero to a WordPress account with the Pellucidar Player role.</p>';return}
    const owner=s.assignments[controlHero]||0,req=s.requests[controlHero],granted=s.grants[controlHero]===true,pending=req?.status==="pending";
    const pendingHeroes=heroes.filter(r=>s.requests[r.id]?.status==="pending");
    const playerOpts='<option value="0"'+(!owner?' selected':'')+'>Unassigned</option>'+players.map(u=>'<option value="'+Number(u.id)+'"'+(owner===u.id?' selected':'')+'>'+esc(u.name)+'</option>').join("");
    const heroOpts=heroes.map(h=>'<option value="'+esc(h.id)+'"'+(h.id===controlHero?' selected':'')+'>'+esc(h.name)+(s.requests[h.id]?.status==="pending"?' — REVIEW REQUIRED':'')+'</option>').join("");
    $("gmControl").innerHTML='<h2>Player access and advances</h2><p class="control-caption">Assign a Hero to one player. Grant one advance at a time; the authorization is consumed when the player submits a proposal. Pending requests: '+pendingHeroes.length+'</p>'+
      '<div class="review-grid"><div><label for="controlHero">Hero</label><select id="controlHero">'+heroOpts+'</select><label for="controlOwner">Player account</label><select id="controlOwner">'+playerOpts+'</select><button data-gm="assign" '+(pending?'disabled':'')+'>Save assignment</button></div>'+
      '<div><p><strong>'+esc(current.name)+'</strong></p><p>'+(!owner?'Not assigned to a player.':granted?'One Advance authorized.':pending?'Awaiting GM review.':'Advance not authorized.')+'</p><div class="action-row"><button data-gm="grant" class="advance-ready" '+(!owner||granted||pending?'disabled':'')+'>Authorize one Advance</button><button data-gm="revoke" '+(!granted?'disabled':'')+'>Revoke unused authorization</button></div></div></div>'+
      (req?'<div class="gm-review-box"><h3>'+esc(req.status==='pending'?'Pending advance':'Most recent advance')+'</h3><p><strong>'+esc(req.type)+'</strong> · '+esc(req.status)+'</p><p class="request-note">'+esc(req.details)+'</p>'+(pending?'<p>Review the rule requirements. If valid, use Edit character to apply the changes and set the Advance count from '+Number(req.baseAdvances)+' to '+(Number(req.baseAdvances)+1)+', then save. Mark applied only after that save.</p><label class="field">GM feedback (optional)<textarea id="reviewResponse" maxlength="1000"></textarea></label><div class="action-row"><button data-gm="apply" class="primary">Mark applied</button><button data-gm="decline">Decline request</button></div>':req.response?'<p class="request-note">Feedback: '+esc(req.response)+'</p>':'')+'</div>':'');
  }
  async function manage(action){
    if(dirty){setStatus("Save or cancel the open character edit before changing player authorizations.",true);return}
    const r=library().find(x=>x.id===controlHero);if(!r)return;
    const payload={id:r.id};let command;
    if(action==="assign"){payload.owner=Number($("controlOwner").value);command="gm_assign";if(!confirm("Save player assignment for "+r.name+"? This changes who can view the Hero."))return}
    if(action==="grant"||action==="revoke"){command="gm_grant";payload.enabled=action==="grant"}
    if(action==="apply"||action==="decline"){command="gm_review";payload.decision=action==="apply"?"applied":"declined";payload.response=$("reviewResponse")?.value||""}
    if(!command)return;
    setBusy(true);
    try{await PCA.command(command,payload);syncState();renderList();renderSheet(lookup(selected));setStatus("Player access or advancement updated.")}
    catch(e){setStatus(e.message,true)}
    finally{setBusy(false)}
  }
  async function reloadShared(){
    if(!switchAllowed())return;
    setBusy(true);
    try{await PCA.command("get");syncState();draft=null;dirty=false;renderList();const first=lookup(selected)||library()[0];if(first){selected=first.id;renderList();renderSheet(first)}else renderSheet(null);setStatus("Shared campaign records loaded.")}catch(e){setStatus(e.message,true)}finally{setBusy(false)}
  }
  async function init(){
    $("gmControl").addEventListener("change",e=>{if(e.target.id==="controlHero"){controlHero=e.target.value;renderManagement()}});
    $("gmControl").addEventListener("click",e=>{const b=e.target.closest("[data-gm]");if(b)manage(b.dataset.gm)});
    $("reloadState").addEventListener("click",reloadShared);
    $("characterList").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(b)show(b.dataset.id)});
    document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));renderList()}));
    $("search").addEventListener("input",renderList);$("newHero").addEventListener("click",()=>begin("Hero"));$("newNpc").addEventListener("click",()=>begin("NPC"));$("exportBackup").addEventListener("click",exportBackup);$("importBackup").addEventListener("change",importBackup);
    $("sheet").addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(b){e.preventDefault();handleAction(b.dataset.action)}});
    $("sheet").addEventListener("submit",e=>{if(e.target.id==="characterForm")save(e)});
    $("sheet").addEventListener("input",e=>{if(draft&&e.target.id?.startsWith("f-")){dirty=true;updateDerived()}});
    $("sheet").addEventListener("change",e=>{if(!draft||!e.target.id?.startsWith("f-"))return;dirty=true;readDraft();if(e.target.id==="f-Race"){const p=profiles.find(p=>p.name===draft.race);draft.ancestry=p?.defaultRegion||"";draft.profession="";renderDraft();setStatus("Race selected. Apply race base or a matching profession template to use its starting statistics.");}else if(e.target.id==="f-Ancestry"){draft.profession="";renderDraft()}else if(e.target.id==="f-Profession"){renderDraft()}else if(e.target.id==="f-Advances"){draft.rank=rank(draft.advances);$("f-Rank / suggested rank").value=draft.rank}updateDerived()});
    window.addEventListener("beforeunload",e=>{if(dirty||!persistent){e.preventDefault();e.returnValue=""}});
    await reloadShared();
  }
  // Pure functions exposed only to the offline test harness, not required by the UI.
  if(typeof document==="undefined"){globalThis.PELLUCIDAR_TEST={audit,derive,baseDice,maximum,rank,cleanSkills,withCore,fromAppRecord,sanitize,fresh,getProfile,parseMeta};return;}
  init();
})();
