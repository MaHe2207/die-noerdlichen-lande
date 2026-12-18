import {prepareCoachMap,coachPositions} from './coach-model.js?v=092';
import {validDate,dateLabel} from './model.js?v=092';
import {travelSpec} from './travel-spec.js?v=092';
import {decodeTravel} from './travel-model.js?v=092';
import {mapTemplate} from './map-template.js?v=092';
import {mapSpec,chunkId,validChunks,decodeMap,locationLabelFor,buildFrame} from './world-model.js?v=092';
const $=id=>document.getElementById(id);
export function createWorld({getContext,notice,onChoose}){
 let epoch=0,frame=null,objects=null,importing=false,coachLines=[],dateStamp="";
 const isGM=c=>c.verified&&c.profile?.role==='gm'&&!!c.cid;
 const alive=(token,c)=>{const n=getContext();return token===epoch&&isGM(n)&&n.cid===c.cid&&n.uid===c.uid;};
 const status=s=>{$('worldStatus').textContent=s;};
 function sendCoaches(){const c=getContext(),d=c.published;if(!frame||!isGM(c))return;const a=$('coachMapTime').value.split(':').map(Number),minute=a[0]*60+a[1];const markers=validDate(d)&&$('coachMapVisible').checked?coachPositions(coachLines,d.day,minute):[];frame.contentWindow?.postMessage({type:'nl-coach-positions-v1',markers},'*');}
 function refresh(){if(!frame)return;const d=getContext().published,stamp=JSON.stringify(d&&[d.era,d.year,d.month,d.day,d.period]);if(stamp!==dateStamp){dateStamp=stamp;if(validDate(d))$('coachMapTime').value=String(d.period*4).padStart(2,'0')+':00';} $('coachMapTime').disabled=!validDate(d)||!coachLines.length;$('coachMapStatus').textContent=coachLines.length?(validDate(d)?dateLabel(d):'Spielzeit nicht festgelegt.'): 'Pendelfahrplan noch nicht importiert.';sendCoaches();}
 async function loadCoaches(decoded,c,token){coachLines=[];try{const schedule=await c.api.coachSchedule();if(!alive(token,c))return;if(Object.keys(schedule).length)coachLines=prepareCoachMap(JSON.parse(decoded.text),schedule);refresh();}catch(e){if(alive(token,c)){$('coachMapStatus').textContent='Postkutschenpositionen nicht verfügbar: '+e.message;sendCoaches();}}}
 function close(){epoch++;coachLines=[];dateStamp='';$('coachMapControls').hidden=true;frame?.remove();frame=null;objects=null;$('mapHost').replaceChildren();$('worldFile').value='';$('worldImport').open=false;$('worldImportButton').disabled=importing;$('mapLoad').disabled=importing;status('');}
 function render(decoded,c){frame?.remove();objects=decoded.objects;frame=document.createElement('iframe');frame.title='Weltkarte';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.addEventListener('load',sendCoaches);frame.srcdoc=buildFrame(mapTemplate,decoded.text,c.privateState?.locationRef);$('mapHost').replaceChildren(frame);$('coachMapControls').hidden=false;refresh();loadCoaches(decoded,c,epoch);status('');}
 async function load(){const c=getContext(),token=++epoch;if(!isGM(c))return;coachLines=[];dateStamp='';$('coachMapControls').hidden=true;frame?.remove();frame=null;objects=null;$('mapHost').replaceChildren();if(!c.online){status('Keine Verbindung.');return;}status('Weltkarte wird geladen …');$('mapLoad').disabled=true;$('worldImportButton').disabled=true;
 try{const rows=await c.api.mapChunks(mapSpec.revision);if(!alive(token,c))return;if(!rows.length){status('Weltkarte noch nicht importiert.');$('worldImport').open=true;return;}const chunks=Array.from({length:mapSpec.count},(_,i)=>rows.find(r=>r.id===chunkId(i))?.payload);if(rows.length!==mapSpec.count)throw Error('Kartenpaket unvollständig.');const decoded=await decodeMap(chunks);if(alive(token,c))render(decoded,getContext());}
 catch(e){if(alive(token,c))status('Weltkarte nicht verfügbar. '+(e.message||'Verbindung prüfen.'));}finally{if(alive(token,c)){$('mapLoad').disabled=importing;$('worldImportButton').disabled=importing;}}
 }
 async function runImport(){const c=getContext(),token=++epoch,file=$('worldFile').files[0];if(importing||!isGM(c)||!c.online||!file)return;importing=true;coachLines=[];dateStamp='';$('coachMapControls').hidden=true;frame?.remove();frame=null;objects=null;$('mapHost').replaceChildren();$('mapLoad').disabled=true;$('worldImportButton').disabled=true;status('Kartenpaket wird geprüft …');
 try{if(file.size>20_000_000)throw Error('Datei zu groß.');const pack=JSON.parse(await file.text());if(pack.format!=='nl-world-travel-v1'||!pack.map||!pack.travel)throw Error('Welt- und Reisepaket auswählen.');const p=pack.map;const q=pack.travel;if(q.format!==travelSpec.format||q.revision!==travelSpec.revision||q.sha256!==travelSpec.sha256)throw Error('Falsches Reisepaket.');await decodeTravel(q.chunks);if(p.format!==mapSpec.format||p.revision!==mapSpec.revision||p.sha256!==mapSpec.sha256||!validChunks(p.chunks))throw Error('Falsches Kartenpaket.');const decoded=await decodeMap(p.chunks);if(!alive(token,c))return;for(let i=0;i<travelSpec.count;i+=4){if(!alive(token,c))return;await c.api.writeMapChunks(travelSpec.revision,q.chunks.slice(i,i+4).map((payload,j)=>({id:chunkId(i+j),payload})));}for(let i=0;i<mapSpec.count;i+=4){if(!alive(token,c))return;await c.api.writeMapChunks(mapSpec.revision,p.chunks.slice(i,i+4).map((payload,j)=>({id:chunkId(i+j),payload})));if(alive(token,c))status(`Import: ${Math.min(i+4,mapSpec.count)} / ${mapSpec.count}`);}
 if(!alive(token,c))return;await Promise.all(['cy','ev'].map(cid=>c.api.withdrawTravel(cid,'caravan')));
 if(alive(token,c)){render(decoded,getContext());$('worldImport').open=false;$('worldFile').value='';notice('Weltkarte und Reisen importiert.');}}
 catch(e){if(alive(token,c))status('Import fehlgeschlagen. '+(e.message||'Datei erneut auswählen.'));}finally{importing=false;$('mapLoad').disabled=false;$('worldImportButton').disabled=false;}
 }
 window.addEventListener('message',e=>{const c=getContext();if(!isGM(c)||!frame||e.source!==frame.contentWindow||e.data?.type!=='nl-map-location-v1'||!objects)return;try{const r=e.data.location;const label=locationLabelFor(r,objects);onChoose({key:r.key,x:r.x,y:r.y},label);}catch{notice('Kartenpunkt ungültig.',true);}});
 $('coachMapVisible').onchange=sendCoaches;$('coachMapTime').oninput=sendCoaches;$('mapLoad').onclick=load;$('worldImportButton').onclick=runImport;
 return {open:load,close,refresh};
}
