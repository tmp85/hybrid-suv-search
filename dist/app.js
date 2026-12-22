import {rankVehicles,listingState,isArchived,validateDataset,GROUP_LABELS,titleKind} from './inventory.js';
import {museRows,museDate} from './muse-snapshot.js';
import {MUSE_URL,marketplaces,museVehicles,deduplicate,parseMuseJson,mergeMuseReport,MUSE_FEED_URL} from './sources.js';
import {seed,defaultCriteria,snapshot,CRITERIA_VERSION} from './data.js';
import {photosFor} from './photos.js';
import {originalListing} from './listings.js';
import {STATES,money,number,escapeHtml as e,safeUrl,filterVehicles,parseImport,mergeObservations,latestHermes,latestObservation,vehicleKey,validVin,facebookItemId,canonicalListingUrl,markdownExport} from './core.js';
const $=s=>document.querySelector(s);
const KEY='next-mile-workspace-v1';
const paths={
 spark:'m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 compare:'M4 5h16 M4 12h16 M4 19h16 M8 2v6 M16 9v6 M8 16v6',
 map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
 clock:'M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 leaf:'M20 3c-9-1-17 4-15 12 5 7 17 0 15-12 M4 21 15 9 M8 12l1 5',
 sliders:'M4 6h16 M4 18h16 M4 12h16 M8 3v6 M16 9v6 M8 15v6',
 file:'M14 2H5v20h14V7Z M14 2v6h5 M8 12h8 M8 16h7',
 lock:'M5 11h14v10H5Z M8 11V7a4 4 0 0 1 8 0v4 M12 15v2',
 import:'M12 3v12 m-5-5 5 5 5-5 M4 15v6h16v-6',
 download:'M12 3v12 m-4-4 4 4 4-4 M4 17v4h16v-4',
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 m-5-5-2 7-7 3 3-7Z',
 flag:'M5 21V3c6-5 8 5 15 0v10c-7 5-9-5-15 0',
 info:'M12 11v6 M12 7h.01 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 list:'M8 5h13 M8 12h13 M8 19h13 M3 5h.01 M3 12h.01 M3 19h.01',
 search:'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 check:'m5 12 4 4L19 6',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 heart:'M20 5c-4-4-8 1-8 1S8 1 4 5c-6 7 8 15 8 15s14-8 8-15Z',
 wheel:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 12v9 M6 5l6 7 6-7',
 seat:'M7 3v10h9v6 M5 15v6h13 M9 6h5v5',
 bolt:'m13 2-9 12h7l-1 8 10-13h-8z',
 shield:'m12 2 8 4v6c0 5-8 10-8 10s-8-5-8-10V6z m-4 10 3 3 5-6',
 eyeoff:'M3 3l18 18 M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.6 M6.5 7.6A16 16 0 0 0 2.5 12s3.5 6 9.5 6c1.6 0 3-.4 4.2-1 M9.9 9.9a3 3 0 0 0 4.2 4.2',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-3c0-6 16-6 16 0v3'
};
const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[name]||paths.info)+'"/></svg>';
function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});}
hydrateIcons();
const initial=()=>({version:1,vehicles:structuredClone(seed),criteria:structuredClone(defaultCriteria),notes:{},decisions:{},favorites:[],selected:[],hidden:[],criteriaVersion:CRITERIA_VERSION});
let state=initial(),criteriaReset=false;
try{localStorage.removeItem(KEY+'-inventory');}catch{}
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.version===1&&Array.isArray(saved.vehicles)){
 // Filters saved under earlier buyer criteria reset once. Notes, favorites and decisions are kept.
 const current=saved.criteriaVersion===CRITERIA_VERSION;criteriaReset=!current;
 state={...state,...saved,vehicles:saved.vehicles.length?saved.vehicles:state.vehicles,criteria:current?{...defaultCriteria,...saved.criteria}:structuredClone(defaultCriteria),criteriaVersion:CRITERIA_VERSION,hidden:Array.isArray(saved.hidden)?saved.hidden.filter(k=>typeof k==='string'):[]};}}catch{}
