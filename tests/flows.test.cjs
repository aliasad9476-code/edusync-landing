'use strict';
/* Exercise the event handlers with small DOM test doubles. These tests do
   not emulate browser layout, keyboard behavior or network requests. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../docs/assets/planner.js'),'utf8');

class Element {
  constructor(tag) {
    this.tag=tag; this.dataset={}; this.children=[]; this.selectedIndex=0;
    this.classList={toggle(){},contains(){return false;}};
  }
  replaceChildren(...kids){this.children=kids;}
  append(...kids){this.children.push(...kids);}
  get lastChild(){return this.children.at(-1);}
  get firstChild(){return this.children[0];}
  descendants(){return this.children.flatMap(c=>[c,...c.descendants()]);}
  querySelectorAll(tag){return this.descendants().filter(n=>n.tag===tag);}
  querySelector(tag){return this.querySelectorAll(tag)[0];}
  contains(n){return this.descendants().includes(n);}
  get value(){return this.tag==='select'?this.children[this.selectedIndex]?.textContent:this.content;}
  set value(s){this.content=s;}
  get elements(){return {route:this.querySelectorAll('input').find(x=>x.checked)};}
  setAttribute(k,v){this[k]=v;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  matches(){return false;}
  closest(selector){return (selector==='a,button' && this.tag==='button')||
    (selector==='input[data-check]' && this.dataset.check!==undefined)?this:null;}
  focus(){}
  scrollIntoView(){}
}
function page(hash='',isMobile=false){
  const ids={}, handlers={};
  const get=id=>ids[id]??=new Element('div');
  const document={getElementById:get,createElement:n=>new Element(n),querySelectorAll:()=>[],
    documentElement:{dataset:{build:'preview'}},addEventListener(type,fn){handlers[type]=fn;}};
  const window={matchMedia:()=>({matches:isMobile})};
  vm.runInNewContext(src,{document,location:{hash},window});
  const click=dataset=>{const target=new Element('button');target.dataset=dataset;handlers.click({target,preventDefault(){}});};
  const dialog=get('dialog-body');
  const submit=()=>dialog.querySelector('form').onsubmit({preventDefault(){}});
  return {get,click,submit,dialog,handlers};
}
test('Trial uses read-only examples and returns to the planner',()=>{
  const {click,submit,dialog,get}=page();
  click({open:'trial'});
  assert.equal(dialog.firstChild.textContent,'Start with confidence');
  assert.equal(dialog.querySelector('form').elements.route.value,'trial');
  submit();
  assert.deepEqual(dialog.querySelectorAll('input').map(n=>[n.value,n.readOnly]),[['Sample student',true],['student@example.com',true]]);
  submit();
  assert.equal(dialog.firstChild.textContent,'Trial preview');
  dialog.querySelector('button').onclick();
  assert.equal(get('dialog').open,false);
  assert.equal(get('overview').hidden,false);
});
test('Demo opens on a phone, accepts a sample time, runs four tour steps and returns',()=>{
  const {submit,dialog,get}=page('#demo',true);
  assert.equal(dialog.querySelector('form').elements.route.value,'demo');
  submit();dialog.querySelector('select').selectedIndex=1;submit();
  assert.match(dialog.children[1].textContent,/Sunday, 3:00 pm PKT/);
  dialog.querySelector('button').onclick();
  for(const title of ['Homework','My timetable','My notes','Progress']){
    assert.equal(get('panel-title').textContent,title);
    get('tour-next').onclick();
  }
  assert.ok(get('tour').hidden);
  assert.equal(get('today').hidden,false);
});
test('Changing the selected exploration route overrides the original button',()=>{
  const {submit,dialog}=page('#trial');
  for(const n of dialog.querySelectorAll('input'))n.checked=n.value==='demo';
  submit();assert.equal(dialog.firstChild.textContent,'Book a demo');
});
test('Completing, adding, editing, then resetting restores the starting sample',()=>{
  const {get,handlers,click,dialog,submit}=page('',true);
  const target=get('next-list').querySelector('input');
  target.checked=true;handlers.change({target});
  assert.equal(get('next-task').textContent,'Math worksheet - Tue');
  assert.equal(get('due-count').textContent,'3 pending tasks');
  click({add:''});
  dialog.querySelector('input').value='Reading';submit();
  assert.equal(get('task-count').textContent,'05');
  click({pane:'plan'});get('panel-body').querySelector('button').onclick();submit();
  assert.equal(get('block-count').textContent,'03');
  click({pane:'notes'});const note=get('panel-body').querySelector('textarea');
  note.value='An example';note.oninput();
  click({pane:'progress'});assert.equal(get('panel-body').firstChild.textContent,'1 of 5 tasks complete');
  click({pane:'notes'});assert.equal(get('panel-body').querySelector('textarea').value,'An example');
  click({reset:''});dialog.querySelector('button').onclick();
  assert.equal(get('task-count').textContent,'04');
  assert.equal(get('block-count').textContent,'02');
  assert.equal(get('next-task').textContent,'English essay - Mon');
});
