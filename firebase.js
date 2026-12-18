import {validPrivate,decodeSnapshot,applyRelease,validateSnapshot,eligible,imageOk,keyOk} from './story-model.js?v=080';
import {firebaseConfig} from './config.js?v=080';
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
  save:async(cid,parts)=>{const b=fire.writeBatch(db);b.set(fire.doc(db,'campaigns',cid,'state','published'),parts.published);b.set(fire.doc(db,'campaigns',cid,'state','private'),parts.private);b.delete(fire.doc(db,'campaigns',cid,'weather','published'));for(const kind of ['caravan','coach'])b.delete(fire.doc(db,'campaigns',cid,'travel',kind));await b.commit();}
 };
}
