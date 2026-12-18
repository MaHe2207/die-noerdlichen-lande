import {validLocationRef} from './world-model.js?v=090';
export const campaigns = Object.freeze({cy:'Crixus & Yuna',ev:'Elowen & Vaelindra'});
export const months = ['Tauzeit','Knospenzeit','Blütenzeit','Heuzeit','Hochsonne','Reifezeit','Kelterzeit','Laubzeit','Nebelzeit','Frostzeit'];
export const weekdays = ['Lichttag','Erdtag','Wegtag','Werkstag','Wachtag','Stilltag'];
// Vorläufige Bezeichnungen der sechs bestätigten Vierstundenabschnitte.
export const periods = ['Tiefe Nacht','Früher Morgen','Vormittag','Nachmittag','Abend','Nacht'];
export function validDate(d){return d && ['era','year','month','day','period'].every(k=>Number.isSafeInteger(d[k])) && d.era>=1&&d.era<=1000000&&d.year>=1&&d.year<=1000000&&d.month>=1&&d.month<=10&&d.day>=1&&d.day<=24&&d.period>=0&&d.period<6;}
export function advance(d){if(!validDate(d))throw new Error('Datum ungültig.');const n={...d};if(++n.period===6){n.period=0;if(++n.day===25){n.day=1;if(++n.month===11){n.month=1;n.year++;}}}if(!validDate(n))throw new Error('Datum außerhalb des Bereichs.');return n;}
export function dateLabel(d){return validDate(d)?`${d.day}. ${months[d.month-1]} ${d.era}Ä ${d.year}`:'Nicht festgelegt';}
export function weekday(d){return validDate(d)?weekdays[(d.day-1)%6]:'';}
export function periodLabel(d){return validDate(d)?periods[d.period]:'Nicht festgelegt';}
export function playerCredentials(code){const m=code.trim().match(/^([a-z0-9][a-z0-9-]{2,31})\.([A-Za-z0-9_-]{20,128})$/);if(!m)throw new Error('Zugangscode ungültig.');return {email:`${m[1]}@spieler.invalid`,password:m[2]};}
export function allowedCampaigns(profile){if(!profile||profile.active!==true)return [];if(profile.role==='gm')return Object.keys(campaigns);if(profile.role!=='player'||!Object.hasOwn(campaigns,profile.campaignId)||typeof profile.characterId!=='string'||!profile.characterId)return [];return [profile.campaignId];}
export function splitState(d,publicPlace,secretPlace,locationRef=null){if(!validDate(d))throw new Error('Datum ungültig.');const locationLabel=publicPlace.trim(),locationPrivate=secretPlace.trim();if(locationLabel.length>160||locationPrivate.length>240)throw new Error('Ortsbezeichnung zu lang.');return {published:{era:d.era,year:d.year,month:d.month,day:d.day,period:d.period,locationLabel},private:{locationPrivate,...(validLocationRef(locationRef)?{locationRef:{key:locationRef.key,x:locationRef.x,y:locationRef.y}}:{})}};}
// Quellen: Begegnungsgenerator.html; APP-001.0.2-E01/E02. Projektregel, nicht SRD.
const names=['Nichts','Räuber Lager','Rebellen Lager','Kultisten Lager','Monster Lager','Räuber Angriff','Rebellen Angriff','Kultisten Angriff','Monster Angriff','Bundesorganisation','Gräfliche Organisation','Städtische Organisation','Unternehmen','Postkutsche','Händler','Adeliger mit Gefolgschaft','Reisendengruppe','Einzelner Reisender gut','Einzelner Reisender böse'];
const base=[38,2,2,2,10,2,2,2,10,3,4,2,3,4,4,1,3,3,3];
export function encounterTable(profile){const weights=[...base];if(profile==='caravan') [weights[0],weights[5],weights[6],weights[7],weights[8]]=[42,1,1,2,8];else if(profile==='coach') [weights[0],weights[5],weights[6],weights[7],weights[8]]=[44,1,1,1,7];else if(profile!=='solo')throw new Error('Reiseprofil ungültig.');let start=1;return names.map((name,i)=>{const end=start+weights[i]-1;const row={name,weight:weights[i],start,end};start=end+1;return row;});}
export function encounterFor(profile,roll){if(!Number.isInteger(roll)||roll<1||roll>100)throw new Error('W100 ungültig.');return encounterTable(profile).find(x=>roll>=x.start&&roll<=x.end);}
export function rollD100(){const a=new Uint32Array(1);const limit=Math.floor(2**32/100)*100;do{crypto.getRandomValues(a);}while(a[0]>=limit);return a[0]%100+1;}