const recovered=deduplicate(state.vehicles);state.vehicles=recovered.vehicles;
for(const [oldKey,newKey] of Object.entries(recovered.aliases)){if(oldKey===newKey)continue;for(const field of ['notes','decisions'])if(state[field][oldKey]&&!state[field][newKey])state[field][newKey]=state[field][oldKey];for(const field of ['favorites','selected','hidden'])state[field]=[...new Set(state[field].map(k=>k===oldKey?newKey:k))];}
let view='shortlist',homeTab='all',homeLimit=12,layout='cards',allStage='all',compareTab='vehicles',compareSource='Hermes',importMode='json',activeVin=null,toastTimer;
// Research data reloads from the published inventory, so only the buyer's own entries are stored.
// Keeping full copies exceeded Safari's storage limit and stopped notes from saving.
const userVehicle=v=>(v.imported===true&&!v.discoveryAgents)||(v.observations||[]).some(o=>['Manual','Hermes'].includes(o.source));
function persist(){try{localStorage.setItem(KEY,JSON.stringify({...state,vehicles:state.vehicles.filter(userVehicle)}));}catch{toast('Browser storage is full or unavailable. Export a backup to keep your work.');}}
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4500);}
const pill=(text,color='green')=>'<span class="pill '+color+'">'+e(text)+'</span>';
const decision=v=>state.decisions[vehicleKey(v)]||v.status;
const vehicleTitle=v=>[v.year,v.name,v.trim].filter(Boolean).join(' ');
// Dates are shown in Arizona time; timestamps arrive in UTC and would otherwise read a day ahead in the evening.
const dateLabel=d=>{if(!d)return 'Unknown date';const s=String(d),t=/T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(s)?new Date(s):new Date(s.slice(0,10)+'T12:00:00-07:00');return Number.isNaN(t.getTime())?'Unknown date':t.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/Phoenix'});};
const sourceLink=(s,cls='')=>safeUrl(s.url)?'<a class="'+cls+'" href="'+e(safeUrl(s.url))+'" target="_blank" rel="noopener noreferrer">'+e(s.label)+' <span>↗</span></a>':'';
const sourceTags=v=>'<div class="source-tags">'+marketplaces(v).map(label=>pill(label,'blue')).join('')+(v.discoveryAgents||[v.origin||'ChatGPT historical']).map(a=>pill(a,'gray')).join('')+'</div>';
const statusLabels={verified_active:'Verified active',awaiting_verification:'New · awaiting verification',stale:'Stale · requires recheck',confirmed_unavailable:'Confirmed unavailable',excluded:'Excluded · history / criteria'};
const statusPill=v=>{const status=listingState(v);return pill(statusLabels[status]||'Awaiting verification',status==='verified_active'?'green':isArchived(v)?'gray':'amber');};
function priceDrop(v){return Number(v.priceDrop)>0?'<span class="pill green">↓ '+money(v.priceDrop)+' recorded price drop</span>':'';}

function photoEmpty(hidden=false){
 return '<div class="photo-empty" '+(hidden?'hidden':'')+'><span>'+icon('grid')+'</span><strong>No verified listing photo</strong><small>Open the source listing to check for images.</small></div>';
}
function photoCover(v){
 const photos=photosFor(v),key=e(vehicleKey(v));
 return '<div class="photo-cover listing-photo-frame">'+photoEmpty(!!photos)+(photos?'<button class="photo-open" data-detail="'+key+'" aria-label="View '+e(vehicleTitle(v))+' listing photos"><img class="listing-photo" src="'+e(photos.items[0])+'" alt="'+e(vehicleTitle(v))+' — photo from its listing" loading="lazy" decoding="async" width="1200" height="800" referrerpolicy="no-referrer"></button><span class="photo-credit">'+(photos.verified||/^Photo recorded by/.test(photos.sourceLabel)?'LISTING PHOTO':'AGENT-SUPPLIED PHOTO')+' · '+photos.items.length+' PHOTO'+(photos.items.length===1?'':'S')+' ↗</span>':'')+'</div>';
}
function photoGallery(v){
 const photos=photosFor(v);if(!photos)return '<section class="detail-block"><div class="cb-detail-art"><div class="cb-art">'+illustration(v)+'</div></div><p class="form-hint">No photo has been recorded from this listing yet. Open the listing to see the car.</p></section>';
 return '<section class="listing-gallery detail-block" aria-label="Vehicle listing photos"><div class="gallery-main listing-photo-frame">'+photoEmpty(true)+'<a href="'+e(photos.items[0])+'" target="_blank" rel="noopener noreferrer" aria-label="Open full-size listing photo"><img class="listing-photo" src="'+e(photos.items[0])+'" alt="'+e(vehicleTitle(v))+' — listing photo 1 of '+photos.items.length+'" width="1200" height="800" referrerpolicy="no-referrer"></a><span class="gallery-enlarge">Open full size ↗</span></div>'+(photos.items.length>1?'<div class="gallery-thumbnails" aria-label="Choose a photo">'+photos.items.map((url,i)=>'<button data-gallery-photo="'+i+'" aria-label="Show listing photo '+(i+1)+' of '+photos.items.length+'" aria-pressed="'+(i===0)+'"><img src="'+e(url)+'" alt="" loading="lazy" width="120" height="80" referrerpolicy="no-referrer"></button>').join('')+'</div>':'')+'<div class="gallery-caption">'+sourceLink({label:photos.sourceLabel,url:photos.sourceUrl})+'<span>'+(photos.verified?(v.vin?'Matched to this VIN · collected ':'Matched to this listing · collected '):'Supplied image · checked ')+e(dateLabel(photos.checkedAt))+'</span></div></section>';
}
document.addEventListener('error',ev=>{
 const img=ev.target;if(!(img instanceof HTMLImageElement)||!img.classList.contains('listing-photo'))return;
 img.hidden=true;const frame=img.closest('.listing-photo-frame');if(!frame)return;
 frame.querySelector('.photo-empty').hidden=false;
 frame.querySelector('.photo-credit,.gallery-enlarge')?.setAttribute('hidden','');
},true);
function listingAction(v){
 const listing=originalListing(v),title=e(vehicleTitle(v));
 return '<div class="listing-action">'+(listing?'<a class="listing-button" href="'+e(listing.url)+'" target="_blank" rel="noopener noreferrer" aria-label="View Original Listing for '+title+' (opens in a new tab)">View Original Listing <span aria-hidden="true">↗</span></a><small class="listing-hint">'+e(new URL(listing.url).hostname.replace(/^www\./,''))+' · Recorded direct URL; availability follows the dated evidence</small>':'<button class="listing-button unavailable" type="button" disabled>Original listing unavailable</button><small class="listing-hint">No verified direct listing link. See Evidence &amp; details.</small>')+'</div>';
}
function card(v){
 const selected=state.selected.includes(vehicleKey(v)),fav=state.favorites.includes(vehicleKey(v)),h=latestHermes(v),m=latestObservation(v,'Muse');
 return '<article class="vehicle-card" data-vehicle-id="'+e(vehicleKey(v))+'"><div class="vehicle-art '+e(v.color||'sage')+'">'+photoCover(v)+'<div class="rank-tag">'+icon(decision(v)==='shortlist'?'spark':'search')+e(isArchived(v)?'ARCHIVED RESEARCH':'RESEARCH SCORE '+(v.score??'—'))+'</div><button class="save-button '+(fav?'saved':'')+'" data-favorite="'+vehicleKey(v)+'" aria-label="'+(fav?'Unsave':'Save')+' '+e(v.name)+'" aria-pressed="'+fav+'">'+icon('heart')+'</button></div><div class="card-body">'+sourceTags(v)+'<div class="card-topline">'+statusPill(v)+'<span class="location">'+icon('pin')+e(v.city)+', '+e(v.state)+'</span></div><h3>'+e(v.year||'')+' '+e(v.name)+'</h3><div class="trim-line"><span>'+e(v.trim)+'</span><i class="mini-dot"></i><span>'+e(v.type==='PHEV'?'Plug-in hybrid':v.type==='HEV'?'Full hybrid':'Powertrain unverified')+'</span></div><div class="price-row"><div><strong>'+money(v.price)+'</strong><small>'+(v.status==='removed'?'LAST RECORDED PRICE':v.fees==null?'FEE INCLUSION NEEDS CHECKING':'KNOWN DEALER FEES INCLUDED')+'</small></div><div class="mileage"><strong>'+number(v.mileage)+'</strong><small>MILES</small></div></div>'+priceDrop(v)+listingAction(v)+'<div class="spec-row"><span>'+icon('wheel')+e(v.drive)+'</span><span>'+icon('seat')+(v.rows?e(v.rows)+' rows':'Rows unknown')+'</span><span>'+icon('bolt')+e(v.type)+'</span>'+(h?'<span>'+icon('compare')+'Hermes observation</span>':'')+(m?'<span>'+icon('compare')+'Muse report</span>':'')+(!v.vin?'<span>VIN unknown</span>':'')+'</div><div class="history-points"><span>'+icon('shield')+e(v.title)+'</span><span>'+icon('user')+e(v.owners==null?'Owners unknown':v.owners+' owner reported')+'</span></div><p class="concern-line">'+icon('info')+e(v.unknowns?.slice(0,2).join(' · ')||'Verification pending')+'</p><div class="checked-line"><span>'+e(v.availability)+'</span><span>Last verified '+e(v.lastVerified?dateLabel(v.lastVerified):'Not yet')+'</span></div></div><div class="card-foot"><label class="check-label"><input type="checkbox" data-select="'+vehicleKey(v)+'" '+(selected?'checked':'')+'> Compare</label><button class="text-button" data-detail="'+vehicleKey(v)+'">Evidence &amp; details <span aria-hidden="true">↗</span></button></div></article>';
}
function table(vs){return '<div class="table-scroll" style="grid-column:1/-1"><table class="results-table"><thead><tr><th>Compare</th><th>Vehicle</th><th>Price / miles</th><th>Location</th><th>Evidence</th><th></th></tr></thead><tbody>'+vs.map(v=>'<tr><td><input type="checkbox" data-select="'+vehicleKey(v)+'" aria-label="Compare '+e(v.name)+'" '+(state.selected.includes(vehicleKey(v))?'checked':'')+'></td><td><strong>'+e(v.year)+' '+e(v.name)+'</strong>'+sourceTags(v)+'<small>'+e(v.trim)+' · '+e(v.drive)+' · '+e(v.rows||'?')+' rows</small></td><td><strong>'+money(v.price)+'</strong><small>'+number(v.mileage)+' miles</small>'+listingAction(v)+'</td><td>'+e(v.city)+', '+e(v.state)+'</td><td>'+statusPill(v)+'<small>'+e(v.availability)+' · '+e(dateLabel(v.checked))+'</small></td><td><button class="text-button" data-detail="'+vehicleKey(v)+'">Evidence &amp; details ↗</button></td></tr>').join('')+'</tbody></table></div>';}
function render(){
 state.vehicles=rankVehicles(state.vehicles);renderHealth();
 $('#navShortlist').textContent=homePool().filter(v=>v.tier!=='old').length;$('#navSaved').textContent=state.favorites.length;$('#navHidden').textContent=state.hidden.length;$('#navCompare').textContent=state.selected.length;
 $('#navAll').textContent=state.vehicles.length;
 $('#metricShortlist').textContent=state.vehicles.filter(v=>!isArchived(v)&&decision(v)==='shortlist').length;
 $('#metricAll').textContent=state.vehicles.length;
 $('#metricHermes').textContent=state.vehicles.filter(v=>latestHermes(v)&&!v.imported).length||'—';
 $('#metricGap').textContent=STATES.reduce((a,b)=>state.vehicles.filter(v=>v.state===a).length<=state.vehicles.filter(v=>v.state===b).length?a:b);
 $('#heroBudget').textContent=(state.criteria.minPrice?money(state.criteria.minPrice)+'–'+money(state.criteria.maxPrice):'Up to '+money(state.criteria.maxPrice));
 $('#heroStates').textContent=state.criteria.states.length+' western states';
 $('#stateFilters').innerHTML=STATES.map(s=>'<button class="state-button '+(state.criteria.states.includes(s)?'selected':'')+'" data-state="'+s+'" aria-pressed="'+state.criteria.states.includes(s)+'">'+s+'</button>').join('');
 const sources=[...new Set(state.vehicles.flatMap(marketplaces))].sort();$('#sourceFilter').innerHTML='<option value="all">All sources</option>'+sources.map(s=>'<option value="'+e(s)+'">'+e(s)+'</option>').join('');$('#sourceFilter').value=state.criteria.source||'all';$('#includeUnknown').checked=state.criteria.includeUnknown!==false;
 $('#searchInput').value=state.criteria.query;$('#sortSelect').value=state.criteria.sort;
 const labels={shortlist:'Shortlist',saved:'Saved',hidden:'Hidden',all:'All discoveries',compare:'Compare',coverage:'Search coverage',history:'Research history'};
 $('#breadcrumb').textContent=labels[view];document.title=labels[view]+' · hybrid search';
 document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 const resultsView=view==='all',homeView=['shortlist','saved','hidden'].includes(view),intro=view==='shortlist'||resultsView;
 $('#homeSection').hidden=!homeView;$('#resultsSection').hidden=!resultsView;$('#bottomNotes').hidden=!resultsView;$('.hero').hidden=!intro;
 $('#metricsSection').hidden=!resultsView;$('#dataHealth').hidden=!resultsView;$('.evidence-banner').hidden=!intro;
 $('#compareSection').hidden=view!=='compare';$('#coverageSection').hidden=view!=='coverage';$('#historySection').hidden=view!=='history';
 if(homeView)renderHome();if(resultsView)renderResults();if(view==='compare')renderComparison();if(view==='coverage')renderCoverage();if(view==='history')renderHistory();renderDock();
}
function renderResults(){
 const vs=filterVehicles(state.vehicles,state.criteria,allStage,state.decisions);
 $('#sectionTitle').innerHTML=(view==='shortlist'?'The shortlist':'Every discovery')+' <span>'+vs.length+'</span>';
 $('#sectionEyebrow').textContent=view==='shortlist'?'QUALITY OVER QUANTITY':'THE WHOLE PICTURE';
 $('#sectionSubtitle').textContent=view==='shortlist'?'Shared evidence-based ranking across every discovery agent. Availability does not establish clean title.':'Retained leads, unresolved prospects and the vehicles we set aside.';
 const tabs=view==='all'?'<div class="tabs" style="grid-column:1/-1;margin-bottom:0">'+[['all','Active board'],['shortlist','Verified ads'],['watchlist','Needs recheck'],['removed','Archive'],['outside','Outside criteria']].map(([k,l])=>'<button data-stage="'+k+'" class="'+(k===allStage?'active':'')+'">'+l+'</button>').join('')+'</div>':'';
 $('#results').innerHTML=tabs+(vs.length?(layout==='cards'?vs.map(card).join(''):table(vs)):'<div class="empty-state">'+icon('search')+'<h3>No leads match this view.</h3><p>Try a higher mileage limit, another state, or all discoveries.</p><button class="button light" data-reset>Reset filters</button></div>');
 $('#cardsButton').classList.toggle('active',layout==='cards');$('#tableButton').classList.toggle('active',layout==='table');
}
// ---- Combined board: daily pick, shortlist, needs checking, saved, hidden ----
const homeSorts={recommended:(a,b)=>(a.rank??999)-(b.rank??999),price:(a,b)=>(a.price??Infinity)-(b.price??Infinity),mileage:(a,b)=>(a.mileage??Infinity)-(b.mileage??Infinity)};
function passesFilters(v){
 const c=state.criteria;
 if(v.state!=='Unknown'&&!c.states.includes(v.state))return false;
 if(Number.isFinite(v.price)&&(v.price<c.minPrice||v.price>c.maxPrice))return false;
 if(Number.isFinite(v.mileage)&&v.mileage>c.maxMiles)return false;
 if(c.drive!=='all'&&v.drive!==c.drive)return false;
 if(c.type!=='all'&&v.type!==c.type)return false;
 if(c.cleanOnly&&v.title!=='Reported clean')return false;
 return true;
}
function homePool(){return state.vehicles.filter(v=>v.tier&&decision(v)!=='removed'&&!state.hidden.includes(vehicleKey(v))&&passesFilters(v));}
const feeLine=v=>v.sellerType==='private'?'Private seller, no dealer fees':Number.isFinite(v.fees)?(v.fees>0?'Includes '+money(v.fees)+' dealer fees':'No added dealer fees reported'):v.feesIncluded?'Dealer fees included in the price':'Dealer fees not confirmed';
const dropBadge=v=>Number(v.priceDrop)>0?'<span class="cb-drop">↓ '+money(v.priceDrop)+'</span>':'';
const heart=v=>{const k=vehicleKey(v),fav=state.favorites.includes(k);return '<button class="cb-heart '+(fav?'saved':'')+'" data-favorite="'+e(k)+'" aria-label="'+(fav?'Remove from saved: ':'Save ')+e(vehicleTitle(v))+'" aria-pressed="'+fav+'">'+icon('heart')+'</button>';};
// Day a car first appeared in either feed, in Arizona time. Used to tell new finds from re-checked ones.
const azDay=d=>{if(!d)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(d))return d;const t=new Date(d);return Number.isNaN(+t)?'':t.toLocaleDateString('en-CA',{timeZone:'America/Phoenix'});};
const firstSeen=v=>[v.museReport?.firstDiscovered,...(v.observations||[]).map(o=>o.checkedAt),...(v.priceHistory||[]).map(p=>p.date)].map(azDay).filter(Boolean).sort()[0]||'';
const latestReportDay=()=>Object.values(inventory?.sources||{}).map(s=>azDay(s?.reportDate)).filter(Boolean).sort().pop()||'';
const isNew=v=>{const f=firstSeen(v);return !!f&&f===latestReportDay();};
const newBadge=v=>(v.tier==='verified'||isOneAway(v))&&isNew(v)?'<span class="cb-new">New today</span>':'';
// One open item that a phone call or a page visit can settle. A reported accident is a finding, not a pending check.
const isOneAway=v=>v.tier==='check'&&(v.openChecks||[]).length===1&&!/^(?:accident|damage) reported/i.test(v.openChecks[0]);
// Things the buyers asked for, shown only when a feed has confirmed them.
const prefList=v=>[v.sellerType==='private'?'Private seller':null,v.features?.heatedSeats===true?'Heated seats':null,v.features?.carPlay===true?'CarPlay':null].filter(Boolean);
const groupChip=v=>v.group?'<span class="cb-group '+e(v.group)+'">'+e(GROUP_LABELS[v.group])+'</span>':'';
function listingLink(v){const l=originalListing(v);return l?'<a class="cb-link" href="'+e(l.url)+'" target="_blank" rel="noopener noreferrer">View listing <span aria-hidden="true">↗</span></a>':'<span class="cb-link muted">No direct listing link yet</span>';}
const compareBox=v=>'<label class="cb-compare"><input type="checkbox" data-select="'+e(vehicleKey(v))+'" '+(state.selected.includes(vehicleKey(v))?'checked':'')+'> Compare</label>';
// Built from recorded facts only, so it can never say more than the data does.
function pickReason(v,pool){
 const others=pool.filter(x=>x!==v),facts=[],awd=x=>/AWD|4WD/i.test(x.drive||'');
 if(!others.length)facts.push('The only fully verified match right now');
 else{
  const cheapest=others.every(x=>v.price<x.price),fewest=others.every(x=>v.mileage<x.mileage);
  if(cheapest&&fewest)facts.push('Lowest price and fewest miles of the '+pool.length+' verified matches');
  else if(cheapest)facts.push('Lowest price of the '+pool.length+' verified matches');
  else if(fewest)facts.push('Fewest miles of the '+pool.length+' verified matches');
  if(awd(v)&&!others.some(awd))facts.push('The only all-wheel-drive option among them');
  if(others.every(x=>v.year>x.year))facts.push('Newest model year of the group');
  if(!facts.length)facts.push('Best overall balance of price, miles, age and reported history');
 }
 const history=['Clean title reported',v.accidents==='None reported'?'no accidents reported':null,v.owners===1?'one owner':null].filter(Boolean).join(', ');
 const records=/\b(?:documented|invoices available|service records verified)\b/i.test(v.maintenance||'')&&!/unknown|unverified|not documented/i.test(v.maintenance||'');
 return facts.slice(0,2).join('. ')+'. '+history+'. Before travelling, ask for '+(records?'':'service records and ')+'a written out-the-door quote.';
}
// Category artwork from the approved design. It is never presented as a photo of the car.
const ART={suv:{body:'#88aaa3',sky:'#c9e1db',hill:'#709289'},civic:{body:'#7995b9',sky:'#d3e1eb',hill:'#758fa0'},corolla:{body:'#d5a56b',sky:'#efddbf',hill:'#ab8967'},other:{body:'#a9b3a6',sky:'#e3e9df',hill:'#8f9c8c'}};
function illustration(v){
 const suv=!v.group||v.group==='suv',c=ART[v.group]||ART.other;
 const roof=suv?'M149 191 L159 133 Q161 119 184 117 L329 115 Q362 117 421 181':'M124 184 L193 155 Q230 119 298 126 Q350 126 424 182';
 const glass=suv?'M176 138 Q177 131 192 131 L328 130 Q351 130 399 179 L183 174Z':'M183 169 Q222 136 273 136 Q333 130 401 179Z';
 const tire=x=>'<g transform="translate('+x+' 246)"><circle r="43" fill="#14292a"/><circle r="31" fill="#9ca9a8"/><circle r="26" fill="#304141"/>'+Array.from({length:7},(_,i)=>'<path transform="rotate('+i*360/7+')" d="M-4 0L-6-26H3L6 0Z" fill="#d7dfda"/>').join('')+'<circle r="8" fill="#526868"/></g>';
 return '<svg class="cb-illus" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="640" height="360" fill="'+c.sky+'"/><circle cx="484" cy="88" r="53" fill="#fff6d9"/><path d="M0 150L125 62L300 186L422 102L583 173L640 115V300H0Z" fill="'+c.hill+'" opacity=".4"/><path d="M0 214L120 137L220 205L473 134L640 195V305H0" fill="'+c.hill+'"/><path d="M0 234Q130 174 365 233T640 200V320H0" fill="#25493e" opacity=".76"/><path d="M0 247H640V360H0Z" fill="#d8dbce"/><path d="M0 320H150M455 320H640" stroke="#fff9ea" stroke-width="5"/><ellipse cx="321" cy="285" rx="241" ry="16" fill="#182f2a" opacity=".26"/><g transform="translate(-10 0)" stroke-linejoin="round"><path d="'+roof+'L513 194Q546 201 549 230L545 254L106 254Q90 224 105 187Z" fill="'+c.body+'" stroke="#243c3d" stroke-width="5"/><path d="'+glass+'" fill="#254348" stroke="#213434" stroke-width="5"/><path d="M276 131L281 178M216 144L210 176" stroke="'+c.body+'" stroke-width="7"/><path d="M110 202L413 191L514 199" fill="none" stroke="#fff" opacity=".55" stroke-width="4"/><path d="M108 238H543V256H108Z" fill="#283736"/><path d="M109 192L153 190L146 205L105 209Z" fill="#a44a35"/><path d="M490 196L535 205L540 217L503 210Z" fill="#fff8d1"/><path d="M278 180L274 236M399 183L409 237" stroke="#233b40" opacity=".58"/><path d="M244 194H260M306 193H322" stroke="#1c3941" stroke-width="4" stroke-linecap="round"/>'+tire(190)+tire(460)+'</g></svg><span class="cb-illus-tag">Illustration · not this car</span>';
}
// Illustration underneath, listing photo on top when one exists and loads.
const artwork=(v,extra='')=>'<div class="cb-art">'+illustration(v)+(photosFor(v)?photoCover(v):'<button class="cb-art-open" data-detail="'+e(vehicleKey(v))+'" aria-label="Details for '+e(vehicleTitle(v))+'"></button>')+extra+'</div>';
function leadNote(v){
 if(v.tier==='verified')return '<p class="cb-note ok">'+icon('check')+'<span>Listing opened '+e(dateLabel(v.lastVerified))+'. Clean title reported, fees confirmed.'+(firstSeen(v)&&firstSeen(v)<azDay(v.lastVerified)?' On the board since '+e(dateLabel(firstSeen(v)))+'.':'')+'</span></p>';
 if(v.tier==='check')return '<div class="cb-note"><b>To confirm</b><ul>'+(v.openChecks||[]).map(c=>'<li>'+e(c)+'</li>').join('')+'</ul></div>';
 if(v.tier==='branded')return '<div class="cb-note warn"><b>'+e(v.titleBrand||'Title problem reported')+'</b><ul>'+(v.openChecks||[]).map(c=>'<li>'+e(c)+'</li>').join('')+'</ul></div>';
 if(v.tier==='old')return '<p class="cb-note">Not rechecked since '+e(dateLabel(v.lastVerified||v.checked))+'. It may be gone.</p>';
 return '<p class="cb-note">'+(isArchived(v)?'No longer available, or excluded for its history.':'Outside the current search criteria.')+'</p>';
}
function leadCard(v){
 const k=e(vehicleKey(v)),photos=photosFor(v),hidden=state.hidden.includes(vehicleKey(v));
 return '<article class="cb-card" data-vehicle-id="'+k+'">'+artwork(v,groupChip(v)+heart(v))+'<div class="cb-body">'+'<h3>'+e(v.year||'')+' '+e(v.name)+'</h3><p class="cb-meta"><span>'+e(v.trim&&v.trim!==v.name?v.trim:'Trim not listed')+'</span><span>'+icon('pin')+e(v.city)+', '+e(v.state)+'</span></p><div class="cb-price"><strong>'+money(v.price)+'</strong>'+dropBadge(v)+newBadge(v)+'<small>'+e(feeLine(v))+'</small></div><div class="cb-chips"><span>'+number(v.mileage)+' mi</span><span>'+e(v.drive&&v.drive!=='Unknown'?v.drive:'Drive not listed')+'</span><span>'+e(v.type==='PHEV'?'Plug-in hybrid':'Hybrid')+'</span>'+prefList(v).map(p=>'<span class="cb-pref">'+e(p)+'</span>').join('')+'</div>'+leadNote(v)+'<div class="cb-actions">'+compareBox(v)+'<button class="button dark" data-detail="'+k+'">Details <span aria-hidden="true">→</span></button></div><div class="cb-links">'+listingLink(v)+(hidden?'<button class="cb-link" data-unhide="'+k+'">Restore to shortlist</button>':'<button class="cb-link" data-hide="'+k+'">Hide</button>')+'</div></div></article>';
}
function pickCard(v,pool){
 const k=e(vehicleKey(v)),photos=photosFor(v);
 return '<section class="cb-pick" aria-label="Daily pick" data-vehicle-id="'+k+'">'+artwork(v,heart(v))+'<div class="cb-pick-body"><div class="cb-eyebrow"><span>DAILY PICK <i>/</i> '+e((v.city+', '+v.state).toUpperCase())+'</span>'+'</div><h2>'+e(v.year)+' '+e(v.name)+'</h2><p class="cb-pick-meta">'+[v.trim,number(v.mileage)+' mi',v.drive&&v.drive!=='Unknown'?v.drive:null,v.type==='PHEV'?'Plug-in hybrid':'Hybrid',...prefList(v)].filter(Boolean).map(e).join(' · ')+'</p><div class="cb-price"><strong>'+money(v.price)+'</strong>'+dropBadge(v)+newBadge(v)+'<small>'+e(feeLine(v))+'</small></div><p class="cb-pick-reason">'+e(pickReason(v,pool))+'</p><div class="cb-pick-actions"><button class="button cb-lime" data-detail="'+k+'">View details <span aria-hidden="true">→</span></button>'+compareBox(v)+listingLink(v)+'</div></div></section>';
}
function researchLine(){
 if(!inventory)return 'Loading the latest research…';
 const stale=d=>!d||Date.now()-Date.parse(d)>2*86400000,part=(label,s)=>label+' '+(s?.reportDate?dateLabel(s.reportDate):'not yet received')+(s?.reportDate&&stale(s.reportDate)?' (out of date)':'');
 return 'Latest research: '+part('Muse',inventory.sources.muse)+' · '+part('ChatGPT',inventory.sources.independent);
}
function renderHome(){
 const box=$('#homeSection');
 if(view==='saved'||view==='hidden'){
  const saved=view==='saved',vs=(saved?state.favorites:state.hidden).map(k=>state.vehicles.find(v=>vehicleKey(v)===k)).filter(Boolean);
  box.innerHTML=heading(saved?'YOUR FAVORITES':'OUT OF THE WAY, NOT DELETED',saved?'Saved':'Hidden',saved?'Cars you marked with the heart. Kept on this browser only.':'Cars you hid from the shortlist. Restore any of them whenever you like.')+(vs.length?'<div class="cb-grid">'+vs.map(leadCard).join('')+'</div>':'<div class="empty-state"><h3>'+(saved?'Nothing saved yet.':'Nothing hidden.')+'</h3><p>'+(saved?'Tap the heart on any car to keep it here.':'Use Hide on a car to move it out of the shortlist.')+'</p><button class="button light" data-view="shortlist">Back to the shortlist</button></div>');
  return;
 }
 if(!inventory){box.innerHTML='<div class="empty-state"><h3>'+(inventoryMode==='Unavailable'?'The research data could not be loaded.':'Loading the latest research…')+'</h3>'+(inventoryMode==='Unavailable'?'<p>Check your connection and reload the page. Your notes and saved cars are safe.</p>':'')+'</div>';return;}
 const pool=homePool(),current=pool.filter(v=>v.tier!=='old'),inTab=pool.filter(v=>homeTab==='all'||v.group===homeTab);
 const sortKey=homeSorts[state.criteria.sort]?state.criteria.sort:'recommended',sort=homeSorts[sortKey];
 const verified=inTab.filter(v=>v.tier==='verified').sort(homeSorts.recommended),pick=verified[0]||null;
 // Rebuilt and restored titles first: those are what the buyers said they accept.
 const kindOrder=v=>({rebuilt:0,unknown:1,flood:2,salvage:3})[titleKind(v)]??1;
 const feesOnly=v=>v.openChecks[0]==='Dealer fees not confirmed'?0:1;
 const oneAway=inTab.filter(isOneAway).sort((a,b)=>feesOnly(a)-feesOnly(b)||sort(a,b)).slice(0,12),shown=new Set(oneAway.map(vehicleKey));
 const also=verified.slice(1).sort(sort),check=inTab.filter(v=>v.tier==='check'&&!shown.has(vehicleKey(v))).sort(sort),old=inTab.filter(v=>v.tier==='old').sort(sort),branded=inTab.filter(v=>v.tier==='branded').sort((a,b)=>kindOrder(a)-kindOrder(b)||sort(a,b));
 const ok=current.filter(v=>v.tier==='verified');
 const tabs=[['all','All',ok.length],...Object.entries(GROUP_LABELS).map(([k,l])=>[k,l,ok.filter(v=>v.group===k).length])];
 const tabName=homeTab==='all'?'':GROUP_LABELS[homeTab]+' ';
 let html='<div class="cb-bar"><div class="cb-tabs" role="group" aria-label="Vehicle type">'+tabs.map(([k,l,n])=>'<button data-tab="'+k+'" class="'+(k===homeTab?'active':'')+'" aria-pressed="'+(k===homeTab)+'" aria-label="'+l+', '+n+' verified">'+l+' <b>'+n+'</b></button>').join('')+'<span class="cb-tabnote">verified cars</span></div><label class="cb-sort">Sort <select id="homeSort" aria-label="Sort the shortlist">'+[['recommended','Recommended'],['price','Lowest price'],['mileage','Lowest mileage']].map(([k,l])=>'<option value="'+k+'" '+(k===sortKey?'selected':'')+'>'+l+'</option>').join('')+'</select></label></div><p class="cb-status">'+icon('clock')+'<span>'+e(researchLine())+'</span><button class="cb-link" data-view="all">Feed status</button></p>';
 if(pick)html+=pickCard(pick,verified);
 else html+='<section class="cb-nopick"><div class="cb-eyebrow"><span>DAILY PICK</span></div><h2>No fully verified '+e(tabName)+'match today.</h2><p>A pick needs three things: a listing opened in the last week, a clean-title report and confirmed dealer fees. '+(check.length+oneAway.length?(check.length+oneAway.length)+' '+(check.length+oneAway.length===1?'car is':'cars are')+' in range below with something still to confirm.':'Nothing current is in range yet.')+'</p>'+(homeTab==='civic'?'<p>Hybrid Civics in this range are 2025 and 2026 models only, so expect few listings.</p>':'')+'</section>';
 if(also.length)html+='<div class="cb-head"><h2>Also worth a look <span>'+also.length+'</span></h2><p>Verified the same way as the daily pick.</p></div><div class="cb-grid">'+also.map(leadCard).join('')+'</div>';
 if(oneAway.length)html+='<div class="cb-head"><h2>One check away <span>'+oneAway.length+'</span></h2><p>Everything else is confirmed. Dealer fees are the usual gap, so ask for a written out-the-door price.</p></div><div class="cb-grid">'+oneAway.map(leadCard).join('')+'</div>';
 if(check.length)html+='<div class="cb-head"><h2>Needs checking <span>'+check.length+'</span></h2><p>In range on paper. Each one has something to confirm before it counts as a match.</p></div><div class="cb-grid">'+check.slice(0,homeLimit).map(leadCard).join('')+'</div>'+(check.length>homeLimit?'<p class="cb-morerow"><button class="button light" data-more>Show '+Math.min(12,check.length-homeLimit)+' more <span>('+(check.length-homeLimit)+' not shown)</span></button></p>':'');
 if(branded.length)html+='<div class="cb-head"><h2>Title problem reported <span>'+branded.length+'</span></h2><p>Usually priced lower. Restored titles are acceptable for this search, but they can be harder to insure, finance and resell. Find out what the title brand is and see the repair records before travelling. A car still on a salvage title, not yet restored, needs an Arizona Level III inspection before it can be registered.</p></div><div class="cb-grid">'+branded.slice(0,12).map(leadCard).join('')+'</div>'+(branded.length>12?'<p class="cb-foot">Showing 12 of '+branded.length+'. The rest are under All discoveries.</p>':'');
 if(old.length)html+='<details class="cb-old"><summary>'+old.length+' older '+(old.length===1?'lead':'leads')+' not rechecked in over a week</summary><p>These were in range when last seen. Treat them as possibly sold until they are rechecked.</p><div class="cb-grid">'+old.slice(0,12).map(leadCard).join('')+'</div>'+(old.length>12?'<p>Showing 12 of '+old.length+'. The rest are under All discoveries.</p>':'')+'</details>';
 html+='<p class="cb-foot">Prices are before tax, registration and travel. For a car registered in Arizona, a private sale carries no sales or use tax and a dealer purchase does; confirm with MVD before relying on it. Saved, hidden and compared cars stay on this browser only.</p><p class="cb-more"><button class="cb-link" data-view="hidden">Hidden ('+state.hidden.length+')</button><button class="cb-link" data-view="all">All discoveries</button><button class="cb-link" data-view="coverage">Search coverage</button><button class="cb-link" data-view="history">Research history</button></p>';
 box.innerHTML=html;
}
function renderDock(){$('#selectedCount').textContent=state.selected.length;$('#compareDock').hidden=!state.selected.length||view==='compare';}
const VIEWS=['shortlist','saved','hidden','all','compare','coverage','history'];
function navigate(next){homeLimit=12;view=VIEWS.includes(next)?next:'shortlist';location.hash=view;render();window.scrollTo(0,0);}
function detail(vin){
 const v=state.vehicles.find(x=>vehicleKey(x)===vin);if(!v)return;activeVin=vin;
 $('#detailContent').innerHTML='<div class="detail-header"><div class="dialog-heading"><div><div class="eyebrow small">'+e(v.city)+', '+e(v.state)+' · '+e(v.type)+' · '+e(v.drive)+'</div><h2>'+e(v.year)+' '+e(v.name)+'</h2><p class="detail-subtitle">'+e(v.trim)+' · VIN '+e(v.vin||'Unknown · tracked by listing URL')+'</p></div><button class="close-button" data-close aria-label="Close">×</button></div><div class="detail-price"><strong>'+money(v.price)+'</strong><span>'+number(v.mileage)+' miles</span>'+statusPill(v)+'</div>'+listingAction(v)+'<div class="origin-warning">'+e('Research observation · checked '+dateLabel(v.checked)+' · '+v.availability)+'</div></div><div class="detail-content">'+photoGallery(v)+'<section class="detail-block"><h3>'+icon('spark')+'Research judgment</h3><p>'+e(v.reason)+'</p><p class="form-hint">Shared score '+e(v.score??'—')+': '+e((v.rankReasons||[]).join(' · '))+'</p></section><section class="detail-block"><h3>'+icon('file')+'Published pricing</h3><div class="note-box"><p>'+e(v.feeNote)+'</p></div><p>Airfare, drive-home time and total travel costs are pending the buyer’s departure airport and home destination.</p><p><strong>Practical airport:</strong> '+e(v.airport||'Not assessed')+'</p></section><section class="detail-block"><h3>'+icon('shield')+'Reported history · not an independent inspection</h3><div class="facts-grid">'+[['Title',v.title],['Accidents',v.accidents],['Owners',v.owners==null?'Unknown':v.owners+' reported'],['Prior use',v.use],['Maintenance',v.maintenance],['Report date',dateLabel(v.historyDate)]].map(([k,val])=>'<div class="fact"><small>'+e(k)+'</small><strong>'+e(val)+'</strong></div>').join('')+'</div><p>Source: '+e(v.historySource)+'.</p></section><section class="detail-block"><h3>'+icon('info')+'Seller claims & concerns</h3><p><strong>Seller / source claim:</strong> '+e(v.sellerClaim)+'</p><p><strong>Further review:</strong> '+e(v.concern)+'</p></section><section class="detail-block"><h3>Still unknown</h3><div class="unknown-tags">'+(v.unknowns||[]).map(x=>'<span>'+e(x)+'</span>').join('')+'</div></section><section class="detail-block"><h3>Source links</h3><div class="source-links">'+(v.sources?.length?v.sources.map(s=>sourceLink(s)).join(''):'<p>No exact vehicle URL was preserved. Search the known VIN rather than inventing a link.</p>')+'</div></section><section class="detail-block"><h3>'+icon('clock')+'Research history</h3><div class="timeline">'+(v.events?.length?v.events.map(ev=>'<div><time>'+e(dateLabel(ev.date))+'</time><p>'+e(ev.text)+'</p></div>').join(''):'<p>No earlier history recorded.</p>')+'</div></section>'+observationDetail(v)+'<section class="detail-block"><h3>Your notes & decision</h3><textarea id="vehicleNotes" class="notes-area" aria-label="Notes for this vehicle" placeholder="What matters to your friend? Add questions, service details, or follow-up notes…">'+e(state.notes[vin]||'')+'</textarea><div class="notes-actions"><label for="reviewDecision">Your decision</label><select id="reviewDecision"><option value="shortlist" '+(decision(v)==='shortlist'?'selected':'')+'>Shortlist</option><option value="watchlist" '+(decision(v)==='watchlist'?'selected':'')+'>Watchlist</option><option value="removed" '+(decision(v)==='removed'?'selected':'')+'>Set aside</option></select><button class="button dark" id="saveNotes">Save changes</button></div><p class="form-hint">Your decision changes this browser’s view. It does not upgrade the evidence or confirm title, condition or availability. Original research status: '+e(v.status)+'.</p></section><section class="detail-block"><details><summary>Add your own price or availability observation</summary><p>This adds a dated observation without overwriting the research price. State whether fees are included.</p><form id="observationForm"><div class="form-grid"><label>Price ($)<input name="price" type="number" min="0" step="1" required></label><label>Date checked<input name="checkedAt" type="date" required></label><label style="grid-column:1/-1">Pricing basis / fees<input name="priceBasis" placeholder="e.g. Dealer total including $85 doc fee" required></label><label style="grid-column:1/-1">Availability / source notes<input name="notes" placeholder="What did you observe, and where?"></label></div><p id="observationError" class="error" role="alert"></p><button class="button light" style="margin-top:14px">Save observation</button></form></details></section></div>';
 $('#detailDialog').showModal();
}
function observationDetail(v){
 if(!v.observations?.length)return '';
 return '<section class="detail-block"><h3>'+icon('compare')+'Additional observations · supplied claims</h3>'+v.observations.map(o=>'<div class="note-box" style="margin-bottom:10px"><p><strong>'+e(o.source)+' · '+money(o.price)+' · checked '+e(o.checkedAt||'Unknown')+'</strong><br>'+e(o.priceBasis||'Price basis unknown')+'<br>'+e(o.titleHistory||'Title evidence not supplied')+'<br>'+e(o.availability||'Availability not supplied')+'<br>'+e(o.notes||'')+'</p>'+(o.url?sourceLink({label:'Observation source',url:o.url}):'')+'</div>').join('')+'</section>';
}
function heading(eyebrow,title,sub,button=''){return '<div class="section-title-row"><div><div class="eyebrow small">'+eyebrow+'</div><h2>'+title+'</h2><p>'+sub+'</p></div>'+button+'</div>';}
function renderComparison(){
 const pickerKeys=new Set([...homePool().filter(v=>v.tier!=='old').map(vehicleKey),...state.favorites,...state.selected]);
 const picker=state.vehicles.filter(v=>pickerKeys.has(vehicleKey(v)));
 const vs=state.selected.map(vin=>state.vehicles.find(v=>vehicleKey(v)===vin)).filter(Boolean);
 let html=heading('SIDE BY SIDE, WITHOUT THE GUESSWORK','A closer comparison.','Choose up to four vehicles. Agent observations retain their own evidence and dates.')+'<div class="tabs"><button class="'+(compareTab==='vehicles'?'active':'')+'" data-compare-tab="vehicles">Vehicle comparison</button><button class="'+(compareTab==='agents'?'active':'')+'" data-compare-tab="agents">ChatGPT × agents</button></div>';
 if(compareTab==='vehicles'){
  html+='<div class="compare-picker">'+picker.map(v=>'<button data-toggle-selection="'+vehicleKey(v)+'" class="'+(state.selected.includes(vehicleKey(v))?'active':'')+'">'+(state.selected.includes(vehicleKey(v))?'✓ ':'+ ')+e(v.year)+' '+e(v.name)+' · '+e(v.city)+'</button>').join('')+'</div>';
  if(!vs.length)html+='<div class="empty-state"><h3>Choose the vehicles you want to compare.</h3><p>Select up to four above or use the Compare checkbox on a listing.</p></div>';
  else{
   if(vs.length>1){const label=v=>v.year+' '+v.name+' ('+v.city+')',byPrice=vs.filter(v=>Number.isFinite(v.price)).sort((a,b)=>a.price-b.price),byMiles=vs.filter(v=>Number.isFinite(v.mileage)).sort((a,b)=>a.mileage-b.mileage);
    if(byPrice.length>1)html+='<p class="cb-summary"><b>'+e(label(byPrice[0]))+' costs the least.</b> The price spread is '+money(byPrice.at(-1).price-byPrice[0].price)+'.'+(byMiles.length>1?' '+e(label(byMiles[0]))+' has the fewest miles.':'')+'</p>';}
   const fields=[['Photo',v=>'<div class="cb-thumb">'+artwork(v)+'</div>'],['Research price',v=>'<strong>'+money(v.price)+'</strong><small>'+e(v.fees==null?'Fees unresolved':'Known dealer fees included')+'</small>'],['Mileage',v=>number(v.mileage)+' miles'],['Powertrain',v=>e(v.type)+' · '+e(v.drive)+' · '+e(v.rows||'?')+' rows'],['Location',v=>e(v.city)+', '+e(v.state)],['Status',v=>statusPill(v)+(v.openChecks?.length?'<small>To confirm: '+e(v.openChecks.join('; '))+'</small>':'')],['Title evidence',v=>e(v.title)+'<small>'+e(v.historySource)+'</small>'],['Accidents / owners',v=>e(v.accidents)+' · '+e(v.owners==null?'Owners unknown':v.owners+' owner reported')],['Prior use',v=>e(v.use)],['Maintenance',v=>e(v.maintenance)],['Price details',v=>e(v.feeNote)],['Availability',v=>e(v.availability)+'<small>Checked '+e(dateLabel(v.checked))+'; actual unsold status unconfirmed.</small>'],['Further review',v=>e(v.concern)],['Airport',v=>e(v.airport||'Not assessed')],['Latest Muse quote',v=>{const h=latestObservation(v,'Muse');return h?money(h.price)+'<small>Checked '+e(h.checkedAt||'unknown')+' · '+e(h.priceBasis||'Basis unknown')+'</small>':'Not imported';}],['Latest Hermes quote',v=>{const h=latestHermes(v);return h?money(h.price)+'<small>Checked '+e(h.checkedAt||'unknown')+' · '+e(h.priceBasis||'Basis unknown')+'</small>':'Not imported';}],['Listings',v=>v.sources?.length?v.sources.map(s=>sourceLink(s)).join('<br>'):'No exact link retained']];
   html+='<div class="table-scroll"><table class="comparison-table"><thead><tr><th>What matters</th>'+vs.map(v=>'<th>'+e(v.year)+' '+e(v.name)+'<small>'+e(v.trim)+' · '+e(v.city)+'</small></th>').join('')+'</tr></thead><tbody>'+fields.map(([name,get])=>'<tr><th>'+name+'</th>'+vs.map(v=>'<td>'+get(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
 }else{
  const label=compareSource==='Muse'?'Muse':'Hermes';
  const has=state.vehicles.some(v=>latestObservation(v,compareSource));
  html+='<label class="agent-source-picker">Compare ChatGPT with <select id="compareSource"><option value="Hermes" '+(compareSource==='Hermes'?'selected':'')+'>Hermes</option><option value="Muse" '+(compareSource==='Muse'?'selected':'')+'>Muse report</option></select></label>';
  if(!has)html+='<div class="section-panel"><h3>No '+e(label)+' observations saved.</h3><p>Muse observations are refreshed by the daily ingestion workflow. Existing Hermes observations remain available in restored workspace backups.</p><a class="button light" href="'+MUSE_URL+'" target="_blank" rel="noopener noreferrer">Open Muse report ↗</a></div>';
  const both=state.vehicles.filter(v=>latestObservation(v,compareSource)&&!v.imported).length,onlyAgent=state.vehicles.filter(v=>v.imported&&v.origin===compareSource).length,onlyC=state.vehicles.filter(v=>!v.imported&&!latestObservation(v,compareSource)).length;
  html+='<div class="metrics" style="grid-template-columns:repeat(3,1fr)"><div><div><strong>'+both+'</strong><span>matched ChatGPT records</span></div></div><div><div><strong>'+onlyAgent+'</strong><span>'+label+' discoveries</span></div></div><div><div><strong>'+onlyC+'</strong><span>ChatGPT records not yet matched</span></div></div></div>';
  html+=state.vehicles.map(v=>{
   const h=latestObservation(v,compareSource),delta=h?.price!=null&&v.price!=null?h.price-v.price:null;
   const tag=!v.imported?(h?'Matched ChatGPT lead':'ChatGPT / not yet matched'):(h?label+' observation':(v.origin||'Imported')+' lead');
   return '<article class="agent-row"><div class="agent-row-head"><div><strong>'+e(v.year||'')+' '+e(v.name)+' · '+e(v.city)+'</strong><small>'+e(v.vin||'VIN unknown · identity limited to the supplied listing')+'</small></div>'+pill(tag,h?'green':'gray')+'</div><div class="agent-columns"><div class="agent-col"><h4>CHATGPT RESEARCH</h4>'+(v.imported?'<p>No independent ChatGPT baseline for this listing.</p>':'<strong>'+money(v.price)+'</strong><p>'+e(v.availability)+'<br>Checked '+e(dateLabel(v.checked))+'<br>'+e(v.title)+'</p>')+'</div><div class="agent-col"><h4>'+e(label.toUpperCase())+' OBSERVATION</h4>'+(h?'<strong>'+money(h.price)+'</strong><p>'+e(h.availability||'Availability not supplied')+'<br>Checked '+e(h.checkedAt||'unknown')+'<br>'+e(h.priceBasis||'Fee inclusion unknown')+'<br>'+e(h.titleHistory||'Title evidence not supplied')+'</p>':'<p>No observation imported. This does not prove the other search missed the vehicle.</p>')+'</div></div>'+(h&&!v.imported?'<div class="difference-note">'+icon('info')+(delta==null?'Price comparison pending.':delta===0?'Quoted prices match; confirm the fee basis still matches.':money(Math.abs(delta))+' '+(delta<0?'lower':'higher')+' in the '+label+' observation. Different sources or dates are not proof of a price change.')+'</div>':'')+(!v.vin?'<p class="origin-warning">VIN missing: cross-posts on other sites cannot yet be deduplicated reliably.</p>':'')+'<button class="text-button" style="margin-top:14px" data-detail="'+vehicleKey(v)+'">Open evidence ↗</button></article>';
  }).join('');

 }
 $('#compareSection').innerHTML=html;
}
function renderCoverage(){
 const counts=Object.fromEntries(STATES.map(s=>[s,state.vehicles.filter(v=>v.state===s).length]));
 $('#coverageSection').innerHTML='<p class="origin-warning">These notes are from the earlier midsize SUV search (October 2026). The current search is compact hybrid SUVs, Civic Hybrids and Corolla Hybrids.</p>'+heading('SEARCH WIDER. VERIFY DEEPER.','Where the search can improve.','Counts show preserved discoveries, not market coverage or an exhaustive search.')+'<div class="coverage-cards">'+STATES.map(s=>'<div class="coverage-card '+(counts[s]===0?'gap':'')+'"><h3>'+s+'</h3><small>'+({CA:'California',OR:'Oregon',WA:'Washington',NV:'Nevada',AZ:'Arizona'})[s]+'</small><div class="coverage-bar"><span style="width:'+Math.min(100,counts[s]/5*100)+'%"></span></div><p>'+counts[s]+' preserved listing'+(counts[s]===1?'':'s')+'<br>'+(counts[s]===0?'No vehicle-specific evidence':counts[s]===1?'Thin evidence; widen search':'Several leads; not exhaustive')+'</p></div>').join('')+'</div><div class="two-column"><section class="section-panel"><h3>The discovery gaps</h3><ul class="gap-list"><li><span class="step-num">01</span><div><b>Washington deserves a dedicated pass.</b><br>No identifiable VIN was preserved in the original October 15 research. Check Seattle, Tacoma, Spokane and statewide dealer inventory.</div></li><li><span class="step-num">02</span><div><b>Go beyond Southern California.</b><br>Northern CA, Oregon and Reno/Carson City coverage is not systematically documented.</div></li><li><span class="step-num">03</span><div><b>Watch model and platform bias.</b><br>Ford Explorer Hybrid, Volvo XC90 T8, Acura MDX Sport Hybrid and other eligible models need a deliberate audit.</div></li></ul></section><section class="section-panel"><h3>The verification gaps</h3><ul class="gap-list"><li><span class="step-num">01</span><div><b>Fees and price conditions.</b><br>Reconcile Venza quotes, the Lexus appearance package, and the Fresno fee treatment.</div></li><li><span class="step-num">02</span><div><b>Complete title and maintenance evidence.</b><br>No retained candidate has complete invoices, a battery scan or a physical title inspection.</div></li><li><span class="step-num">03</span><div><b>Original current availability.</b><br>Recover original Norwalk and McMinnville detail pages. Recheck the Surprise and Fresno leads.</div></li></ul></section></div><section class="section-panel"><h3>Source coverage</h3><p><strong>Evidence represented:</strong> TrueCar / AutoCheck, CARFAX, Capital One, Edmunds, CarGurus, original dealerships and dealer groups. CarMax and Craigslist detail checks were attempted; some failed.</p><p><strong>Important limit:</strong> No complete state-by-state query log, pagination record or result export is available. A missing recommendation does not mean no qualifying vehicle exists. Current imported results may add leads without proving broader search completeness.</p><a class="button light" href="research-handoff.md" download>Read the full coverage audit ↗</a></section>';
}
function renderHistory(){
 $('#historySection').innerHTML='<p class="origin-warning">The dated entries below are from the earlier midsize SUV search (October 2026). Per-vehicle history further down covers every car on the board.</p>'+heading('KEEP THE PAPER TRAIL','What changed, and why.','Price corrections, source conflicts and removed recommendations stay visible.')+'<section class="section-panel">'+[['OCT 15','A new Venza. An unavailable favorite.','Montclair’s Venza joins the shortlist. Peoria stays at $24,591. The final Irvine check redirects to unavailable, overriding earlier ads. Norwalk, Henderson and McMinnville remain verification leads.'],['OCT 14','Two stronger leads, cleaner pricing.','Irvine’s fee-inclusive total is corrected to $28,372. Peoria’s original quote now matches $24,591, $600 below the prior original quote. Temecula is removed because its original listing and title evidence could not be substantiated.'],['OCT 13','A wider pool, with caveats.','Temecula, Irvine, Peoria, Surprise and Fresno appear in the report. Some claims were stronger than the retained evidence supported and were corrected the next day.'],['OCT 12','The first retained comparison.','Peoria and a conditional Fresno lead remain. Peoria shows a $600 cross-source discrepancy; Fresno has conflicting use-history and fee evidence. No earlier report supports “new listing” or price-drop claims.']].map(([day,title,body])=>'<div class="history-day"><div>'+day+'</div><div><h3>'+title+'</h3><p>'+body+'</p></div></div>').join('')+'</section><section class="section-panel"><h3>The only supported day-over-day quote change</h3><p><strong>Peoria Sorento:</strong> $25,191 in the October 12–13 original quotes → $24,591 in the October 14 original quote. October 15 is unchanged. The exact change time is unknown. Earlier lower marketplace ads were a source discrepancy, not a new drop.</p><p><strong>Do not propagate:</strong> Temecula’s earlier “verified clean title” wording or the unsupported long-term reduction claim. Irvine’s completed fee calculation is a correction, not a demonstrated price increase.</p></section><section class="section-panel"><h3>Per-vehicle history</h3><div class="timeline">'+state.vehicles.flatMap(v=>(v.events||[]).map(ev=>({v,ev}))).sort((a,b)=>b.ev.date.localeCompare(a.ev.date)).map(({v,ev})=>'<div><time>'+e(dateLabel(ev.date))+' · '+e(v.year)+' '+e(v.name)+' / '+e(v.city)+'</time><p>'+e(ev.text)+' <button class="text-button" data-detail="'+vehicleKey(v)+'">Evidence ↗</button></p></div>').join('')+'</div></section>';
}
function setSelected(vin,checked){
 if(checked&&!state.selected.includes(vin)){if(state.selected.length>=4){toast('Compare up to four vehicles at a time.');render();return;}state.selected.push(vin);}
 if(!checked)state.selected=state.selected.filter(x=>x!==vin);
 persist();render();
}
function openCriteria(){
 const f=$('#criteriaForm');for(const key of ['minPrice','maxPrice','maxMiles','rows','drive','type'])f.elements[key].value=state.criteria[key];f.elements.cleanOnly.checked=state.criteria.cleanOnly;
 $('#criteriaStates').innerHTML=STATES.map(s=>'<label><input type="checkbox" name="state" value="'+s+'" '+(state.criteria.states.includes(s)?'checked':'')+'>'+s+'</label>').join('');
 $('#criteriaError').textContent='';$('#criteriaDialog').showModal();
}
function openImport(source=(view==='compare'?compareSource:'Hermes'),mode='json'){
 $('#importError').textContent='';$('#importSource').value=source;setImportMode(mode);updateImportSource();$('#importDialog').showModal();
}
function setImportMode(mode){importMode=mode;$('#jsonImportPanel').hidden=mode!=='json';$('#singleImportPanel').hidden=mode!=='single';document.querySelectorAll('[data-import-mode]').forEach(b=>b.classList.toggle('active',b.dataset.importMode===mode));$('#importError').textContent='';}
function updateImportSource(){const source=$('#importSource').value;$('#copyHermesPrompt').textContent='Copy '+(source==='Hermes'?'Hermes':'Muse')+' instructions';$('#sourceConnectionNote').textContent=source==='Muse'?'Muse collects the Facebook listings, then returns JSON for you to import here. No automatic Muse connection is configured.':source==='Manual'?'Manually entered observations remain unverified. No listing is fetched by pasting its URL.':'Hermes returns a JSON export for you to import here. Original evidence is preserved.';}

function resetCriteria(){state.criteria=structuredClone(defaultCriteria);persist();render();}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
const hermesInstructions='Export your independent compact hybrid SUV, Civic and Corolla hybrid search (2022-2026, under 40,000 miles, up to $36,000) as JSON: {"vehicles":[{"vin":"17-CHARACTER-VIN","name":"Toyota Venza","trim":"LE","year":2022,"price":24484,"mileage":64180,"city":"Montclair","state":"CA","drivetrain":"AWD","hybridType":"HEV","rows":2,"checkedAt":"2026-10-15T07:00:00-07:00","url":"https://original-listing-url","priceBasis":"Describe mandatory fees and conditional pricing","titleHistory":"Separate seller claims from report evidence and dates","availability":"Describe the evidence; do not assume unsold","notes":"History conflicts, missing maintenance, recalls and battery checks"}]}. Use real observed facts only. Include all your discoveries, not just the top five. Use null for unknown values. Do not contact sellers. This is for a friend; home destination and departure airport are unknown.';
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button,a');if(!b)return;
 if(b.hasAttribute('data-gallery-photo')){
  const v=state.vehicles.find(x=>vehicleKey(x)===activeVin),photos=v&&photosFor(v),index=Number(b.dataset.galleryPhoto);
  if(!photos?.items[index])return;
  const gallery=b.closest('.listing-gallery'),main=gallery.querySelector('.gallery-main'),img=main.querySelector('img');
  img.hidden=false;main.querySelector('.photo-empty').hidden=true;main.querySelector('.gallery-enlarge').hidden=false;
  img.alt=vehicleTitle(v)+' — listing photo '+(index+1)+' of '+photos.items.length;
  img.src=photos.items[index];main.querySelector('a').href=photos.items[index];
  gallery.querySelectorAll('[data-gallery-photo]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  return;
 }
 if(b.dataset.view){navigate(b.dataset.view);return;}
 if(b.dataset.tab){homeTab=b.dataset.tab;homeLimit=12;renderHome();return;}
 if(b.hasAttribute('data-more')){homeLimit+=12;renderHome();return;}
 if(b.dataset.hide){const k=b.dataset.hide;if(!state.hidden.includes(k))state.hidden.push(k);state.selected=state.selected.filter(x=>x!==k);persist();render();toast('Hidden from the shortlist. Restore it any time under Hidden.');return;}
 if(b.dataset.unhide){state.hidden=state.hidden.filter(x=>x!==b.dataset.unhide);persist();render();toast('Restored to the shortlist.');return;}
 if(b.hasAttribute('data-close')){b.closest('dialog').close();return;}
 if(b.dataset.detail){detail(b.dataset.detail);return;}
 if(b.dataset.state){const s=b.dataset.state;state.criteria.states=state.criteria.states.includes(s)?state.criteria.states.filter(x=>x!==s):[...state.criteria.states,s];persist();render();return;}
 if(b.dataset.favorite){const vin=b.dataset.favorite;state.favorites=state.favorites.includes(vin)?state.favorites.filter(x=>x!==vin):[...state.favorites,vin];persist();render();return;}
 if(b.dataset.stage){allStage=b.dataset.stage;renderResults();return;}
 if(b.dataset.compareTab){compareTab=b.dataset.compareTab;renderComparison();return;}
 if(b.dataset.importMode){setImportMode(b.dataset.importMode);return;}
 if(b.dataset.toggleSelection){setSelected(b.dataset.toggleSelection,!state.selected.includes(b.dataset.toggleSelection));return;}
 if(b.hasAttribute('data-import')){openImport();return;}
 if(b.hasAttribute('data-reset')){resetCriteria();return;}
 if(b.id==='saveNotes'){
  state.notes[activeVin]=$('#vehicleNotes').value;state.decisions[activeVin]=$('#reviewDecision').value;persist();render();toast('Notes and decision saved on this browser.');return;
 }
});
document.addEventListener('change',ev=>{if(ev.target.id==='homeSort'){state.criteria.sort=ev.target.value;homeLimit=12;persist();renderHome();return;}if(ev.target.id==='compareSource'){compareSource=ev.target.value;renderComparison();return;}if(ev.target.dataset.select)setSelected(ev.target.dataset.select,ev.target.checked);});
$('#criteriaSide').onclick=openCriteria;$('#criteriaButton').onclick=openCriteria;
$('#sourceFilter').onchange=ev=>{state.criteria.source=ev.target.value;persist();renderResults();};
$('#includeUnknown').onchange=ev=>{state.criteria.includeUnknown=ev.target.checked;persist();renderResults();};
$('#exportButton').onclick=()=>$('#exportDialog').showModal();
$('#evidenceHelp').onclick=()=>$('#helpDialog').showModal();
$('#resetFilters').onclick=resetCriteria;
$('#cardsButton').onclick=()=>{layout='cards';renderResults();};
$('#tableButton').onclick=()=>{layout='table';renderResults();};
$('#sortSelect').onchange=ev=>{state.criteria.sort=ev.target.value;persist();renderResults();};
$('#searchInput').oninput=ev=>{state.criteria.query=ev.target.value;persist();renderResults();};
$('#clearSelection').onclick=()=>{state.selected=[];persist();render();};
$('#openCompare').onclick=()=>{compareTab='vehicles';navigate('compare');};
$('#criteriaDefaults').onclick=()=>{state.criteria=structuredClone(defaultCriteria);$('#criteriaDialog').close();persist();render();toast('Original buyer criteria restored.');};
$('#criteriaForm').onsubmit=ev=>{
 ev.preventDefault();const f=ev.target,fd=new FormData(f);
 const minPrice=Number(fd.get('minPrice')),maxPrice=Number(fd.get('maxPrice')),maxMiles=Number(fd.get('maxMiles')),states=fd.getAll('state');
 if(minPrice>maxPrice){$('#criteriaError').textContent='Minimum price must be less than or equal to maximum price.';return;}
 if(!states.length){$('#criteriaError').textContent='Choose at least one state.';return;}
 state.criteria={...state.criteria,minPrice,maxPrice,maxMiles,states,rows:fd.get('rows'),drive:fd.get('drive'),type:fd.get('type'),cleanOnly:fd.has('cleanOnly')};persist();f.closest('dialog').close();render();toast('Search criteria saved.');
};
$('#importFile').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;if(f.size>2000000){$('#importError').textContent='Choose a JSON file smaller than 2 MB.';return;}$('#importText').value=await f.text();};
$('#doImport').onclick=()=>{
 try{
  const source=$('#importSource').value;
  if(importMode==='single'){
   if(!$('#singleListingForm').reportValidity())return;
   if(!facebookItemId($('#singleListingForm').elements.url.value))throw Error('Use the direct Facebook Marketplace /marketplace/item/ URL, not a share or search link.');
  }
  const raw=importMode==='json'?$('#importText').value:JSON.stringify([Object.fromEntries(new FormData($('#singleListingForm')))]);
  const observations=parseImport(raw);const result=mergeObservations(state.vehicles,observations,source);state.vehicles=result.vehicles;persist();$('#importDialog').close();compareSource=source==='Manual'?'Muse':source;compareTab='agents';navigate('compare');toast(result.matched+' matched listings · '+result.added+' new watchlist leads.');
 }catch(err){$('#importError').textContent=err.message;}
};
$('#importSource').onchange=updateImportSource;
$('#copyHermesPrompt').onclick=async()=>{const source=$('#importSource').value;try{const instructions=source!=='Hermes'?await fetch('muse-instructions.md').then(r=>{if(!r.ok)throw Error('Instructions unavailable');return r.text();}):hermesInstructions;await navigator.clipboard.writeText(instructions);toast((source==='Hermes'?'Hermes':'Muse')+' instructions copied.');}catch{$('#importError').textContent='Clipboard unavailable. Download the Muse instructions or example JSON below.';}};
$('#exportJson').onclick=()=>{download('next-mile-workspace.json',JSON.stringify({...state,exportedAt:new Date().toISOString(),researchSnapshot:snapshot},null,2),'application/json');toast('Workspace backup exported.');};
$('#exportMd').onclick=()=>{download('next-mile-research.md',markdownExport(state.vehicles,state.notes,state.decisions),'text/markdown');toast('Research summary exported.');};
$('#restoreFile').onchange=async ev=>{
 try{
  const f=ev.target.files[0];if(!f)return;if(f.size>5000000)throw Error('Choose a workspace backup smaller than 5 MB.');
  const data=JSON.parse(await f.text());
  if(data.version!==1||!Array.isArray(data.vehicles)||!data.vehicles.length||data.vehicles.length>500)throw Error('Not a supported Next Mile workspace backup.');
  const vins=new Set();for(const v of data.vehicles){const key=vehicleKey(v),validKey=/^(?:muse|independent)-[a-z0-9]+$/.test(key)||validVin(key)||(/^fb-[0-9]+$/.test(key)&&v.sources?.some(s=>'fb-'+facebookItemId(s.url)===key));if(!validKey||(v.vin&&!validVin(v.vin))||vins.has(key)||!v.name||!Array.isArray(v.sources))throw Error('Backup contains invalid or duplicate vehicles.');vins.add(key);if(!['shortlist','watchlist','removed'].includes(v.status))throw Error('Backup contains an invalid review status.');}
  const currentCriteria=data.criteriaVersion===CRITERIA_VERSION,c=currentCriteria?{...defaultCriteria,...data.criteria}:structuredClone(defaultCriteria);if(!Array.isArray(c.states)||c.states.some(s=>!STATES.includes(s))||!Number.isFinite(c.minPrice)||!Number.isFinite(c.maxPrice)||!Number.isFinite(c.maxMiles)||c.minPrice>c.maxPrice)throw Error('Backup criteria are invalid.');
  if(!confirm('Replace this browser’s workspace with this backup? Export your current workspace first if needed.'))return;
  state={...initial(),...data,criteria:c,notes:data.notes||{},decisions:data.decisions||{},favorites:(data.favorites||[]).filter(v=>vins.has(v)),selected:(data.selected||[]).filter(v=>vins.has(v)).slice(0,4),hidden:(Array.isArray(data.hidden)?data.hidden:[]).filter(v=>vins.has(v)),criteriaVersion:CRITERIA_VERSION};persist();$('#exportDialog').close();render();toast(currentCriteria?'Workspace restored.':'Workspace restored. Filters were reset to the current search; notes and saved cars are kept.');
 }catch(err){$('#restoreError').textContent=err.message;}finally{ev.target.value='';}
};
document.addEventListener('submit',ev=>{
 if(ev.target.id==='singleListingForm'){ev.preventDefault();$('#doImport').click();return;}
 if(ev.target.id!=='observationForm')return;
 ev.preventDefault();const fd=new FormData(ev.target);
 try{const target=state.vehicles.find(v=>vehicleKey(v)===activeVin);const observations=parseImport(JSON.stringify([{vin:target.vin||null,url:target.sources?.[0]?.url,price:Number(fd.get('price')),checkedAt:fd.get('checkedAt'),priceBasis:fd.get('priceBasis'),notes:fd.get('notes')}]));
  state.vehicles=mergeObservations(state.vehicles,observations,'Manual').vehicles;persist();$('#detailDialog').close();detail(activeVin);toast('Observation saved. Original research preserved.');
 }catch(err){$('#observationError').textContent=err.message;}
});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',ev=>{if(ev.target===d){const r=d.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)d.close();}}));
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(next!==view)navigate(next);});
view=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'shortlist';

