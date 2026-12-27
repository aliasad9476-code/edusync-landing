'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {readFileSync,existsSync}=require('node:fs');
const {createWeek,displayTime}=require('../docs/assets/planner.js');
const root=path.resolve(__dirname,'../docs');
const html=readFileSync(path.join(root,'index.html'),'utf8');
const css=readFileSync(path.join(root,'assets/landing.css'),'utf8');
const js=readFileSync(path.join(root,'assets/planner.js'),'utf8');
test('The sample dashboard has three subjects, four assignments and two study blocks plus a break',()=>{
  const w=createWeek();
  assert.equal(w.notes.length,3);
  assert.equal(w.upcoming().length,4);
  assert.deepEqual(w.upcoming().slice(0,3).map(x=>[x.title,x.day]),[
    ['English essay',0],['Math worksheet',1],['Science revision',3]
  ]);
  assert.equal(w.sessions.length,3);
  assert.equal(w.sessions.filter(x=>x.study).length,2);
});
test('Completing and reopening work updates the queue without losing the task',()=>{
  const w=createWeek();
  w.tasks[0].done=true;
  assert.equal(w.upcoming()[0].index,1);
  w.tasks.forEach(x=>{x.done=true});
  assert.deepEqual(w.upcoming(),[]);
  w.tasks[2].done=false;
  assert.equal(w.upcoming()[0].title,'Science revision');
  assert.equal(w.tasks.length,4);
});
test('Adding homework preserves chronological order and rejects invalid entries',()=>{
  const w=createWeek();
  assert.ok(w.add('  Water cycle ','Science',2));
  assert.equal(w.upcoming()[2].title,'Water cycle');
  assert.equal(w.upcoming()[2].index,4);
  for (const data of [[' ', 'Math',0],['x','Art',0],['x','Math',7],['x','Math',-1],['x','English',2.5],['x'.repeat(61),'Science',1]]) {
    assert.equal(w.add(...data),false);
  }
  assert.equal(w.tasks.length,5);
});
test('New study blocks are sorted and bad, duplicate or reserved times are rejected',()=>{
  const w=createWeek();
  assert.ok(w.schedule('Science','07:15'));
  assert.equal(w.sessions[0].time,'07:15');
  for(const time of ['16:25','07:15','08:60','24:00','9',''])assert.equal(w.schedule('English',time),false);
  assert.equal(w.schedule('Unknown','10:00'),false);
  assert.equal(w.sessions.length,4);
  assert.deepEqual(['00:00','07:15','12:05','17:59'].map(displayTime),['12:00 am','7:15 am','12:05 pm','5:59 pm']);
});
test('Reset creates independent notes, tasks and study blocks',()=>{
  const first=createWeek();
  first.notes[0]='Example';
  first.tasks[3].done=true;
  first.schedule('Math','12:00');
  const next=createWeek();
  assert.notEqual(next.notes[0],first.notes[0]);
  assert.equal(next.upcoming().length,4);
  assert.equal(next.sessions.length,3);
});
test('Public build keeps the sample choice local and avoids payment or data collection',()=>{
  assert.match(html,/data-build="preview"/);
  assert.doesNotMatch(js,/\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|eval)\b/);
  assert.doesNotMatch(html,/<(?:iframe|form|embed|object)\b/i);
  assert.match(html,/PKR 300\/month/);
  for(const choice of ['trial','demo']) assert.ok(html.includes('data-open="'+choice+'"'));
  assert.equal(JSON.parse(readFileSync(path.resolve(root,'../vercel.json'),'utf8')).outputDirectory,'docs');
});
test('All internal links, controls, JavaScript IDs, fonts and static files resolve on a project subpath',()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    if(url.startsWith('#')) assert.ok(ids.includes(url.slice(1)),url);
    else {assert.ok(url.startsWith('./assets/'),url);assert.ok(existsSync(path.resolve(root,url)),url);}
  }
  for(const [,id] of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
  for(const [,file] of css.matchAll(/url\("([^"]+)"\)/g))assert.ok(existsSync(path.resolve(root,'assets',file)),file);
  assert.equal(css.split('{').length,css.split('}').length);
});
