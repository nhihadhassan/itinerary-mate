import assert from "node:assert/strict";
import {test} from "node:test";
import {traceRail, railCorridor} from "../src/rail-routing.ts";
import {inferMode, routeLegs, parseRoadGeometry} from "../src/network-routes.ts";

test("travel mode inference respects estimates and rail departure", () => {
  const from={id:"a",title:"Ollantaytambo",point:[-72.265,-13.258]};
  const station={id:"b",title:"Inca Rail",point:[-72.2705,-13.263]};
  const destination={id:"c",title:"Hotel",point:[-72.524,-13.155]};
  assert.equal(inferMode(from,station),"walk");
  assert.equal(inferMode(station,destination),"rail");
  assert.equal(inferMode(from,destination,"Peru by train","drive"),"drive");
  assert.equal(inferMode(from,destination,"Japan by Rail"),"rail");
  assert.equal(routeLegs([from,{id:"missing",title:"Unknown"},destination],(a,b)=>inferMode(a,b)).length,0);
});

test("OSRM road geometry is retained, while implausible detours and mismatches are rejected", () => {
  const leg={mode:"walk", from:{point:[-79.38,43.65]},to:{point:[-79.385,43.655]}};
  const points=[leg.from.point,[-79.38,43.655],leg.to.point];
  const payload={code:"Ok",routes:[{distance:1000,geometry:{type:"LineString",coordinates:points}}]};
  assert.deepEqual(parseRoadGeometry(payload,leg),points);
  assert.equal(parseRoadGeometry({code:"Ok",routes:[{...payload.routes[0],distance:50000}]},leg),undefined);
  assert.equal(parseRoadGeometry({code:"NoRoute"},leg),undefined);
});

test("rail trace follows the connected track geometry rather than a direct line", () => {
  const zoom=11, n=2**zoom*4096, base=n/2;
  const start=[0,0], end=[100/n*360, Math.atan(Math.sinh(-100/n*2*Math.PI))*180/Math.PI];
  const lines=[[[base,base],[base+100,base],[base+100,base+100]]];
  const path=traceRail(lines,start,end,zoom);
  assert.ok(path && path.length>=3);
  assert.ok(Math.abs(path[1][1]) < 0.000001);
  assert.ok(path[1][0] > 0);
  const disconnected=[[[base,base],[base+20,base]],[[base+100,base+80],[base+100,base+100]]];
  assert.equal(traceRail(disconnected,start,end,zoom),undefined);
  assert.ok(railCorridor([-72.2705,-13.263],[-72.524,-13.155]).length<=36);
});