const INVENTORY_URL='https://raw.githubusercontent.com/tmp85/hybrid-suv-search/main/data/inventory.json';
let inventory=null,inventoryMode='Loading',refreshError='';
render();
function renderHealth(){
 const box=$('#dataHealth');if(!box)return;
 if(!inventory){box.innerHTML='<strong>Data health</strong><p>Loading the persisted inventory…</p>';return;}
 const counts={active:0,stale:0,archived:0};for(const v of inventory.vehicles){const status=listingState(v);if(isArchived(v))counts.archived++;else if(status==='stale')counts.stale++;else counts.active++;}
 const m=inventory.sources.muse;
 const independent=inventory.sources.independent||{status:'not_connected'};
 const exportMode={one_time:'One-time export; daily writer not verified',scheduled_unverified:'Scheduled writer configured; unattended export not verified',scheduled_verified:'Scheduled export verified',not_connected:'No export feed connected'}[independent.exporterMode]||'No export feed connected';
 const independentHealth=independent.status==='not_connected'?'No export feed connected. Historical research is retained.':independent.status+' · '+(independent.imported||0)+' observations · latest report '+dateLabel(independent.reportDate)+' · '+exportMode+' · last successful import '+(independent.lastSuccessAt?new Date(independent.lastSuccessAt).toLocaleString('en-US',{timeZone:'America/Phoenix'})+' Arizona':'Never');
 const old=Date.now()-Date.parse(m.lastSuccessAt||0)>48*3600000;
 box.innerHTML='<div class="health-heading"><strong>Data health</strong><span>'+e(inventoryMode)+' · '+e(dateLabel(inventory.generatedAt))+'</span></div><div class="health-counts">'+[['Imported',inventory.vehicles.length],['Active / new',counts.active],['Stale',counts.stale],['Archived',counts.archived]].map(([k,n])=>'<span><b>'+n+'</b> '+k+'</span>').join('')+'</div><p><strong>Muse:</strong> '+e(m.status)+' · latest report '+e(dateLabel(m.reportDate))+' · last successful import '+e(m.lastSuccessAt?new Date(m.lastSuccessAt).toLocaleString('en-US',{timeZone:'America/Phoenix'})+' Arizona':'Never')+'</p><p><strong>ChatGPT independent research:</strong> '+e(independentHealth)+'</p>'+(independent.error?'<p class="health-warning">'+e(independent.error)+'</p>':'')+((refreshError||m.error||old)?'<p class="health-warning">'+e(refreshError||m.error||(old?'No successful import within 48 hours. Last known good records retained.':''))+'</p>':'')+(inventory.alerts||[]).map(a=>'<p class="health-warning">'+e(typeof a==='string'?a:a.message||JSON.stringify(a))+'</p>').join('')+'<details><summary>Schedule, ranking & data provenance</summary><p>GitHub Actions: 8:17 AM Arizona, retry 11:47 AM; runs can be delayed. New feed commits also trigger updates. Automated ingestion does not imply an automated seller search.</p><p>All agents use the same score: documented reliability and condition evidence, remaining-life indicators, value, mileage, service documentation and an AWD bonus. Unknown evidence earns no documentation bonus. Scores are comparison aids, not a mechanical inspection or a lifespan prediction.</p><p>Revision: <code>'+e(inventory.revision||'unknown')+'</code></p><a href="https://github.com/tmp85/hybrid-suv-search/actions/workflows/daily-ingestion.yml" target="_blank" rel="noopener noreferrer">Workflow & alerts ↗</a> · <a href="'+INVENTORY_URL+'" target="_blank" rel="noopener noreferrer">Published dataset & reconciliation ↗</a> · <a href="https://github.com/tmp85/hybrid-suv-search/blob/main/independent/listings.json" target="_blank" rel="noopener noreferrer">Independent export ↗</a></details>';
}
function applyInventory(data){
 validateDataset(data);inventory=data;
 const canonical=structuredClone(data.vehicles);
 // Preserve user notes/observations, but authoritative updates win over old source fields.
 for(const old of state.vehicles){
  const current=canonical.find(v=>vehicleKey(v)===vehicleKey(old)||(v.vin&&v.vin===old.vin));
  if(current){
   for(const field of ['notes','decisions'])if(state[field][vehicleKey(old)]&&!state[field][vehicleKey(current)])state[field][vehicleKey(current)]=state[field][vehicleKey(old)];
   for(const field of ['favorites','selected','hidden'])state[field]=[...new Set(state[field].map(k=>k===vehicleKey(old)?vehicleKey(current):k))];
   for(const o of old.observations||[])if(['Manual','Hermes'].includes(o.source)&&!(current.observations||[]).some(x=>JSON.stringify(x)===JSON.stringify(o)))(current.observations??=[]).push(o);
  }else if(old.imported&&old.origin!=='Muse'&&!old.discoveryAgents)canonical.push(old);
 }
 state.vehicles=rankVehicles(canonical);persist();render();
 const m=data.sources.muse;
 $('.snapshot-label').textContent='Muse report · '+dateLabel(m.reportDate);$('#researchDates').textContent='Independent: '+(data.sources.independent.reportDate?dateLabel(data.sources.independent.reportDate):'Oct 15 historical snapshot')+' · Muse: '+dateLabel(m.reportDate);
}
async function refreshInventory(){
 let data=null;
 if(!inventory){try{const r=await fetch('inventory.json',{cache:'no-cache'});if(r.ok){inventoryMode='Saved dataset';applyInventory(validateDataset(await r.json()));}}catch{}}
 try{const r=await fetch(INVENTORY_URL+'?refresh='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Published dataset HTTP '+r.status);data=validateDataset(await r.json());inventoryMode='Live dataset';refreshError='';}
 catch(err){refreshError='Live refresh failed: '+err.message+'. Last known good data is retained.';
  try{const cached=JSON.parse(localStorage.getItem(KEY+'-inventory'));if(cached)data=validateDataset(cached);}catch{}
  try{const r=await fetch('inventory.json',{cache:'no-cache'});if(r.ok){const packaged=validateDataset(await r.json());if(!data||packaged.generatedAt>data.generatedAt)data=packaged;}}catch{}
  inventoryMode='Saved dataset';
 }
 if(data&&inventory&&Date.parse(inventory.generatedAt)>Date.parse(data.generatedAt)){data=inventory;inventoryMode='Saved dataset';}
 if(data){applyInventory(data);}
 else {inventoryMode='Unavailable';render();$('#dataHealth').textContent=refreshError||'Inventory unavailable. Historical research remains visible.';}
}
if(criteriaReset){persist();toast('The search changed to compact hybrid SUVs, Civics and Corollas. Your notes and saved cars are kept.');}
refreshInventory();
setInterval(refreshInventory,5*60*1000);
