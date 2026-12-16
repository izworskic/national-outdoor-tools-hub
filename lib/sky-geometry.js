// Same approximate positions for the meteor API and the Midwest evening planner.
(function (root, factory) {
 if (typeof module === 'object' && module.exports) module.exports = factory();
 else root.SkyGeometry = factory();
})(globalThis, function () {
'use strict';
const RAD=Math.PI/180, DAY=86400000;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function radians(v){return v*RAD;}
function solarMoon(at,lat,lon){
 // Low-precision sun/moon positions based on standard astronomical mean elements.
 // Adequate for approximate darkness and moon-interference bands, not ephemeris/navigation.
 const d=at/DAY-0.5+2440588-2451545,phi=radians(lat),lw=-radians(lon),obliquity=radians(23.4397);
 const ra=(l,b)=>Math.atan2(Math.sin(l)*Math.cos(obliquity)-Math.tan(b)*Math.sin(obliquity),Math.cos(l));
 const dec=(l,b)=>Math.asin(Math.sin(b)*Math.cos(obliquity)+Math.cos(b)*Math.sin(obliquity)*Math.sin(l));
 const sid=radians(280.16+360.9856235*d)-lw;
 const altitude=(r,de)=>Math.asin(Math.sin(phi)*Math.sin(de)+Math.cos(phi)*Math.cos(de)*Math.cos(sid-r))/RAD;
 const M=radians(357.5291+0.98560028*d);
 const C=radians(1.9148)*Math.sin(M)+radians(0.02)*Math.sin(2*M)+radians(0.0003)*Math.sin(3*M);
 const L=M+C+radians(102.9372)+Math.PI;
 const sunAlt=altitude(ra(L,0),dec(L,0));
 const lm=radians(218.316+13.176396*d),mm=radians(134.963+13.064993*d),f=radians(93.272+13.22935*d);
 const ml=lm+radians(6.289)*Math.sin(mm),mb=radians(5.128)*Math.sin(f);
 const moonAlt=altitude(ra(ml,mb),dec(ml,mb));
 const elong=Math.acos(clamp(Math.cos(mb)*Math.cos(ml-L),-1,1));
 const moonIllum=(1-Math.cos(elong))/2;
 return {sunAlt,moonAlt,moonIllum,sid,altitude};
}
return {clamp, radians, solarMoon};
});
