'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('public/national-tools/meteor-shower/index.html','utf8');
const {gradeHour}=require('../api/meteor-viewing.js')._test;
const pick=require('node:vm').runInNewContext('('+html.match(/function tonightHour[^]*?\n\}/)[0]+')');
const now=Date.parse('2026-12-22T03:30Z');
const hour=(n,score,sky='dark')=>({time:new Date(now+(n-.5)*3600000).toISOString(),score,sky,cloud:15,radiantAlt:40});
test('keep this night separate from a better following night, including the partial current hour',()=>{
 const rows=[hour(-1,100),hour(0,55),hour(1,40),hour(2,null,'bright'),hour(18,90)];
 assert.equal(pick(rows,now),rows[1]);
 assert.equal(pick(rows,now+3600000),rows[2]);
 assert.equal(pick(rows,now+7200000),rows[4]);
 assert.equal(pick([hour(0,null),hour(1,null,'twilight'),hour(22,99)],now),null);
});
test('an hour after midnight can win even when more than 18 hours away',()=>{
 assert.equal(pick([hour(0,null,'bright'),hour(16,30),hour(21,48)],now).score,48);
 assert.equal(pick([{...hour(1,78),cloud:null},{...hour(2,67),radiantAlt:-1}],now),null);
 assert.equal(pick([hour(1,0)],now).score,0);
 assert.equal(gradeHour(now,10,43.59,-83.89).showerName,'Ursids');
});
test('the search answer is evergreen and includes both direction and timing',()=>{
 assert.match(html,/<title>Meteor Shower Tonight: When and Where to Look \| Chris Izworski<\/title>/);
 assert.match(html,/<meta name="description" content="Is there a meteor shower tonight\?[^"]*where to look/);
 assert.match(html,/Which direction should I face\?/);
 assert.match(html,/rel="canonical" href="https:\/\/chrisizworski.com\/national-tools\/meteor-shower\/"/);
});
