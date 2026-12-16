import {firebaseConfig} from './config.js';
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
  save:async(cid,parts)=>{const b=fire.writeBatch(db);b.set(fire.doc(db,'campaigns',cid,'state','published'),parts.published);b.set(fire.doc(db,'campaigns',cid,'state','private'),parts.private);await b.commit();}
 };
}
