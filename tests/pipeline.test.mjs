import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildInventory,normalizeMuse,rankVehicles,listingState,isArchived,validateDataset,parseMuseSupplement} from '../dist/inventory.js';
import {checkSeller} from '../scripts/check-seller.mjs';
const now='2026-10-31T18:00:00Z';
const row={vin:'KNDRHDLG6P5204248',year:2023,model:'Kia Sorento Hybrid',trim:'EX AWD',hybrid_type:'Full hybrid',price:25000,mileage:65000,drivetrain:'AWD',location:'National City, CA',seller:'Dealer',url:'https://www.cargurus.com/details/451663169',history:'Clean title; 0 accidents; 1 owner; personal use',concerns:'Verify service records',verification_date:'2026-10-31',verified_active:true};
const feed=(rows=[row],date='2026-10-31')=>({listings:structuredClone(rows),search_date:date});
const dataset=()=>buildInventory({muse:feed(),now});
test('every feed row reconciles, merges by VIN and retains historical prices and original links',()=>{
 const first=dataset(),next=structuredClone(row);next.price=24500;next.verification_date='2026-11-01';
 const second=buildInventory({previous:first,muse:feed([next],'2026-11-01'),now:'2026-11-01T18:00:00Z'});
 assert.equal(second.vehicles.length,1);assert.equal(second.reconciliation.length,1);assert.equal(second.reconciliation[0].vehicleId,row.vin);
 assert.deepEqual(second.vehicles[0].priceHistory.map(p=>p.price),[25000,24500]);assert.equal(second.vehicles[0].priceDrop,500);
 assert.equal(second.vehicles[0].sources[0].url,row.url);assert.equal(second.vehicles[0].discoveryAgents[0],'Muse');
 assert.equal(second.counts.imported,second.counts.active+second.counts.stale+second.counts.archived);
});
test('same-day cross-source differences are not price drops',()=>{
 const v=dataset().vehicles[0];v.priceHistory.push({date:'2026-10-31',price:22000,url:'https://www.edmunds.com/kia/sorento-hybrid/2023/vin/'+row.vin+'/',basis:'different source'});
 assert.equal(rankVehicles([v],now)[0].priceDrop,0);
});
test('source failures preserve vehicles and last successful update',()=>{
 const first=dataset(),failed=buildInventory({previous:first,muse:null,sourceError:'HTTP 503',now:'2026-11-01T18:00:00Z'});
 assert.equal(failed.vehicles[0].price,first.vehicles[0].price);assert.equal(failed.sources.muse.lastSuccessAt,first.sources.muse.lastSuccessAt);
 assert.equal(failed.sources.muse.status,'error');assert.deepEqual(failed.reconciliation,first.reconciliation);assert(failed.alerts.includes('HTTP 503'));
});
test('a blocked automated check is not evidence: only a missing page demotes, and newer source evidence supersedes it',()=>{
 // Dealer sites routinely refuse the merge's server (HTTP 403). That says nothing about the car an agent opened in a browser.
 const blockedFirst=dataset();blockedFirst.vehicles[0].verification={result:'inaccessible',checkedAt:'2026-10-31T19:00:00Z',url:row.url,httpStatus:403};
 assert.equal(listingState(buildInventory({previous:blockedFirst,muse:feed(),now:'2026-10-31T20:00:00Z'}).vehicles[0],'2026-10-31T20:00:00Z'),'verified_active');
 const first=dataset();first.vehicles[0].verification={result:'not_found',checkedAt:'2026-10-31T19:00:00Z',url:row.url};
 const sameDay=buildInventory({previous:first,muse:feed(),now:'2026-10-31T20:00:00Z'});assert.equal(sameDay.vehicles[0].listingState,'stale');
 const next={...row,verification_date:'2026-11-01'};
 const newer=buildInventory({previous:first,muse:feed([next],'2026-11-01'),now:'2026-11-01T18:00:00Z'});
 assert.equal(newer.vehicles[0].listingState,'verified_active');assert.equal(newer.vehicles[0].verification,undefined);assert.equal(newer.vehicles[0].verificationHistory[0].result,'not_found');
});
test('buyer criteria: hybrid compact SUVs, Civic Hybrids and Corolla Hybrids, 2022-2026, under 40k miles and up to $36k',()=>{
 const q=o=>rankVehicles([{...dataset().vehicles[0],type:'HEV',year:2024,mileage:20000,price:32000,state:'AZ',trim:'',...o}],now)[0];
 const groups={'Honda CR-V Hybrid':'suv','Toyota RAV4 Hybrid':'suv','Toyota Corolla Cross Hybrid':'suv','Hyundai Tucson Hybrid':'suv','Lexus NX 350h':'suv','Mitsubishi Outlander PHEV':'suv','Honda Civic Hybrid':'civic','Toyota Corolla Hybrid':'corolla'};
 for(const [name,group] of Object.entries(groups)){const v=q({name});assert.equal(v.eligibility.qualifies,true,name);assert.equal(v.group,group,name);}
 assert.equal(q({name:'Honda Civic',trim:'Sport Hybrid'}).group,'civic');
 for(const name of ['Kia Sorento Hybrid','Toyota Highlander Hybrid','Lexus RX 350h','Toyota Venza','Hyundai Santa Fe Hybrid','Honda Civic','Toyota Corolla','Honda Accord Hybrid'])assert.equal(q({name}).eligibility.qualifies,false,name);
 const name='Honda CR-V Hybrid';
 for(const o of [{year:2022},{year:2026},{price:36000},{price:35999.99},{mileage:39999},{price:19800},{type:'PHEV'}])assert.equal(q({name,...o}).eligibility.qualifies,true,JSON.stringify(o));
 for(const o of [{year:2021},{year:2027},{mileage:40000},{price:36000.01},{price:39999},{state:'UT'},{type:'Gasoline'},{mileage:null},{price:null}])assert.equal(q({name,...o}).eligibility.qualifies,false,JSON.stringify(o));
});
test('only a recently opened listing with a clean-title report and resolved fees can be the daily pick',()=>{
 const base={...dataset().vehicles[0],name:'Honda CR-V Hybrid',type:'HEV',year:2024,mileage:20000,price:32000,state:'AZ',listingState:'verified_active',lastVerified:now.slice(0,10),checked:now.slice(0,10),title:'Reported clean',fees:390,accidents:'None reported'};
 const t=o=>rankVehicles([{...base,...o}],now)[0];
 assert.equal(t({}).tier,'verified');assert.deepEqual(t({}).openChecks,[]);
 assert.equal(t({fees:null,feesIncluded:true}).tier,'verified');
 assert.equal(t({fees:null}).tier,'check');assert(t({fees:null}).openChecks.includes('Dealer fees not confirmed'));
 assert.equal(t({title:'Unknown'}).tier,'check');assert.equal(t({title:'Seller claims clean'}).tier,'check');
 assert.equal(t({accidents:'1 accident reported'}).tier,'check');
 assert.equal(t({listingState:'awaiting_verification'}).tier,'check');
 assert.equal(t({lastVerified:'2026-01-01',checked:'2026-01-01'}).tier,'old');
 assert.equal(t({name:'Kia Sorento Hybrid'}).tier,null);assert.equal(t({price:36001}).tier,null);
});
test('Muse fee and title fields feed the verified tier',()=>{
 const base={...row,model:'Honda CR-V Hybrid',year:2024,mileage:20000,price:32000,history:'',title_history:'Clean title',accident_history:'0 accidents reported'};
 const one=o=>rankVehicles(normalizeMuse(feed([{...base,...o}])),now)[0];
 assert.equal(one({}).title,'Reported clean');assert.equal(one({}).accidents,'None reported');
 assert(one({}).openChecks.includes('Dealer fees not confirmed'));
 assert.equal(one({dealer_fees:499}).fees,499);assert.equal(one({dealer_fees:499}).tier,'verified');
 assert.equal(one({fees_included:true}).tier,'verified');
 assert.equal(one({concerns:'Good Deal; price includes fees'}).tier,'verified');
 assert.equal(one({dealer_fees:499,title_history:null}).tier,'check');
});
test('iSeeCars car links count as car-specific; iSeeCars search pages do not',async()=>{
 const {directListingUrl}=await import('../dist/listings.js');
 const car='https://www.iseecars.com/cars-for-sale#id=1UJLeDHf1hz--s2Rz7jrSgA%3D%3D';
 assert.equal(directListingUrl(car),car);assert(directListingUrl(car.replace('#','?#')));
 for(const u of ['https://www.iseecars.com/cars-for-sale','https://www.iseecars.com/cars-for-sale#id=','https://www.iseecars.com/cars-for-sale#id=abc','https://www.iseecars.com/used_cars-t5989-used-kia-sorento-hybrid-for-sale','https://www.iseecars.com/used_cars-t1#id=1UJLeDHf1hz--s2Rz7jrSgA%3D%3D','https://evil.example/cars-for-sale#id=1UJLeDHf1hz--s2Rz7jrSgA%3D%3D'])assert.equal(directListingUrl(u),'',u);
 const base={...row,model:'Kia Niro Hybrid',trim:'LX',year:2026,mileage:8400,price:20495,url:car,verified_active:true,history:'',title_history:'No title issues reported',accident_history:'0 accidents reported',fees_included:true};
 const one=o=>rankVehicles(normalizeMuse(feed([{...base,...o}])),now)[0];
 assert.equal(one({}).tier,'verified');
 assert.deepEqual(one({verified_active:null}).openChecks,['Listing not opened individually']);
 assert(one({url:'https://www.iseecars.com/used_cars-t5989-used-kia-niro-for-sale',verified_active:null}).openChecks.includes('No link to the specific car'));
});
test('Muse title and accident wording: title problems are shown apart, buybacks are removed, unknowns never pass as clean',()=>{
 const base={...row,model:'Toyota Corolla Hybrid',trim:'LE',year:2025,mileage:9000,price:22000,verified_active:true,history:'',title_history:'Clean title',accident_history:'0 accidents reported',fees_included:true};
 const one=o=>rankVehicles(normalizeMuse(feed([{...base,...o}])),now)[0];
 assert.equal(one({}).tier,'verified');
 assert.equal(one({title_history:'No title issues reported'}).title,'Reported clean');
 for(const bad of ['Title issue reported','Branded title','Manufacturer buyback','Salvage / total-loss title issue reported']){
  const v=one({title_history:bad}),buyback=/buyback/i.test(bad);assert.equal(v.title,'Reported branded title',bad);
  // The buyers accept restored titles: shown in their own tier, never verified. Manufacturer buybacks stay out.
  assert.equal(v.tier,buyback?null:'branded',bad);assert.equal(isArchived(v,now),buyback,bad);
  if(!buyback)assert.equal(v.openChecks.length,1,bad);
  if(!buyback)assert.match(v.openChecks[0],/salvage/i.test(bad)?/^Listed with a salvage title/:/^Title problem reported/,bad);
 }
 assert.equal(one({title_history:null,history:'',concerns:'EXCLUDED: salvage title per AutoCheck'}).tier,'branded');
 const rebuilt=one({title_history:'Rebuilt title'});assert.equal(rebuilt.tier,'branded');assert.equal(rebuilt.titleBrand,'Rebuilt title');assert.match(rebuilt.openChecks[0],/^Rebuilt or restored title/);
 assert.equal(one({title_history:'Restored title'}).tier,'branded');
 // An odometer brand means the mileage limit cannot be checked, so the car is removed like a buyback.
 for(const never of ['Odometer brand','Not actual mileage'])assert.equal(one({title_history:never}).tier,null,never);
 assert.equal(one({title_history:null,history:'Clean title; not a salvage title',concerns:''}).tier,'verified');
 // An older free-text note must not override a newer structured finding.
 assert.equal(one({history:'CarGurus: clean title, 0 accidents',title_history:'Title issue reported'}).tier,'branded');
 assert.equal(one({title_history:'Not shown',history:'clean title per seller'}).title,'Unknown');
 const acc=(a,h='')=>one({accident_history:a,history:h});
 assert.deepEqual(acc('1 accident(s) reported').openChecks,['Accident reported']);
 assert.equal(acc('2 accidents reported').accidents,'2 accidents reported');assert.deepEqual(acc('2 accidents reported').openChecks,['Accident reported']);
 assert.deepEqual(acc('Minor-to-moderate damage reported').openChecks,['Damage reported']);
 assert.equal(acc('1 accident reported','0 accidents per older note').accidents,'1 accident reported');
 assert.deepEqual(acc('Not shown').openChecks,['Accident history not shown']);assert.equal(acc('Not shown').tier,'check');
 assert.deepEqual(acc('Accident history mentioned, count unclear').openChecks,['Accident history not shown']);
 assert.equal(acc('Accident history mentioned, count unclear','CarGurus: 0 accidents, 1 owner').accidents,'None reported');
 assert.equal(acc('No accidents reported').tier,'verified');
});
test('buyer preferences rank but never filter: AWD, preferred makes, private sellers, heated seats and CarPlay',()=>{
 const base={...row,model:'Honda CR-V Hybrid',trim:'EX',year:2024,mileage:20000,price:30000,drivetrain:'FWD',verified_active:true,history:'',title_history:'Clean title',accident_history:'0 accidents reported'};
 const one=o=>rankVehicles(normalizeMuse(feed([{...base,...o}])),now)[0];
 const plain=one({});assert.equal(plain.tier,'check');assert.deepEqual(plain.openChecks,['Dealer fees not confirmed']);assert.equal(plain.sellerType,null);
 assert(one({drivetrain:'AWD'}).score>plain.score);
 assert(one({model:'Hyundai Tucson Hybrid'}).score<plain.score);assert.equal(one({model:'Hyundai Tucson Hybrid'}).eligibility.qualifies,true);
 assert(one({heated_seats:true,carplay:true}).score>plain.score);assert.deepEqual(one({heated_seats:true,carplay:false}).features,{heatedSeats:true,carPlay:false});
 // A private seller has no dealer fees to confirm, so the fee check falls away.
 const priv=one({seller:'Owner in Mesa (private seller)'});assert.equal(priv.sellerType,'private');assert.equal(priv.tier,'verified');assert(priv.score>plain.score);
 assert.equal(one({seller_type:'private'}).sellerType,'private');
 // Muse records private cars with dealer_fees 0. A clean title on the seller's word alone still blocks the verified tier.
 assert.equal(one({seller_type:'private',dealer_fees:0}).tier,'verified');
 const claim=one({seller_type:'private',dealer_fees:0,history_basis:'seller_claim'});assert.equal(claim.title,'Seller claims clean');assert.deepEqual(claim.openChecks,['Clean title is only a seller claim']);assert.equal(one({seller:'Kia of Cerritos (dealer)'}).sellerType,'dealer');
});
test('cars removed earlier for a restored or branded title return as title-problem leads; buybacks stay removed',()=>{
 const base={...row,model:'Toyota Corolla Hybrid',trim:'LE',year:2025,mileage:9000,price:22000,verified_active:true,history:'',accident_history:'0 accidents reported',fees_included:true};
 const run=title=>{
  const first=buildInventory({muse:feed([{...base,title_history:title}]),now});
  // Simulate the earlier rule, which archived every title problem.
  Object.assign(first.vehicles[0],{listingState:'excluded',evidence:{source:'Muse',reason:'Muse reports a title problem: '+title}});
  const next=buildInventory({previous:first,muse:feed([{...base,title_history:title,verification_date:'2026-11-01'}],'2026-11-01'),now:'2026-11-01T18:00:00Z'});
  return rankVehicles(next.vehicles,'2026-11-01T18:00:00Z')[0];
 };
 assert.equal(run('Title issue reported').tier,'branded');assert.equal(run('Salvage / total-loss title issue reported').tier,'branded');
 assert.equal(run('Manufacturer buyback').tier,null);
});
test('photo links recorded by a feed are kept as supplied, with unsafe or placeholder links dropped',async()=>{
 const {photosFor}=await import('../dist/photos.js');
 const v=normalizeMuse(feed([{...row,photos:['https://cdn.example.com/a.jpg','http://insecure.example.com/b.jpg','https://cdn.example.com/no-image.png',{url:'https://cdn.example.com/c.jpg'},'javascript:alert(1)']}]))[0];
 assert.deepEqual(v.suppliedPhotos.items,['https://cdn.example.com/a.jpg','https://cdn.example.com/c.jpg']);
 const p=photosFor({...v,listingPhotos:null});assert.equal(p.verified,false);assert.equal(p.items.length,2);
 assert.equal(normalizeMuse(feed([{...row,photos:[]}]))[0].suppliedPhotos,undefined);
});
test('an incomplete Muse row is skipped and counted without losing the feed',()=>{
 const rows=[1,2,3,4,5].map(i=>({...row,vin:'KNDRH4LG7P519380'+i,url:'https://www.cargurus.com/details/46085186'+i}));
 const out=buildInventory({muse:feed([...rows,{...row,vin:null,listing_id:'bad',mileage:null}]),now});
 assert.equal(out.sources.muse.error,null);assert.equal(out.sources.muse.imported,5);assert.equal(out.sources.muse.skippedRows.length,1);
});
test('missing, stale, blocked and false-only records are never assumed unavailable',()=>{
 const first=dataset(),other={...row,vin:'KNDRH4LG7P5193809',url:'https://www.cargurus.com/details/460851868'};
 const missing=buildInventory({previous:first,muse:feed([other]),now});
 const old=missing.vehicles.find(v=>v.vin===row.vin);assert.equal(listingState(old,now),'stale');assert(!isArchived(old,now));
 const falseFlag=normalizeMuse(feed([{...row,verified_active:false}]))[0];assert(!isArchived(falseFlag,now));
 const blocked={...first.vehicles[0],verification:{result:'inaccessible'}};assert.equal(listingState(blocked,now),'verified_active');assert(!isArchived(blocked,now));
 const gone={...first.vehicles[0],verification:{result:'not_found'}};assert.equal(listingState(gone,now),'stale');assert(!isArchived(gone,now));
 assert.equal(listingState(first.vehicles[0],'2026-11-09T00:00:00Z'),'stale');
});
test('explicit sold/removed evidence and disqualifying buybacks archive but preserve history',()=>{
 const unavailable={...row,verified_active:false,new_vs_prior:'Edmunds page says vehicle no longer available — sold or removed'};
 const a=buildInventory({previous:dataset(),muse:feed([unavailable]),now});assert.equal(a.vehicles[0].listingState,'confirmed_unavailable');assert.equal(a.counts.active,0);assert.equal(a.counts.archived,1);assert(a.vehicles[0].priceHistory.length);
 const excluded={...row,new_vs_prior:'EXCLUDED — manufacturer buyback reported; fails clean-title criterion'};
 const b=buildInventory({previous:dataset(),muse:feed([excluded]),now});assert.equal(b.vehicles[0].listingState,'excluded');
});
test('ranking is identical for independent and Muse agents and does not use supplied ranks',()=>{
 const original=dataset().vehicles[0],a={...original,origin:'Muse',discoveryAgents:['Muse'],rank:1},b={...original,origin:'ChatGPT',discoveryAgents:['ChatGPT'],rank:999};
 const x=rankVehicles([a],now)[0],y=rankVehicles([b],now)[0];assert.equal(x.score,y.score);assert.deepEqual(x.rankReasons,y.rankReasons);
});
test('feed rejects malformed data instead of replacing last known good',()=>{
 for(const bad of [{...row,hybrid_type:'Gasoline'},{...row,price:'25000'},{...row,vin:'bad'},{...row,verification_date:'2026-02-31'}])assert.throws(()=>normalizeMuse(feed([bad])));
 const bad=dataset();bad.vehicles.push(structuredClone(bad.vehicles[0]));assert.throws(()=>validateDataset(bad));
});
test('direct seller blocks, redirects and 404s do not mean sold; explicit unavailable does',async()=>{
 const v={...dataset().vehicles[0],sources:[{url:'https://dealer.example/inventory/used-2023-kia-sorento-hybrid-'+row.vin.toLowerCase()+'/'}]};
 const response=(status,body,url,redirected=false)=>async()=>({status,ok:status===200,text:async()=>body,url:url||v.sources[0].url,redirected});
 assert.equal((await checkSeller(v,response(403,''),now)).result,'inaccessible');
 assert.equal((await checkSeller(v,response(404,''),now)).result,'not_found');
 assert.equal((await checkSeller(v,response(200,'Homepage','https://dealer.example/',true),now)).result,'redirected');
 assert.equal((await checkSeller(v,response(200,'Inventory','https://dealer.example/inventory?vehicleStatus=unavailable',true),now)).result,'unavailable');
 assert.equal((await checkSeller(v,response(200,'<title>2023 Kia Sorento</title>'+row.vin+' contact form CAPTCHA'),now)).result,'observed');
});
test('historical baseline and all current canonical records have defensible unique identities',async()=>{
 const historical=JSON.parse(await readFile(new URL('../dist/muse-feed-snapshot.json',import.meta.url),'utf8'));
 assert.equal(normalizeMuse(historical).length,historical.listings.length);
});
test('all four October 31 removals remain in history with evidence-based states',async()=>{
 const historical=JSON.parse(await readFile(new URL('../dist/muse-prior-snapshot.json',import.meta.url),'utf8'));
 const overrides=JSON.parse(await readFile(new URL('../data/verification-overrides.json',import.meta.url),'utf8'));
 const expected={'KNDRG4LG4N5110224':'excluded','KNDRHDLGXP5185400':'confirmed_unavailable','KNDRH4LG9P5169625':'confirmed_unavailable','KNDRHDLG0P5189018':'stale'};
 const data=buildInventory({seedVehicles:normalizeMuse(historical),muse:feed(),overrides,now});
 for(const [vin,state]of Object.entries(expected)){const v=data.vehicles.find(v=>v.vin===vin);assert(v,vin+' must survive feed removal');assert.equal(v.listingState,state);assert(v.priceHistory.length);assert(v.evidence.reason);}
});
test('HTML supplement requires matching report date and exact row count',()=>{
 const h='<p class="meta">Saturday, October 31, 2026 — report</p><h2>All verified-active listings today (1)</h2><table><tr><th>heading</th></tr><tr>'+['2021 Toyota Highlander Hybrid XLE','Full hybrid','83,952 mi','AWD','$29,500','Covina, CA','Future Walker Cars','Clean title; 0 accidents; 1 previous owner','<a href="https://www.cargurus.com/details/458285167">View listing</a>'].map(x=>'<td>'+x+'</td>').join('')+'</tr></table>';
 const rows=parseMuseSupplement(h,'2026-10-31');assert.equal(rows.length,1);assert.equal(rows[0].listing_id,'https://www.cargurus.com/details/458285167');assert.equal(rows[0].vin,null);
 assert.equal(normalizeMuse(feed(rows))[0].lastVerified,'2026-10-31');assert.throws(()=>parseMuseSupplement(h,'2026-10-30'));assert.throws(()=>parseMuseSupplement(h.replace('today (1)','today (2)'),'2026-10-31'));
});
