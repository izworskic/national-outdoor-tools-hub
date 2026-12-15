'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('public/national-tools/meteor-shower/index.html','utf8');
const {nightKey,peakHour,peakCalendar}=new Function(html.slice(html.indexOf('function nightKey('),html.indexOf('const peakSelect='))+';return {nightKey,peakHour,peakCalendar};')();
const tz='America/Detroit',date='2027-01-03',t=Date.parse('2027-01-04T07:00Z');
test('a peak keeps the local evening until noon, across time zones and New Year',()=>{
 assert.equal(nightKey(t,tz),date);
 assert.equal(nightKey('2027-01-04T17:00Z',tz),'2027-01-04');
 assert.equal(nightKey('2027-01-04T17:00Z','America/Chicago'),date);
 assert.equal(nightKey('2027-01-01T07:00Z',tz),'2026-12-31');
});
test('forecast must belong to the selected shower and local night',()=>{
 const row={time:new Date(t).toISOString(),sky:'dark',showerName:'Quadrantids',score:69,cloud:10,radiantAlt:26};
 const run=(r,now=t)=>peakHour([r],tz,date,'Quadrantids',now);
 assert.equal(run(row),row);
 for(const delta of [{sky:'bright'},{cloud:null},{showerName:'Ursids'},{score:0},{radiantAlt:-1},{time:new Date(t+86400000).toISOString()},{darkUntil:t+599999}])assert.equal(run({...row,...delta}),undefined);
 assert.equal(run(row,t+3600000),undefined);
});
test('private all-day reminders save the evening and no location',()=>{
 const s=peakCalendar('Quadrantids',date,t);
 assert.ok(s.includes('DTSTART;VALUE=DATE:20270103\r\nDTEND;VALUE=DATE:20270104'));
 assert.doesNotMatch(s,/lat=|lon=|region=|LOCATION:/);
 assert.match(html,/data-peak="2026-12-21"/);
 assert.match(html,/data-peak="2027-01-03"/);
});
