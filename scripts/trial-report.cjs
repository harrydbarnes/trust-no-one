// Run with the project owner's Firebase CLI login. Only aggregates leave this process.
const auth = require('../node_modules/firebase-tools/lib/auth');
const { Client } = require('../node_modules/firebase-tools/lib/apiv2');
auth.setActiveAccount({}, auth.getGlobalDefaultAccount());
const api = new Client({auth:true, apiVersion:'v1', urlPrefix:'https://firestore.googleapis.com'});
const games = ['TraitorTile','Breakfast','Spot','ChestHunt'];
async function records(collectionId) {
  const response = await api.post('/projects/trust-no-one-a774c/databases/(default)/documents:runQuery',
    {structuredQuery:{from:[{collectionId, allDescendants:true}],
      select:{fields:['game','date','points'].map(fieldPath=>({fieldPath}))}}},
    {skipLog:{body:true}});
  const result = new Map();
  for(const {document:d} of response.body) {
    if(!d || !d.name.includes('/games/')) continue;
    const date=d.fields.date?.stringValue, game=d.fields.game?.stringValue;
    if(!date || date<'2027-01-01' || !games.includes(game)) continue;
    result.set(d.name.replace('/'+collectionId+'/', '/'), {date,game,points:Number(d.fields.points?.integerValue)});
  }
  return result;
}
(async()=>{
  const [starts,scores]=await Promise.all(['trialStarts','scores'].map(records));
  const rows=[...starts].map(([key,s])=>({...s,points:scores.get(key)?.points}));
  const report = list => {
    const finished=list.filter(r=>Number.isInteger(r.points));
    const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'n/a';
    return {starts:list.length,finished:finished.length,completion:pct(finished.length,list.length),
      average:finished.length?(finished.reduce((n,r)=>n+r.points,0)/finished.length).toFixed(2):'n/a',
      solved:pct(finished.filter(r=>r.game==='Breakfast'?r.points>=8:r.points>0).length,finished.length)};
  };
  console.log('Scoring days only. One start per league player, game and date. Today is provisional.');
  console.table(Object.fromEntries(games.map(g=>[g,report(rows.filter(r=>r.game===g))])));
  const breakfast=rows.filter(r=>r.game==='Breakfast');
  console.table([...new Set(breakfast.map(r=>r.date))].sort().map(date=>({date,...report(breakfast.filter(r=>r.date===date))})));
})().catch(err=>{console.error(err.message);process.exitCode=1});
