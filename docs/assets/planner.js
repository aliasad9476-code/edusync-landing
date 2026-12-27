'use strict';
// The public planner keeps fictional classroom examples in memory for this page only.
const subjects = ['English', 'Math', 'Science'];
const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

function createWeek() {
  const tasks = [
    {title:'English essay', subject:'English', day:0},
    {title:'Math worksheet', subject:'Math', day:1},
    {title:'Science revision', subject:'Science', day:3},
    {title:'Read chapter 5', subject:'English', day:4}
  ];
  const sessions = [
    {title:'English essay', time:'16:00', study:true},
    {title:'Study break', time:'16:25', study:false},
    {title:'Math worksheet', time:'16:35', study:true}
  ];
  const notes = ['Essay outline\nWrite a clear opening sentence. Support it with two examples.',
    'Fractions\nUse a common denominator before adding fractions.',
    'Plant cells\nReview the functions of the nucleus, cell wall and chloroplasts.'];
  return {
    tasks, sessions, notes,
    upcoming() {
      return tasks.map((t,i)=>({...t, index:i})).filter(t=>!t.done).sort((a,b)=>a.day-b.day);
    },
    add(title,subject,day) {
      title=title.trim();
      if(!title || title.length>60 || !subjects.includes(subject) || !Number.isInteger(day) || !days[day]) return false;
      tasks.push({title,subject,day,done:false});
      return true;
    },
    schedule(subject,time) {
      if(!subjects.includes(subject)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||sessions.some(s=>s.time===time)) return false;
      sessions.push({title:subject+' study block',time,study:true});
      sessions.sort((a,b)=>a.time.localeCompare(b.time));
      return true;
    }
  };
}
function displayTime(t) {
  const [h,m]=t.split(':');
  return (Number(h)%12||12)+':'+m+(Number(h)<12?' am':' pm');
}
function start() {
  const $=id=>document.getElementById(id);
  const el=(name,text,cls)=>{
    const n=document.createElement(name);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const cta=(text,action)=>{
    const b=el('button',text,'button primary');b.type='button';b.onclick=action;return b;
  };
  const mobile=()=>window.matchMedia('(max-width:560px)').matches;
  const modal=$('dialog'), body=$('dialog-body'), panel=$('panel-body');
  const connected=document.documentElement.dataset.build==='server';
  let week=createWeek(), noteIndex=0, tourStep=-1;
  const focus=n=>{n.setAttribute('tabindex','-1');n.focus({preventScroll:true});};
  const pad=n=>String(n).padStart(2,'0');
  const announce=t=>{$('status').textContent=t;};
  function taskRow(task,index) {
    const row=el('label',undefined,'task');
    const input=el('input');input.type='checkbox';input.checked=!!task.done;input.dataset.check=index;
    row.append(input,el('span',task.title),el('small',days[task.day]));
    return row;
  }
  function update() {
    const queue=week.upcoming();
    const next=queue[0];
    $('next-task').textContent=next?next.title+' - '+days[next.day].slice(0,3):'All caught up';
    $('due-count').textContent=queue.length+' pending '+(queue.length===1?'task':'tasks');
    $('task-count').textContent=pad(week.tasks.length);
    $('session-count').textContent=week.sessions.length+' sessions today';
    $('block-count').textContent=pad(week.sessions.filter(s=>s.study).length);
    $('next-list').replaceChildren(...queue.slice(0,3).map(t=>taskRow(t,t.index)));
    if(!queue.length){
      const b=el('button','All done. Review your progress','under');b.dataset.pane='progress';
      $('next-list').append(b);
    }
  }
  const titles={overview:'Dashboard',subjects:'My subjects',homework:'Homework',plan:'My timetable',notes:'My notes',progress:'Progress'};
  function selectField(text,values) {
    const label=el('label',text,'entry'),select=el('select');
    values.forEach(t=>select.append(el('option',t)));
    label.append(select);return [label,select];
  }
  function listRow(title,detail,action) {
    const row=el(action?'button':'div',undefined,'item');
    row.append(el('strong',title),el('small',detail));
    if(action){row.type='button';row.onclick=action;}
    return row;
  }
  function showPane(name, jump=false) {
    if(!(name in titles))return;
    update();
    document.querySelectorAll('.sidebar button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===name)));
    const home=name==='overview';
    for(const id of ['today','overview','floater'])$(id).hidden=!home;
    $('detail').hidden=home;
    $('panel-title').textContent=titles[name];
    panel.replaceChildren();
    const list=el('div',undefined,'items');
    if(name==='homework'){
      week.tasks.map((task,i)=>({...task,index:i})).sort((a,b)=>a.day-b.day).forEach(t=>panel.append(taskRow(t,t.index)));
      panel.append(cta('Add a task',()=>editTask(false)));
    } else if(name==='subjects'){
      subjects.forEach((subject,i)=>{
        const count=week.upcoming().filter(t=>t.subject===subject).length;
        list.append(listRow(subject,count+' pending',()=>{noteIndex=i;showPane('notes');}));
      });
      panel.append(list,el('p','Choose a subject to open its notes.'));
    } else if(name==='plan'){
      week.sessions.forEach(s=>list.append(listRow(s.title,displayTime(s.time))));
      panel.append(list,cta('Add a study block',()=>editTask(true)));
    } else if(name==='notes'){
      const [selector,select]=selectField('Subject',subjects);
      select.selectedIndex=noteIndex;
      const label=el('label','Practice note','entry'),area=el('textarea');
      area.rows=4;area.maxLength=450;area.value=week.notes[noteIndex];label.append(area);
      area.oninput=()=>{week.notes[noteIndex]=area.value;};
      select.onchange=()=>{noteIndex=select.selectedIndex;area.value=week.notes[noteIndex];};
      panel.append(selector,label,el('p','Use sample text only. Notes reset on reload.'));
    } else if(name==='progress'){
      const done=week.tasks.length-week.upcoming().length;
      const bar=el('progress');bar.max=week.tasks.length;bar.value=done;bar.setAttribute('aria-label','Assignments complete');
      panel.append(el('strong',done+' of '+week.tasks.length+' tasks complete'),bar);
      subjects.forEach(s=>{
        const all=week.tasks.filter(t=>t.subject===s);
        list.append(listRow(s,all.filter(t=>t.done).length+' / '+all.length+' complete'));
      });
      panel.append(list);
      const reset=el('button','Reset sample planner','under');reset.dataset.reset='';panel.append(reset);
    }
    if(jump){
      $('dashboard').scrollIntoView({block:'center'});
      focus(home?$(mobile()?'today':'overview'):$('panel-title'));
    } else if(!home&&mobile())focus($('panel-title'));
  }
  function openWindow(title) {
    const heading=el('h2',title);heading.id='dialog-title';
    body.replaceChildren(heading);
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;focus(heading);
  }
  function editTask(schedule) {
    openWindow(schedule?'Add a study block':'Add a task');
    const form=el('form');
    form.append(el('p',schedule?'Choose a subject and a free time today.':'Use a fictional assignment for the sample week.'));
    const label=el('label',schedule?'Study time':'Assignment','entry');
    const input=el('input');input.required=true;input.autocomplete='off';
    if(schedule){input.type='time';input.value='17:00';}
    else{input.maxLength=60;input.placeholder='e.g. Write an essay outline';}
    label.append(input);
    const [subjectLabel,subject]=selectField('Subject',subjects),[dayLabel,day]=selectField('Due day',days);
    form.append(label,subjectLabel);
    if(!schedule)form.append(dayLabel);
    const error=el('p',undefined,'error');error.setAttribute('role','alert');
    const submit=el('button',schedule?'Add study block':'Add task','button primary');submit.type='submit';
    form.append(error,submit);body.append(form);
    form.onsubmit=event=>{
      event.preventDefault();
      const ok=schedule?week.schedule(subject.value,input.value):week.add(input.value,subject.value,day.selectedIndex);
      if(!ok){error.textContent=schedule?'Choose a different time. There is already a session then.':'Enter a short task name.';input.focus();return;}
      modal.close();
      showPane(schedule?'plan':'homework',true);
      announce(schedule?'Study block added.':'Task added.');
    };
    input.focus({preventScroll:true});
  }
  function resetWeek() {
    openWindow('Reset the sample planner?');
    body.append(el('p','Your added tasks, study blocks and notes will be cleared. The example week will return.'),
      cta('Reset planner',()=>{
        modal.close();week=createWeek();noteIndex=0;stopTour();showPane('overview',true);announce('Planner reset.');
      }),cta('Keep my changes',()=>modal.close()));
    body.lastChild.className='button secondary';
  }
  const tour=[
    ['homework','Check off a finished task. Your dashboard will show the next deadline.'],
    ['plan','See the two study blocks and the break. Add a time if you like.'],
    ['notes','Choose a subject and try adding a practice note.'],
    ['progress','Check how many assignments you’ve finished in each subject.']
  ];
  function stopTour(){tourStep=-1;$('tour').hidden=true;}
  function nextTour(){
    tourStep++;
    if(tourStep>=tour.length){stopTour();showPane('overview',true);return;}
    if(modal.open)modal.close();
    const [pane,hint]=tour[tourStep];
    $('tour').hidden=false;
    $('tour-label').textContent=(tourStep+1)+' of '+tour.length+' · '+hint;
    $('tour-next').textContent=tourStep===tour.length-1?'Finish':'Next';
    showPane(pane,true);
    $('tour-next').focus({preventScroll:true});
  }

  function choose(route){
    stopTour();openWindow('Start with confidence');
    body.append(el('p','Choose the first way to explore EduSync.'));
    const form=el('form'),field=el('fieldset',undefined,'route');
    field.append(el('legend','How would you like to explore?','sr-only'));
    for(const [value,title,text] of [['trial','7-day free trial','Explore study features'],['demo','Book a demo','See a guided overview']]){
      const label=el('label'),input=el('input');
      input.type='radio';input.name='route';input.value=value;input.checked=value===route;input.required=true;
      label.append(input,el('strong',title),el('span',text));field.append(label);
    }
    const submit=el('button','Continue','button primary');submit.type='submit';
    form.append(field,submit);
    form.onsubmit=e=>{
      e.preventDefault();
      const selected=form.elements.route.value;
      if(connected){
        window.metrics?.send('select_plan',selected);
        window.location.assign('/request?interest='+selected);
      }else previewForm(selected);
    };
    body.append(form,el('p','Optional paid plan: PKR 300/month after exploration.','fine'));
  }
  function previewForm(route){
    const demo=route==='demo';
    openWindow(demo?'Book a demo':'7-day free trial');
    const form=el('form');
    form.append(el('p','Sample entries only. This preview does not create an account, reserve a time or take a payment.'));
    function sample(title,value){
      const label=el('label',title,'entry'),input=el('input');
      input.readOnly=true;input.value=value;input.autocomplete='off';
      label.append(input);form.append(label);
    }
    if(!demo)sample('Student name','Sample student');
    sample('Email','student@example.com');
    const [label,slot]=selectField('Preferred time',['Saturday, 11:00 am PKT','Sunday, 3:00 pm PKT','Monday, 5:00 pm PKT']);
    if(demo)form.append(label);
    const submit=el('button',demo?'Preview demo request':'Preview trial','button primary');submit.type='submit';
    const back=cta('Change my choice',()=>choose(route));back.className='under';
    form.append(submit,back);body.append(form);
    form.onsubmit=e=>{
      e.preventDefault();
      openWindow(demo?'Demo preview':'Trial preview');
      if(demo)body.append(el('p','Sample preference: '+slot.value+'. No appointment has been booked. Try a guided tour here instead.'));
      else body.append(el('p','An activated trial would last seven days. Explore the sample week here without signing up. Your edits reset when the page reloads.'));
      body.append(cta(demo?'Start guided tour':'Try the planner',()=>{
        modal.close();
        if(demo)nextTour();else showPane('overview',true);
      }),el('p','Continuing after a trial or demo would cost PKR 300 per student per month. There is no automatic charge.','fine'));
    };
  }
  function info(name){
    if(connected){window.location.assign('/'+name);return;}
    const privacy=name==='privacy';
    openWindow(privacy?'Privacy in the preview':'Trial and cancellation terms');
    const contents=privacy?[
      'This planner uses example data. Your edits stay in memory on this page and clear when you reload. Use fictional tasks and notes only.',
      'The trial and demo forms use sample details. The page sends no form entries, emails or analytics. Your hosting provider may keep standard website access logs.',
      'Students of all ages can explore. A parent or guardian should handle future contact for younger students.'
    ]:[
      'The free trial and guided demo are two ways to explore EduSync. This academic preview does not open an account or start a trial.',
      'A future trial would last seven days from activation. Continuing would require a separate subscription decision at the proposed PKR 300 monthly rate per student.',
      'There is no payment, renewal or charge to cancel here. Close this page to leave the preview.'
    ];
    contents.forEach(t=>body.append(el('p',t)));body.append(cta('Close',()=>modal.close()));
  }
  function setMenu(open){
    $('menu').setAttribute('aria-expanded',String(open));$('main-links').classList.toggle('open',open);
  }
  $('menu').onclick=()=>setMenu($('menu').getAttribute('aria-expanded')!=='true');
  $('close').onclick=()=>modal.close();
  $('tour-next').onclick=nextTour;
  $('tour-end').onclick=()=>{stopTour();showPane('overview',true);};
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||modal.open)return;
    if($('main-links').classList.contains('open')){setMenu(false);$('menu').focus();}
    else if(tourStep>=0)stopTour();
  });
  document.addEventListener('change',e=>{
    const box=e.target.closest('input[data-check]');
    if(!box)return;
    const t=week.tasks[Number(box.dataset.check)];
    if(!t)return;
    t.done=box.checked;
    const fromOverview=$('next-list').contains(box);
    const pos=Array.from($('next-list').querySelectorAll('input')).indexOf(box);
    update();
    announce(week.upcoming().length+' tasks remaining.');
    if(fromOverview){
      const checks=$('next-list').querySelectorAll('input');
      (checks[Math.min(pos,checks.length-1)]||$('next-list').querySelector('button')).focus({preventScroll:true});
    }
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest('#menu'))setMenu(false);
    const n=e.target.closest('a,button');
    if(!n)return;
    if(n.matches('a[href^="#"]')&&!n.hasAttribute('data-open')&&tourStep>=0)stopTour();
    const data=n.dataset;
    if(data.open){
      e.preventDefault();window.metrics?.send('cta_click',data.open);choose(data.open);
    } else if(data.pane){
      if(tourStep>=0)stopTour();
      showPane(data.pane,!$('dashboard').contains(n)||mobile());
    } else if('add' in data)editTask(false);
    else if('reset' in data)resetWeek();
    else if('tour' in data){stopTour();nextTour();}
    else if(data.info)info(data.info);
  });
  update();
  if(['#trial','#demo'].includes(location.hash))choose(location.hash.slice(1));
}
if(typeof document!=='undefined')start();
if(typeof module!=='undefined')module.exports={createWeek,displayTime};
