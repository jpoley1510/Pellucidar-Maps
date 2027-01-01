(() => {
'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ATTR=['Agility','Smarts','Spirit','Strength','Vigor'];
let selected='', advancing=false;
function message(s,error=false){$('playerStatus').textContent=s;$('playerStatus').classList.toggle('status-error',error)}
function setBusy(value){$('playerMain').setAttribute('aria-busy',String(value));$('playerMain').inert=value}
const section=(k,v)=>v?'<section class="sheet-section"><h3 class="section-label">'+esc(k)+'</h3><p>'+esc(v)+'</p></section>':'';
const stat=(k,v)=>'<div class="stat"><span>'+esc(k)+'</span><b>'+esc(v??'—')+'</b></div>';
function render(){const s=PCA.current.state;
 if(!s.records.some(x=>x.id===selected)){selected=s.records[0]?.id||'';advancing=false}
 $('playerList').innerHTML=s.records.map(c=>'<button class="char-card" data-id="'+esc(c.id)+'" aria-current="'+(c.id===selected)+'"><span class="initials">'+esc(c.name.slice(0,2).toUpperCase())+'</span><span><strong>'+esc(c.name)+'</strong><small>'+esc(c.rank||'Hero')+'</small><small>'+esc(c.ancestry||c.race||'')+'</small></span></button>').join('')||'<div class="empty">No Heroes have been assigned to your account yet.</div>';
 const r=s.records.find(x=>x.id===selected);
 if(!r){$('playerSheet').innerHTML='<div class="empty"><h2>Welcome, adventurer</h2><p>Your GM will assign your character here.</p></div>';return}
 const req=s.requests[r.id], ready=s.grants[r.id]===true&&req?.status!=='pending';
 if(!ready)advancing=false;
 $('playerSheet').innerHTML='<div class="sheet-head no-art"><div><p class="eyebrow">'+esc(r.rank||'Hero')+' • Wild Card</p><h2>'+esc(r.name)+'</h2><p>'+esc([r.race,r.ancestry,r.profession].filter(Boolean).join(' · '))+'</p></div></div>'+
 '<div class="action-row sheet-actions"><button id="playerPrint">Print sheet</button><button id="advanceButton" '+(ready?'class="advance-ready"':'disabled')+'>'+(ready?'Advance':req?.status==='pending'?'Awaiting GM review':'Advance locked')+'</button></div>'+
 '<h3 class="sheet-title">Attributes</h3><div class="stats">'+ATTR.map((a,i)=>stat(a,r.attributes[i])).join('')+'</div><h3 class="sheet-title">Derived statistics</h3><div class="stats secondary">'+[['Pace',r.pace],['Parry',r.parry],['Toughness',r.toughness],['Size',r.size],['Armor',r.armor]].map(([a,b])=>stat(a,b)).join('')+'</div>'+
 section('Skills',r.skills)+section('Edges',r.edges)+section('Hindrances',r.hindrances)+section('Special abilities',r.abilities)+section('Attacks',r.attacks)+section('Equipment',r.gear)+section('Advances',String(r.advances??0))+section('Advancement history',r.history)+
 '<section class="advance-panel"><h3>Advancement</h3>'+
 (req?'<p><strong>Most recent request: '+esc(req.status)+'</strong><br>'+esc(req.type)+' — '+esc(req.details)+'</p>'+(req.response?'<p class="request-note">GM feedback: '+esc(req.response)+'</p>':''):'')+
 (ready?'<p>Your GM has authorized one advancement. Choose an option and describe your changes for review.</p>':req?.status==='pending'?'<p>Your proposal is waiting for the GM to review and update your sheet.</p>':'<p>Your GM has not authorized another Advance yet.</p>')+
 (advancing?'<form id="advanceForm"><label class="field">Advance type<select id="advanceType"><option>Edge</option><option>Attribute</option><option>Skill(s)</option><option>Hindrance</option></select></label><label class="field">Proposed change<textarea id="advanceDetails" required maxlength="1000" placeholder="Name the Edge, attribute increase, skill changes or Hindrance. Include prerequisites when relevant."></textarea></label><div class="action-row"><button class="advance-ready" type="submit">Submit for GM review</button><button type="button" id="advanceCancel">Cancel</button></div><p class="control-caption">This consumes one authorization. Your sheet changes only after the GM reviews the proposal.</p></form>':'')+'</section>';
 $('playerPrint').onclick=()=>window.print();
 $('advanceButton').onclick=()=>{advancing=true;render();$('advanceType').focus()};
 if($('advanceCancel'))$('advanceCancel').onclick=()=>{advancing=false;render()};
 if($('advanceForm'))$('advanceForm').onsubmit=async e=>{e.preventDefault();const details=$('advanceDetails').value.trim();if(!details)return;setBusy(true);try {await PCA.command('player_request',{id:r.id,type:$('advanceType').value,details});advancing=false;render();message('Advance submitted for GM review.');}catch(err){message(err.message,true)}finally{setBusy(false)}};
}
async function refresh(){setBusy(true);try{await PCA.command('get');render();message('Campaign records loaded.')}catch(e){message(e.message,true)}finally{setBusy(false)}}
$('playerList').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b){selected=b.dataset.id;advancing=false;render()}});
$('playerRefresh').onclick=()=>{if(!advancing||confirm('Discard the unsubmitted proposal?')){advancing=false;refresh()}};
refresh();
})();
