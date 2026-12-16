// Dates refer to the evening at a listed Midwest destination, even if full darkness
// begins after midnight. No assumptions about visitor location, travel or access.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../lib/sky-geometry.js'));
  else if (root.SkyGeometry) root.MidwestNight = factory(root.SkyGeometry);
})(globalThis, function (geometry) {
  'use strict';
  const {solarMoon}=geometry;
  const minute = 60000, hour = 60 * minute, day = 24 * hour;
  const zones = {MI:'America/Detroit', OH:'America/New_York', MN:'America/Chicago',
    WI:'America/Chicago', IL:'America/Chicago', IN:'America/Chicago'}; // Beverly Shores is in Central time.
  const label = (site, ms, opts) => new Intl.DateTimeFormat('en-US',{timeZone:zones[site.state],...opts}).format(ms);
  const iso = ms => new Date(ms).toISOString().slice(0,10);
  const plus = (date,n) => iso(Date.parse(date+'T00:00Z')+n*day);
  const localDay = (site,ms) => new Intl.DateTimeFormat('sv-SE',{timeZone:zones[site.state]}).format(ms);
  function valid(date) {
    return /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && iso(Date.parse(date))===date;
  }
  function currentEvening(site,now) {
    const today=localDay(site,now);
    // In June the previous evening may not reach full darkness until after midnight.
    const previous=plus(today,-1);
    return now<Date.parse(today+'T16:00Z') && now<night(site,previous)?.end ? previous : today;
  }
  // In the six states all astronomical darkness falls between 18 UTC and
  // the next 15 UTC. Work on UTC instants so DST never adds an imaginary hour.
  function night(site,date) {
    if (!valid(date) || !zones[site.state]) return null;
    const anchor=Date.parse(date+'T18:00Z');
    const at=ms=>solarMoon(ms,site.lat,site.lon);
    let start=null,end=null;
    for (let t=anchor; t<=anchor+21*hour; t+=10*minute) {
      if (at(t).sunAlt<=-18) {
        if(start===null) {
          start=t;
          while(start>t-10*minute && at(start-minute).sunAlt<=-18)start-=minute;
        }
      } else if(start!==null) {
        end=t-minute;
        while(end>t-10*minute && at(end).sunAlt>-18)end-=minute;
        break;
      }
    }
    if(start===null || end===null || end<=start) return null;
    const moon=at((start+end)/2);
    return {start,end,illum:Math.round(moon.moonIllum*100),above:moon.moonAlt>0};
  }
  // A conservative planning interval. Sample every 10 min and require the
  // approximate Moon to clear the horizon by 5 degrees at both ends.
  function moonBreak(site,span,now) {
    let best=null,start=null;
    for(let t=Math.max(span.start, Math.ceil(now/minute)*minute);t<=span.end;t+=10*minute) {
      if(solarMoon(t,site.lat,site.lon).moonAlt>-5){start=null;continue;}
      if(start===null)start=t;
      if(t-start>=30*minute && (!best || t-start>best.end-best.start))best={start,end:t};
    }
    return best;
  }
  const closed=(site,d)=>site.slug==='keweenaw' && (d.slice(5,7)==='04'||(d.slice(5)>='11-15' && d.slice(5)<='12-14'));
  function weekend(site,first,now) {
    for(let i=0;i<28;i++){
      const d=plus(first,i), weekday=new Date(d+'T12:00Z').getUTCDay();
      if((weekday!==5 && weekday!==6) || closed(site,d))continue;
      const span=night(site,d);
      const gap=span && moonBreak(site,span,now);
      if(gap && gap.end-gap.start>=2*hour)return d;
    }
    return null;
  }
  function cloudWindow(site,span,packet,now) {
    const f=packet?.forecast;
    const fresh=(stamp,age)=>{const diff=now-Date.parse(stamp);return diff>=-minute && diff<=age;};
    if(packet?.status!=='ok' || !fresh(packet.generatedAt,30*minute) || !fresh(f?.updated,18*hour)
      || !Array.isArray(f?.hours) || !Number.isFinite(packet.location?.lat) || !Number.isFinite(packet.location?.lon)
      || Math.abs(packet.location.lat-site.lat)>.0051 || Math.abs(packet.location.lon-site.lon)>.0051)return null;
    let best=null;
    for(const h of f.hours) {
      if(h?.sky!=='dark' || !Number.isFinite(h.cloud) || h.cloud<0 || h.cloud>100 || !Number.isFinite(h.darkUntil))continue;
      const time=Date.parse(h.time);
      const start=Math.max(span.start,time,Math.ceil(now/minute)*minute), end=Math.min(span.end,h.darkUntil,time+hour);
      if(!(end-start>=15*minute))continue;
      if(!best || h.cloud<best.cloud || (h.cloud===best.cloud && start<best.start))best={start,end,cloud:h.cloud};
    }
    return best;
  }
  function mount({sites,forecast,track}) {
    const el=id=>document.getElementById('mw-'+id);
    const select=el('park'),date=el('date'),clouds=el('clouds'),result=el('weather');
    const picked=()=>sites.find(p=>p.slug===select.value);
    const params=new URLSearchParams(location.search);
    if(sites.some(p=>p.slug===params.get('park')))select.value=params.get('park');
    const first=currentEvening(picked(),Date.now());
    date.value=valid(params.get('evening')) ? params.get('evening') : first;
    const short={month:'short',day:'numeric'}, clock={hour:'numeric',minute:'2-digit'};
    function range(p,s) {
      const zone=ms=>new Intl.DateTimeFormat('en-US',{timeZone:zones[p.state],timeZoneName:'short'})
        .formatToParts(ms).find(part=>part.type==='timeZoneName').value;
      const sameDay=localDay(p,s.start)===localDay(p,s.end);
      const from=label(p,s.start,{...short,...clock,timeZoneName:zone(s.start)===zone(s.end)?undefined:'short'});
      const to=label(p,s.end,{...(sameDay?{}:short),...clock,timeZoneName:'short'});
      return from+' – '+to;
    }
    // Keep the seasonal comparison usable if the photo CDN fails.
    for(const img of document.querySelectorAll('.mw-photo img')){
      const unavailable=()=>img.closest('figure').classList.add('mw-unavailable');
      img.addEventListener('error',unavailable,{once:true});
      if(img.complete && !img.naturalWidth)unavailable();
    }
    let revision=0,expiry;
    function render(action) {
      const p=picked(),now=Date.now(),d=date.value;
      revision++;clearTimeout(expiry);
      clouds.hidden=true;clouds.disabled=false;result.textContent='';el('note').textContent='';
      const span=night(p,d);
      el('compare-name').textContent=p.name;
      for(const [id,day] of [['june','2027-06-21'],['december','2027-12-21']]){
        const season=night(p,day);
        el(id).textContent=season ? duration(season,5) : 'Unavailable';
      }
      el('season').hidden=false;
      const isClosed=valid(d) && closed(p,d);
      el('access').textContent=isClosed
        ? 'The Keweenaw Mountain Lodge lists a seasonal closure for this date. Check the park before planning a visit.' : p.access;
      el('route').href='/national-tools/dark-sky/'+p.slug+'/';
      const canCheck=span && span.end>now && span.start<now+71*hour && !isClosed;
      el('route').textContent=canCheck ? 'Forecast & access →' : 'Park details & access →';
      el('hours').textContent=span ? range(p,span) : valid(d)?'No full darkness calculated.':'Choose a valid evening from 2000 to 2099.';
      el('duration').textContent=span ? 'About '+duration(span)+' of full darkness' : 'Full darkness';
      el('moon').textContent='';
      if(!span)return;
      const gap=moonBreak(p,span,now);
      const light='Moon '+span.illum+'% lit near the middle of the night, '+(span.above?'above':'below')+' the horizon.';
      if(span.end<=now)el('moon').textContent='That evening has passed.';
      else if(gap)el('moon').textContent='Moon well below the horizon · '+range(p,gap);
      else el('moon').textContent=light+' No 30-minute stretch remains with the Moon well below the horizon.';
      if(canCheck)clouds.hidden=false;
      else if(!isClosed && span.end>now)result.textContent='Check hourly clouds within three days of your trip.';
      if(action){
        // Keep field changes out of the browser history and page-view stream.
        track('plan_change',{selection_mode:action,site_slug:p.slug});
      }
    }
    function duration(span,step=1) {
      const m=Math.round((span.end-span.start)/(step*minute))*step;
      return m<60 ? m+'m' : Math.floor(m/60)+'h '+m%60+'m';
    }
    clouds.addEventListener('click',async()=>{
      const p=picked(),span=night(p,date.value),current=revision;
      if(!span || clouds.hidden || clouds.disabled)return;
      clouds.disabled=true;result.textContent='Checking forecast clouds…';
      let packet=null;
      try {packet=await forecast(p,true);} catch { /* retain the independent astronomy */ }
      if(current!==revision)return;
      const now=Date.now(),pick=cloudWindow(p,span,packet,now);
      clouds.disabled=false;
      const summary=pick?.cloud===100?'Overcast in all available dark hours'
        :pick?'Lowest forecast cloud cover in available dark hours · '+pick.cloud+'% · '+range(p,pick):'';
      result.textContent=pick?summary+'. NWS updated '+label(p,Date.parse(packet.forecast.updated),{...short,...clock,timeZoneName:'short'})+'.'
        :'No current cloud data for a remaining dark interval of at least 15 minutes. Try again later.';
      if(pick){
        const until=Math.min(pick.end,Date.parse(packet.generatedAt)+30*minute,Date.parse(packet.forecast.updated)+18*hour);
        expiry=setTimeout(()=>{result.textContent='Refresh the cloud check for a current interval.';},Math.max(0,until-now));
      }
      track('cloud_result',{site_slug:p.slug,result:pick?'available':'unavailable'});
    });
    select.addEventListener('change',()=>render('park'));
    date.addEventListener('change',()=>render('evening'));
    el('today').addEventListener('click',()=>{date.value=currentEvening(picked(),Date.now());render('tonight');});
    el('weekend').addEventListener('click',()=>{
      const p=picked(),now=Date.now();
      const d=weekend(p,currentEvening(p,now),now);
      if(d){date.value=d;render('weekend');}
      el('note').textContent=d?'First Friday or Saturday with at least two hours of full darkness while the Moon is well below the horizon. Check weather and access.':'No matching Friday or Saturday in the next four weeks. Try another date.';
    });
    for(const button of document.querySelectorAll('[data-plan]')){
      button.hidden=false;
      button.addEventListener('click',()=>{
        select.value=button.dataset.plan;
        render('table');
        select.focus({preventScroll:true});
        el('plan').scrollIntoView({block:'start'});
      });
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
    render();
    el('plan').hidden=false;
  }
  return {night,moonBreak,weekend,cloudWindow,currentEvening,mount};
});
