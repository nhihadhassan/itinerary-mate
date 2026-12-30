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

test("custom path input preserves verified coordinates and rejects bad or stale geometry", async () => {
  const { parsePathCoordinates, pathMatchesLeg, coarseCoordinates } =
    await import("../src/map-paths.ts");
  const points = parsePathCoordinates("-22.9557, -43.1669\n-22.9517, -43.165");
  assert.deepEqual(points, [
    [-43.1669, -22.9557],
    [-43.165, -22.9517],
  ]);
  assert.deepEqual(
    parsePathCoordinates(
      JSON.stringify({ type: "LineString", coordinates: points }),
    ),
    points,
  );
  assert.throws(() => parsePathCoordinates("91,0\n0,0"));
  assert.throws(() => parsePathCoordinates("1,1\n1,1"));
  assert.ok(coarseCoordinates("-22.984, -43.203"));
  assert.ok(!coarseCoordinates("-22.9556234, -43.1670274"));
  const path = {
    fromId: "a",
    toId: "b",
    mode: "cable",
    source: "Public map",
    points,
  };
  const leg = {
    id: "a→b",
    mode: "cable",
    from: { id: "a", point: points[0] },
    to: { id: "b", point: points[1] },
  };
  assert.ok(pathMatchesLeg(path, leg));
  assert.ok(
    !pathMatchesLeg(path, {
      ...leg,
      to: { id: "b", point: [-43.156, -22.949] },
    }),
  );
  assert.equal(
    inferMode(
      { ...leg.from, title: "Sugarloaf cable car" },
      { ...leg.to, title: "Sugarloaf sunset" },
    ),
    "cable",
  );
});

test("a ferry or cable trace does not use an unconnected distant network", () => {
  const zoom = 14,
    n = 2 ** zoom * 4096,
    base = n / 2;
  const start = [0, 0],
    end = [(1000 / n) * 360, 0];
  const lines = [
    [
      [base, base],
      [base + 1000, base],
    ],
  ];
  assert.ok(traceRail(lines, start, end, zoom, "boat"));
  assert.ok(traceRail(lines, start, end, zoom, "cable"));
  assert.equal(traceRail(lines, [0, 0.02], end, zoom, "boat"), undefined);
  assert.equal(traceRail(lines, [0, 0.02], end, zoom, "cable"), undefined);
});

test("illustrative round trips preserve endpoints and bow in opposite directions", async () => {
  const { illustrativeConnection } = await import("../src/route-math.ts");
  const a = [-43.2,-22.91], b = [-44.16,-23.14];
  const outbound = illustrativeConnection(a,b);
  const inbound = illustrativeConnection(b,a);
  assert.deepEqual(outbound[0],a);
  assert.deepEqual(outbound.at(-1),b);
  assert.deepEqual(inbound[0],b);
  assert.deepEqual(inbound.at(-1),a);
  assert.ok(Math.abs(outbound[12][1]-inbound[12][1]) > 0.1);
  assert.ok(outbound.every(p => p.every(Number.isFinite)));
});
