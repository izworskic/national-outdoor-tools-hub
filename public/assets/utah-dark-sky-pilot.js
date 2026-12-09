/* Utah pilot: independent sky comparison, no meteor score relabeled. */
(function(){
'use strict';
const H=3600000,MAX_PACKET=20*60000,MAX_NWS=12*H;
const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const stamp=v=>typeof v==='string'&&/(?:Z|[+-]\\d{2}:\\d{2})$/.test(v)?Date.parse(v):NaN;
function current(packet,place,now){
 const at=stamp(packet?.generatedAt),issued=stamp(packet?.forecast?.updated),loc=packet?.location;
 return packet?.status==='ok'&&Number.isFinite(at)&&at<=now+60000&&now-at<=MAX_PACKET&&Number.isFinite(issued)&&issued<=now+600000&&now-issued<=MAX_NWS&&number(loc?.lat,-90,90)&&number(loc?.lon,-180,180)&&Math.abs(loc.lat-place.lat)<=.011&&Math.abs(loc.lon-place.lon)<=.011&&packet.forecast.timeZone==='America/Denver'&&Array.isArray(packet.forecast.hours);
}
function rowAt(packet,time,now){
 if(!Number.isFinite(time)||time+H<=now)return null;
 const rows=packet.forecast.hours.filter(x=>stamp(x?.time)===time);
 if(rows.length!==1)return null;
 const row=rows[0];
 return row.sky==='dark'&&number(row.cloud,0,100)?row:null;
}
if(typeof module==='object'&&module.exports){module.exports={current,rowAt};return;}
const cfg=JSON.parse(document.getElementById('utah-payload').textContent);
const $=id=>document.getElementById(id),load=$('utah-load'),hour=$('utah-hour'),status=$('utah-status'),results=$('utah-results');
const format=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
let data=[],seq=0,busy=false;
function add(tag,text,parent){const e=document.createElement(tag);e.textContent=text;parent.appendChild(e);return e;}
function render(){
 const now=Date.now(),time=Number(hour.value);
 results.replaceChildren();
 const valid=data.map(({p,packet})=>({p,row:current(packet,p,now)?rowAt(packet,time,now):null}));
 for(const {p,row} of valid){const a=add('article','',results);a.className='site';add('h3',p.name,a);add('strong',row?row.cloud+'% forecast cloud cover':'Unavailable at this hour',a);add('p',row&&number(row.moonIllum,0,100)&&typeof row.moonUp==='boolean'?'Moon '+row.moonIllum+'% illuminated · '+(row.moonUp?'above':'below')+' horizon':'Moon context unavailable',a);add('p',row?'Astronomically dark in the approximate model.':'No current, unique dark-hour cloud sample.',a);}
 const good=valid.filter(x=>x.row);
 if(!good.length)status.textContent='No current comparable dark-hour forecasts. Refresh to try again.';
 else if(good.length<3)status.textContent='Only '+good.length+' of 3 forecasts are available for this hour. No complete comparison.';
 else{const min=Math.min(...good.map(x=>x.row.cloud));status.textContent=format.format(time)+' · '+good.filter(x=>x.row.cloud===min).map(x=>x.p.name).join(' and ')+' has the lowest forecast cloud cover'+(good.filter(x=>x.row.cloud===min).length>1?' (tie)':'')+'. This is weather only, not a guarantee of visibility or access.';}
}
async function run(){
 const n=++seq;busy=true;load.disabled=true;hour.disabled=true;results.replaceChildren();status.textContent='Checking three independent forecast locations…';data=[];
 const packets=await Promise.all(cfg.places.map(async p=>{try{const r=await fetch('/national-tools/meteor-shower/_api/live?lat='+encodeURIComponent(p.lat)+'&lon='+encodeURIComponent(p.lon)+'&radius=0',{cache:'no-store',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('unavailable');return{p,packet:await r.json()};}catch{return{p,packet:null};}}));
 if(n!==seq)return;data=packets;const now=Date.now();
 const times=[...new Set(data.filter(x=>current(x.packet,x.p,now)).flatMap(x=>x.packet.forecast.hours.map(row=>stamp(row.time)).filter(t=>t+H>now&&t<now+18*H&&rowAt(x.packet,t,now))))].sort((a,b)=>a-b);
 hour.replaceChildren(...times.map(t=>new Option(format.format(t),String(t))));if(!times.length)hour.append(new Option('No current dark hours',''));
 hour.disabled=!times.length;busy=false;load.disabled=false;load.textContent='Refresh forecasts';render();
 if(typeof window.gtag==='function')window.gtag('event','dark_sky_utah_compare',{available_locations:data.filter(x=>current(x.packet,x.p,now)).length});
}
load.addEventListener('click',run);hour.addEventListener('change',render);setInterval(()=>{if(!busy&&data.length)render();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&data.length)render();});
})();
