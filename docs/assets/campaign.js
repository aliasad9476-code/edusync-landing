const allow=document.querySelector('#allow'),skip=document.querySelector('#skip'),msg=document.querySelector('#msg');
const id='G-8N2Y4325YJ',u=new URL(location.href),source=u.searchParams.get('utm_source');
const campaign=['facebook','instagram','email','qa'].includes(source)?'?utm_source='+source+'&utm_medium='+(source==='qa'?'test':source==='email'?'email':'organic')+'&utm_campaign=edusync_trial':'';
history.replaceState(null,'','/campaign.html'+campaign);
skip.onclick=()=>{window['ga-disable-'+id]=true;for(const c of document.cookie.split(';')){const k=c.trim().split('=')[0];if(/^_ga($|_)/.test(k))document.cookie=k+'=; Max-Age=0; Path=/; Secure'}allow.hidden=skip.hidden=true;msg.textContent='Analytics off. Continue to the planner above.'};
allow.onclick=()=>{allow.disabled=true;skip.textContent='Stop analytics';window.dataLayer=[];function tag(){dataLayer.push(arguments)}
tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
tag('js',new Date());tag('config',id,{cookie_domain:'none',cookie_expires:1800,allow_google_signals:false,allow_ad_personalization_signals:false,page_referrer:'',page_location:location.origin+'/campaign.html'+campaign});
const s=document.createElement('script');s.src='https://www.googletagmanager.com/gtag/js?id='+id;s.onload=()=>{if(!skip.hidden)msg.textContent='Analytics enabled for this page.'};s.onerror=()=>msg.textContent='Analytics unavailable.';document.head.append(s)};