import {mapSpec,chunkId,decodeMap} from './world-model.js?v=092';
import {travelSpec} from './travel-spec.js?v=092';
import {decodeTravel} from './travel-model.js?v=092';
import {pendulumLines} from './coach-model.js?v=092';
import {equalData} from './restore-model.js?v=092';
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const revisions=Object.freeze([mapSpec.revision,travelSpec.revision]);
export function gisSpec(rev){if(rev===mapSpec.revision)return mapSpec;if(rev===travelSpec.revision)return travelSpec;throw Error('Nicht unterstützte GIS-Revision.');}
export function orderedChunks(rev,rows){const spec=gisSpec(rev);if(!Array.isArray(rows)||rows.length!==spec.count)throw Error('Unvollständiges GIS-Paket.');const byId=new Map();for(const r of rows){if(!exact(r,['id','data'])||!exact(r.data,['payload'])||typeof r.data.payload!=='string'||byId.has(r.id))throw Error('Ungültiger GIS-Abschnitt.');byId.set(r.id,r.data.payload);}const ordered=Array.from({length:spec.count},(_,i)=>({id:chunkId(i),data:{payload:byId.get(chunkId(i))}}));if(ordered.some((r,i)=>typeof r.data.payload!=='string'||!r.data.payload.length||r.data.payload.length>500000||(i!==spec.count-1&&r.data.payload.length!==500000)||!/^[A-Za-z0-9+/]+={0,2}$/.test(r.data.payload)))throw Error('GIS-Abschnitte ungültig.');return ordered;}
export async function verifyGIS(rev,rows){const ordered=orderedChunks(rev,rows),chunks=ordered.map(r=>r.data.payload);if(rev===mapSpec.revision)await decodeMap(chunks);else await decodeTravel(chunks);return ordered;}
export function gisPlan(verified,current){const expected=new Map(verified.map(r=>[r.id,r.data]));const seen=new Set();let identical=0,conflicts=0;for(const r of current){if(seen.has(r.id)||!expected.has(r.id)||!equalData(r.data,expected.get(r.id)))conflicts++;else identical++;seen.add(r.id);}return {missing:verified.filter(r=>!seen.has(r.id)),identical,conflicts};}
export async function coachRestoreData(doc,travelRows){if(!exact(doc,['payload'])||typeof doc.payload!=='string'||doc.payload.length>20000)throw Error('Fahrplan ungültig.');const schedule=JSON.parse(doc.payload),ordered=orderedChunks(travelSpec.revision,travelRows),travel=await decodeTravel(ordered.map(r=>r.data.payload));pendulumLines(travel.postkutschen,schedule);return doc;}
export function coachDecision(expected,current,releases){if(current!==null)return equalData(expected,current)?'identical':'conflict';return releases.length===2&&releases.every(x=>x===null)?'missing':'dependency';}
