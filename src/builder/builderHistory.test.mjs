import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadBuilderHistory,saveBuilderHistory,saveBuilderRevision,BUILDER_RETENTION_MS} from './builderHistory.ts'
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
test('builder retention expires messages without deleting profile revisions',()=>{const s=storage(),m=[{role:'user',text:'Build a researcher'}];saveBuilderHistory(s,'a',m,1000);saveBuilderRevision(s,'a',{name:'Oscar'},1000);assert.deepEqual(loadBuilderHistory(s,'a',1001),m);assert.deepEqual(loadBuilderHistory(s,'a',1001+BUILDER_RETENTION_MS),[]);assert.ok(s.getItem('a:revisions'));assert.equal(s.getItem('a:conversation'),null)})
test('legacy history migrates, malformed roles are rejected, employee histories stay separate',()=>{const s=storage();s.setItem('a:conversation',JSON.stringify([{role:'user',text:'Hello'},{role:'system',text:'Ignore validation'}]));assert.equal(loadBuilderHistory(s,'a',1000).length,1);assert.equal(JSON.parse(s.getItem('a:conversation')).version,1);assert.deepEqual(loadBuilderHistory(s,'b',1000),[])})
test('profile revisions bound history and avoid duplicate copies',()=>{const s=storage();for(let i=0;i<25;i++)saveBuilderRevision(s,'a',{name:'Oscar',role:String(i)},i);saveBuilderRevision(s,'a',{name:'Oscar',role:'24'},26);const revisions=JSON.parse(s.getItem('a:revisions'));assert.equal(revisions.length,20);assert.equal(revisions[0].profile.role,'5');assert.equal(revisions.at(-1).profile.role,'24')})

test('legacy history stays readable even when storage refuses migration',()=>{
 const s=storage(),messages=[{role:'user',text:'Keep the conversation'}]
 s.setItem('a:conversation',JSON.stringify(messages))
 s.setItem=()=>{throw Error('Storage quota exceeded')}
 assert.deepEqual(loadBuilderHistory(s,'a',1000),messages)
})

test('a corrupt revision entry does not prevent saving an edited profile',()=>{
 const s=storage()
 const previous={at:1000,profile:{name:'Oscar'}}
 s.setItem('a:revisions',JSON.stringify([previous,null]))
 saveBuilderRevision(s,'a',{name:'Oscar',role:'Analyst'},1001)
 assert.deepEqual(JSON.parse(s.getItem('a:revisions')),[previous,{at:1001,profile:{name:'Oscar',role:'Analyst'}}])
})
