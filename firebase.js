import {verifyGIS,gisPlan,coachRestoreData,coachDecision} from './gis-restore-model.js?v=092';
import {travelSpec} from './travel-spec.js?v=092';
import {chunkId} from './world-model.js?v=092';
import {restorePaths,restoreValues,classifyRestore,restoreDependencies,dependenciesOk} from './restore-model.js?v=092';
import {validPrivate,decodeSnapshot,applyRelease,validateSnapshot,eligible,imageOk,keyOk} from './story-model.js?v=092';
import {selection,includesStory,validBackupEntry} from './backup-model.js?v=092';
import {firebaseConfig} from './config.js?v=092';
export async function connect(){
 if(!['apiKey','authDomain','projectId','appId'].every(k=>typeof firebaseConfig[k]==='string'&&firebaseConfig[k].trim()))throw new Error('Einrichtung erforderlich');
 const base='https://www.gstatic.com/firebasejs/13.5.1/';
 const [app,auth,fire]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);
 const instance=app.initializeApp(firebaseConfig),a=auth.getAuth(instance),db=fire.initializeFirestore(instance,{localCache:fire.memoryLocalCache()});
 return {
  onUser:fn=>auth.onAuthStateChanged(a,fn),
  login:async(email,password)=>{await auth.setPersistence(a,auth.browserLocalPersistence);return auth.signInWithEmailAndPassword(a,email,password);},
  reset:email=>auth.sendPasswordResetEmail(a,email),
  logout:()=>auth.signOut(a),
  profile:(uid,fn,err)=>fire.onSnapshot(fire.doc(db,'users',uid),{includeMetadataChanges:true},s=>fn(s.exists()?s.data():null,s.metadata.fromCache),err),
  state:(cid,kind,fn,err)=>fire.onSnapshot(fire.doc(db,'campaigns',cid,'state',kind),{includeMetadataChanges:true},s=>fn(s.exists()?s.data():null,s.metadata.fromCache),err),
  catalogList:async(kind)=>(await fire.getDocsFromServer(fire.query(fire.collection(db,'catalogIndex'),fire.where('kind','==',kind)))).docs.map(s=>({key:s.id,...s.data()})),
  catalogIndex:async(key)=>{const s=await fire.getDocFromServer(fire.doc(db,'catalogIndex',key));return s.exists()?{key:s.id,...s.data()}:null;},
  catalogDetail:async(key)=>{const s=await fire.getDocFromServer(fire.doc(db,'catalogDetails',key));return s.exists()?s.data():null;},
  players:async(cid)=>(await fire.getDocsFromServer(fire.query(fire.collection(db,'users'),fire.where('campaignId','==',cid)))).docs.map(s=>({uid:s.id,...s.data()})).filter(p=>p.active===true&&p.role==='player'),
  watchKeys:(path,fn,err)=>fire.onSnapshot(fire.collection(db,...path),{includeMetadataChanges:true},s=>fn(s.docs.map(d=>d.id),s.metadata.fromCache),err),
  hasKey:async(path,key)=>(await fire.getDocFromServer(fire.doc(db,...path,key))).exists(),
  toggleKey:async(path,key,on)=>{const ref=fire.doc(db,...path,key);if(on)await fire.setDoc(ref,{enabled:true});else await fire.deleteDoc(ref);},
  importRows:async(rows)=>{const b=fire.writeBatch(db);for(const r of rows){b.set(fire.doc(db,'catalogIndex',r.key),r.index);b.set(fire.doc(db,'catalogDetails',r.key),r.detail);}await b.commit();},
  groups:async(cid)=>(await fire.getDocsFromServer(fire.collection(db,'campaigns',cid,'encounters'))).docs.map(s=>({id:s.id,...JSON.parse(s.data().payload)})),
  saveGroup:async(cid,id,data)=>{const ref=id?fire.doc(db,'campaigns',cid,'encounters',id):fire.doc(fire.collection(db,'campaigns',cid,'encounters'));await fire.setDoc(ref,{payload:JSON.stringify(data)});return ref.id;},
  deleteGroup:(cid,id)=>fire.deleteDoc(fire.doc(db,'campaigns',cid,'encounters',id)),
  merchantConfig:async()=>{const s=await fire.getDocFromServer(fire.doc(db,'toolConfig','merchant'));return s.exists()?JSON.parse(s.data().payload):null;},
  saveMerchantConfig:c=>fire.setDoc(fire.doc(db,'toolConfig','merchant'),{payload:JSON.stringify(c)}),
  lootConfig:async()=>{const s=await fire.getDocFromServer(fire.doc(db,'toolConfig','loot'));return s.exists()?JSON.parse(s.data().payload):null;},
  saveLootConfig:c=>fire.setDoc(fire.doc(db,'toolConfig','loot'),{payload:JSON.stringify(c)}),
  mapChunks:async(revision)=>(await fire.getDocsFromServer(fire.collection(db,'mapData',revision,'chunks'))).docs.map(s=>({id:s.id,payload:s.data().payload})),
  writeMapChunks:async(revision,rows)=>{const b=fire.writeBatch(db);for(const row of rows)b.set(fire.doc(db,'mapData',revision,'chunks',row.id),{payload:row.payload});await b.commit();},
  weatherProfiles:async()=>{const s=await fire.getDocFromServer(fire.doc(db,'toolConfig','weather'));return s.exists()?JSON.parse(s.data().payload):null;},
  saveWeatherProfiles:p=>fire.setDoc(fire.doc(db,'toolConfig','weather'),{payload:JSON.stringify(p)}),
  weatherEvents:async(cid)=>{const s=await fire.getDocFromServer(fire.doc(db,'campaigns',cid,'weather','events'));return s.exists()?JSON.parse(s.data().payload):[];},
  saveWeatherEvents:async(cid,e)=>{const b=fire.writeBatch(db);b.set(fire.doc(db,'campaigns',cid,'weather','events'),{payload:JSON.stringify(e)});b.delete(fire.doc(db,'campaigns',cid,'weather','published'));await b.commit();},
  watchWeather:(cid,fn,err)=>fire.onSnapshot(fire.doc(db,'campaigns',cid,'weather','published'),{includeMetadataChanges:true},s=>fn(s.exists()?s.data():null,s.metadata.fromCache),err),
  releaseWeather:(cid,w,ref)=>fire.runTransaction(db,async t=>{const [pub,priv]=await Promise.all([t.get(fire.doc(db,'campaigns',cid,'state','published')),t.get(fire.doc(db,'campaigns',cid,'state','private'))]);const d=pub.data(),r=priv.data()?.locationRef;if(!d||!r||!['era','year','month','day','period'].every(k=>d[k]===w[k])||!['key','x','y'].every(k=>r[k]===ref[k]))throw Error('Spielstand geändert.');t.set(fire.doc(db,'campaigns',cid,'weather','published'),w);}),
  withdrawWeather:cid=>fire.deleteDoc(fire.doc(db,'campaigns',cid,'weather','published')),
  coachSchedule:async()=>{const s=await fire.getDocFromServer(fire.doc(db,'toolConfig','coachSchedule'));return s.exists()?JSON.parse(s.data().payload):{};},
  saveCoachSchedule:(next,previous)=>fire.runTransaction(db,async t=>{const ref=fire.doc(db,'toolConfig','coachSchedule'),s=await t.get(ref);if((s.exists()?s.data().payload:'{}')!==JSON.stringify(previous))throw Error('Fahrplan wurde geändert. Neu öffnen.');t.set(ref,{payload:JSON.stringify(next)});for(const cid of ['cy','ev'])t.delete(fire.doc(db,'campaigns',cid,'travel','coach'));}),
  watchTravel:(cid,kind,fn,err)=>fire.onSnapshot(fire.doc(db,'campaigns',cid,'travel',kind),{includeMetadataChanges:true},s=>fn(s.exists()?s.data():null,s.metadata.fromCache),err),
  releaseTravel:(cid,kind,release,ref,schedule)=>fire.runTransaction(db,async t=>{if(!['caravan','coach'].includes(kind))throw Error('Ungültige Freigabe.');const [pub,priv]=await Promise.all([t.get(fire.doc(db,'campaigns',cid,'state','published')),t.get(fire.doc(db,'campaigns',cid,'state','private'))]);const d=pub.data(),r=priv.data()?.locationRef;if(!d||!r||!['era','year','month','day','period'].every(k=>d[k]===release[k])||!['key','x','y'].every(k=>r[k]===ref[k]))throw Error('Spielstand geändert.');if(kind==='coach'){const sc=await t.get(fire.doc(db,'toolConfig','coachSchedule'));if((sc.exists()?sc.data().payload:'{}')!==JSON.stringify(schedule))throw Error('Fahrplan geändert.');}t.set(fire.doc(db,'campaigns',cid,'travel',kind),release);}),
  withdrawTravel:(cid,kind)=>fire.deleteDoc(fire.doc(db,'campaigns',cid,'travel',kind)),
  storyList:async()=>(await fire.getDocsFromServer(fire.collection(db,'storyPrivate'))).docs.map(s=>({id:s.id,...JSON.parse(s.data().payload)})),
  storyImage:async(id)=>{const s=await fire.getDocFromServer(fire.doc(db,'storyImages',id));return s.exists()?s.data().data:null;},
  storySnapshot:async(cid)=>{const s=await fire.getDocFromServer(fire.doc(db,'campaigns',cid,'story','published'));return decodeSnapshot(s.exists()?s.data():null);},
  watchStory:(cid,fn,err)=>fire.onSnapshot(fire.doc(db,'campaigns',cid,'story','published'),{includeMetadataChanges:true},s=>{try{fn(decodeSnapshot(s.exists()?s.data():null),s.metadata.fromCache);}catch(e){err(e);}},err),
  importStory:({id,entry,images})=>fire.runTransaction(db,async t=>{if(!keyOk(id)||!validPrivate(entry)||entry.scope!=='unassigned'||images.some(i=>!keyOk(i.id)||!imageOk(i.data)))throw Error('Ungültiger Import.');const ref=fire.doc(db,'storyPrivate',id);if((await t.get(ref)).exists())return false;for(const im of images)t.set(fire.doc(db,'storyImages',im.id),{data:im.data});t.set(ref,{payload:JSON.stringify(entry)});return true;}),
  saveStory:(id,entry,old,images)=>fire.runTransaction(db,async t=>{if(!keyOk(id)||!validPrivate(entry)||images.some(i=>!keyOk(i.id)||!imageOk(i.data)))throw Error('Ungültiger Eintrag.');const ref=fire.doc(db,'storyPrivate',id);const s=await t.get(ref);if((s.exists()?s.data().payload:null)!==old)throw Error('Eintrag wurde geändert. Neu öffnen.');const snaps=await Promise.all(['cy','ev'].map(c=>t.get(fire.doc(db,'campaigns',c,'story','published'))));for(let i=0;i<2;i++){const c=['cy','ev'][i],d=decodeSnapshot(snaps[i].exists()?snaps[i].data():null);if(!eligible(entry,c)&&(d.entries.some(e=>e.id===id)||d.edges.some(e=>e.id===id)))throw Error('Zuerst Freigabe der anderen Kampagne aufheben.');}for(const im of images)t.set(fire.doc(db,'storyImages',im.id),{data:im.data});t.set(ref,{payload:JSON.stringify(entry)});}),
  releaseStory:(cid,id,old,choice)=>fire.runTransaction(db,async t=>{const ref=fire.doc(db,'campaigns',cid,'story','published'),source=await t.get(fire.doc(db,'storyPrivate',id)),s=await t.get(ref);if(!source.exists()||source.data().payload!==old)throw Error('Eintrag wurde geändert. Neu öffnen.');const next=applyRelease(decodeSnapshot(s.exists()?s.data():null),id,JSON.parse(old),choice,cid);t.set(ref,validateSnapshot(next));return next;}),
  backupProject:firebaseConfig.projectId,
  exportBackup:async(scope,selected,check)=>{
   selection(scope,selected);const out={},cids=scope==='all'?['cy','ev']:[scope];
   const ensure=()=>{if(!check())throw Error('Sicherung abgebrochen.');};
   const get=async(...path)=>{ensure();const s=await fire.getDocFromServer(fire.doc(db,...path));ensure();return s.exists()?s.data():null;};
   const list=async(...path)=>{ensure();const s=await fire.getDocsFromServer(fire.collection(db,...path));ensure();return s.docs.map(d=>({id:d.id,data:d.data()}));};
   for(const module of selected){ensure();if(module==='story'){
    const entries=(await list('storyPrivate')).map(r=>({id:r.id,entry:JSON.parse(r.data.payload)})).filter(r=>includesStory(r.entry,scope));
    const published=[];for(const cid of cids)published.push({cid,data:await get('campaigns',cid,'story','published')});
    const keys=new Set([...entries.flatMap(r=>r.entry.images),...published.flatMap(r=>r.data?.imageKeys??[])]),images=[];
    for(const id of keys){const im=await get('storyImages',id);if(!im)throw Error('Ein referenziertes Storybild fehlt.');images.push({id,data:im.data});}out.story={entries,images,published};
   }else if(module==='campaign'){
    const users=await list('users');out.campaign=[];for(const cid of cids){const docs={};for(const [kind,id] of [['state','private'],['state','published'],['weather','events'],['weather','published'],['travel','caravan'],['travel','coach']])docs[kind+'/'+id]=await get('campaigns',cid,kind,id);const grants=[];for(const u of users.filter(u=>u.data.campaignId===cid))grants.push({uid:u.id,entries:await list('campaigns',cid,'playerGrants',u.id,'entries')});out.campaign.push({cid,docs,encounters:await list('campaigns',cid,'encounters'),groupItems:await list('campaigns',cid,'groupItems'),grants});}
   }else if(module==='catalog'){out.catalog=[];for(const r of await list('catalogIndex')){const detail=await get('catalogDetails',r.id);if(!detail)throw Error('Ein Katalogdetail fehlt.');out.catalog.push({...r,detail});}
   }else if(module==='config'){out.config={};for(const k of ['merchant','loot','weather','coachSchedule'])out.config[k]=await get('toolConfig',k);}
   else if(module==='gis'){out.gis={};for(const rev of ['r10-map-v04','r10-travel-v02'])out.gis[rev]=await list('mapData',rev,'chunks');}}
   ensure();return out;
  },
  previewGIS:async(rev,rows)=>{const expected=await verifyGIS(rev,rows);const current=(await fire.getDocsFromServer(fire.collection(db,'mapData',rev,'chunks'))).docs.map(s=>({id:s.id,data:s.data()}));const p=gisPlan(expected,current);return {missing:p.missing.length,identical:p.identical,conflicts:p.conflicts};},
  restoreGIS:async(rev,rows,active)=>{const expected=await verifyGIS(rev,rows);if(!active())throw Error('Abgebrochen.');const current=(await fire.getDocsFromServer(fire.collection(db,'mapData',rev,'chunks'))).docs.map(s=>({id:s.id,data:s.data()}));const p=gisPlan(expected,current);if(p.conflicts)throw Error('Abweichende vorhandene GIS-Abschnitte. Kein Überschreiben.');let added=0;for(const row of p.missing){if(!active())throw Error('Abgebrochen; erneute Vorschau erforderlich.');const result=await fire.runTransaction(db,async t=>{if(!active())throw Error('Abgebrochen.');const ref=fire.doc(db,'mapData',rev,'chunks',row.id),s=await t.get(ref);if(s.exists()){if(gisPlan([row],[{id:s.id,data:s.data()}]).conflicts)throw Error('GIS-Konflikt. Erneut prüfen.');return false;}if(!active())throw Error('Abgebrochen.');t.set(ref,row.data);return true;});if(result)added++;}return added;},
  previewCoachRestore:async(doc)=>{const read=async p=>{const s=await fire.getDocFromServer(fire.doc(db,...p));return s.exists()?s.data():null;};const rows=(await fire.getDocsFromServer(fire.collection(db,'mapData',travelSpec.revision,'chunks'))).docs.map(s=>({id:s.id,data:s.data()}));await coachRestoreData(doc,rows);return coachDecision(doc,await read(['toolConfig','coachSchedule']),await Promise.all(['cy','ev'].map(c=>read(['campaigns',c,'travel','coach']))));},
  restoreCoach:async(doc,active)=>fire.runTransaction(db,async t=>{if(!active())throw Error('Abgebrochen.');const ref=fire.doc(db,'toolConfig','coachSchedule');const ids=Array.from({length:travelSpec.count},(_,i)=>chunkId(i));const snaps=await Promise.all([t.get(ref),...['cy','ev'].map(c=>t.get(fire.doc(db,'campaigns',c,'travel','coach'))),...ids.map(id=>t.get(fire.doc(db,'mapData',travelSpec.revision,'chunks',id)))]);const data=s=>s.exists()?s.data():null;await coachRestoreData(doc,snaps.slice(3).map((s,i)=>({id:ids[i],data:data(s)})));const status=coachDecision(doc,data(snaps[0]),snaps.slice(1,3).map(data));if(status!=='missing')return status;if(!active())throw Error('Abgebrochen.');t.set(ref,doc);return 'added';}),
  previewRestore:async(r)=>{const paths=restorePaths(r);const read=async p=>{const s=await fire.getDocFromServer(fire.doc(db,...p));return s.exists()?s.data():null;};const result=classifyRestore(r,await Promise.all(paths.map(read)));return result==='missing'&&!dependenciesOk(r,await Promise.all(restoreDependencies(r).map(read)))?'dependency':result;},
  restorePrivateRow:r=>fire.runTransaction(db,async t=>{const paths=restorePaths(r),refs=paths.map(p=>fire.doc(db,...p));const read=async ref=>{const s=await t.get(ref);return s.exists()?s.data():null;};const result=classifyRestore(r,await Promise.all(refs.map(read)));if(result!=='missing')return result;const dependencies=await Promise.all(restoreDependencies(r).map(p=>read(fire.doc(db,...p))));if(!dependenciesOk(r,dependencies))return 'dependency';const vals=restoreValues(r);for(let i=0;i<refs.length;i++)t.set(refs[i],vals[i]);return 'added';}),
  restoreBackupStory:({id,entry,images})=>fire.runTransaction(db,async t=>{
   if(!keyOk(id)||!validBackupEntry(entry)||images.length!==entry.images.length||new Set(images.map(im=>im.id)).size!==images.length||images.some(im=>!keyOk(im.id)||!imageOk(im.data)||!entry.images.includes(im.id)))throw Error('Ungültiger Storyeintrag.');
   const ref=fire.doc(db,'storyPrivate',id);if((await t.get(ref)).exists())return 'exists';
   if(entry.kind==='relation'){for(const k of [entry.from,entry.to]){const s=await t.get(fire.doc(db,'storyPrivate',k)),e=s.exists()?JSON.parse(s.data().payload):null;if(!e||e.kind==='relation'||!(e.scope===entry.scope||(['cy','ev'].includes(entry.scope)&&e.scope==='world')))return 'dependency';}}
   const snaps=await Promise.all(images.map(im=>t.get(fire.doc(db,'storyImages',im.id))));
   if(snaps.some((s,i)=>s.exists()&&s.data().data!==images[i].data))return 'image-conflict';
   // Keine Publikationen schreiben. Auch verwaiste Freigaben dürfen durch Import nicht neue Bilder sichtbar machen.
   const pubs=await Promise.all(['cy','ev'].map(c=>t.get(fire.doc(db,'campaigns',c,'story','published'))));
   for(const p of pubs){if(!p.exists())continue;const d=decodeSnapshot(p.data());if(d.entries.some(e=>e.id===id)||d.edges.some(e=>e.id===id)||images.some((im,i)=>!snaps[i].exists()&&p.data().imageKeys.includes(im.id)))return 'release-conflict';}
   for(let i=0;i<images.length;i++)if(!snaps[i].exists())t.set(fire.doc(db,'storyImages',images[i].id),{data:images[i].data});t.set(ref,{payload:JSON.stringify(entry)});return 'added';
  }),
  save:async(cid,parts)=>{const b=fire.writeBatch(db);b.set(fire.doc(db,'campaigns',cid,'state','published'),parts.published);b.set(fire.doc(db,'campaigns',cid,'state','private'),parts.private);b.delete(fire.doc(db,'campaigns',cid,'weather','published'));for(const kind of ['caravan','coach'])b.delete(fire.doc(db,'campaigns',cid,'travel',kind));await b.commit();}
 };
}
