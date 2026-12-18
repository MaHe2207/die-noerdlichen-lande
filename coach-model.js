// Repeating monthly timetable and positions derived from the private GIS only.
export const MONTH_MINUTES=24*1440;
const mod=(n,m)=>((n%m)+m)%m;
export function pendulumLines(routes,schedule){
 if(!Array.isArray(routes)||routes.length!==24||!schedule||typeof schedule!=='object'||Array.isArray(schedule)||Object.keys(schedule).length!==24)throw Error('Vollständiger Pendelfahrplan erforderlich.');
 const pairs=new Map();for(const r of routes){if(!pairs.has(r.route_id))pairs.set(r.route_id,[]);pairs.get(r.route_id).push(r);}
 if(pairs.size!==12)throw Error('Zwölf Linien erforderlich.');
 return [...pairs].map(([id,p])=>{const h=p.find(r=>r.richtung_id===id+'-hin'),b=p.find(r=>r.richtung_id===id+'-rueck');if(!h||!b||h.start!==b.ziel||h.ziel!==b.start)throw Error('Fahrtrichtungen ungültig.');
 const days=+h.tage,cycle=days+Number(b.tage);if(!Number.isInteger(days)||days<1||days!==+b.tage||24%cycle)throw Error('Umlauf ungültig.');
 const a=schedule[h.richtung_id],z=schedule[b.richtung_id];if(!Array.isArray(a)||!Array.isArray(z)||a.length!==24/cycle||z.length!==24/cycle)throw Error('Abfahrtsanzahl ungültig.');
 const phase=mod((Math.min(...a)-480)/1440,cycle);if(!Number.isInteger(phase))throw Error('Abfahrt muss um 08:00 Uhr sein.');
 const expected=(offset)=>Array.from({length:24},(_,i)=>i).filter(i=>mod(i-phase-offset,cycle)===0).map(i=>i*1440+480);
 for(const [actual,exp] of [[a,expected(0)],[z,expected(days)]])if([...actual].sort((a,b)=>a-b).some((n,i)=>n!==exp[i]))throw Error('Pendelumlauf überschneidet sich oder ist unvollständig.');
 return {id,h,b,days,cycle,phase};});
}
export function importPendulum(pack,routes){if(pack?.format!=='nl-coach-pendulum-v1')throw Error('Private Pendelfahrplandatei auswählen.');pendulumLines(routes,pack.schedule);return Object.fromEntries(Object.entries(pack.schedule).map(([id,a])=>[id,[...a].sort((x,y)=>x-y)]));}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function locate(seg,t){const f=Math.max(0,Math.min(1,(t-seg.t0)/(seg.t1-seg.t0)));return {xy:seg.a.map((v,i)=>v+(seg.b[i]-v)*f),angle:Math.atan2(-(seg.b[1]-seg.a[1]),seg.b[0]-seg.a[0])};}
function pathPoint(path,t){return locate(path.segs.find(s=>t<s.t1)??path.segs.at(-1),t);}
function preparePath(r,roads,places){
 if(+r.faehren||+r.stadt_h||r.stages.length!==+r.tage)throw Error('Postkutschenetappen müssen ohne Fähr- und Stadthalt vorliegen.');
 let t=0,last=null;const segs=[];
 for(const [id,dir] of r.sections){const road=roads.get(id);if(!road||![-1,1].includes(dir))throw Error('Straßenabschnitt fehlt.');const speed=2*Number(road.info['Fußtempo (km/h)']);if(!(speed>0))throw Error('Tempo fehlt.');const coords=dir===1?road.geometry.coordinates:[...road.geometry.coordinates].reverse();if(last&&distance(last,coords[0])>.05)throw Error('Trasse nicht durchgängig.');for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i],dt=distance(a,b)/1000/speed;if(dt>0){segs.push({a,b,t0:t,t1:t+dt});t+=dt;}}last=coords.at(-1);}
 if(!segs.length||Math.abs(t-Number(r.gesamt_h))>.001)throw Error('Trassenzeit stimmt nicht.');
 const point=id=>places.get(id)?.anchor??r.wild.filter(w=>w.rast_id===id).map(w=>[+w.x_welt_m,+w.y_welt_m])[0];
 const path={segs,stages:[],total:t};let start=0;
 for(const [i,s] of r.stages.entries()){const from=point(s.start_id),to=point(s.ziel_id);if(!from||!to||!Number.isFinite(+s.gesamt_h)||+s.gesamt_h<=0||+s.gesamt_h>10)throw Error('Rastetappe ungültig.');const end=i===r.stages.length-1?t:start+Number(s.gesamt_h);if(distance(pathPoint(path,start).xy,from)>10||distance(pathPoint(path,end).xy,to)>10)throw Error('Rastpunkt stimmt nicht mit Trasse überein.');path.stages.push({start,end,from,to,startName:s.start,endName:s.ziel});start=end;}
 return path;
}
export function prepareCoachMap(dataset,schedule){const routes=dataset.routes.filter(r=>r.verkehrsmittel==='Postkutsche'),roads=new Map(dataset.objects.filter(o=>o.layer==='roads').map(o=>[o.id,o])),places=new Map(dataset.objects.filter(o=>['places','special'].includes(o.layer)).map(o=>[o.id,o]));return pendulumLines(routes,schedule).map(l=>({...l,paths:[preparePath(l.h,roads,places),preparePath(l.b,roads,places)]}));}
export function coachPositions(lines,day,minute){if(!Number.isInteger(day)||day<1||day>24||!Number.isInteger(minute)||minute<0||minute>=1440)return [];return lines.map(l=>{
 // Most recent trip started at 08:00; before 08:00 use previous day's trip.
 const daily=day-1-(minute<480?1:0),elapsed=mod(daily-l.phase,l.cycle),dir=elapsed<l.days?0:1,index=elapsed%l.days,r=dir?l.b:l.h,path=l.paths[dir],st=path.stages[index],time=(minute-480)/60;
 let position,state,place,next;
 if(minute<480||time>=st.end-st.start){position={xy:st.to,angle:0};state=index===l.days-1?'Am Zielort':'Tagesrast';place=st.endName;next={day:mod(daily+1,24)+1,time:'08:00',from:place};}
 else {position=pathPoint(path,st.start+time);state='Unterwegs';place=null;next={day:mod(daily+1,24)+1,time:'08:00',from:st.endName};}
 const nextEnd=mod(daily+(l.days-index),24)+1;
 return {id:l.id,start:r.start,target:r.ziel,stage:index+1,days:l.days,state,place,xy:position.xy,angle:position.angle,next,nextEnd:{day:nextEnd,time:'08:00',from:r.ziel},routeId:r.richtung_id};});}
