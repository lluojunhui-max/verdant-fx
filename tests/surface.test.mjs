import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { plan } from '../src/timeline.js';
import { contactFrame, shieldLayer } from '../src/shield.js';
import { fracturePaths } from '../src/fx/orbit-rupture.js';
import { icePlates, damageNetwork, fractureGeometry } from '../src/fx/orbit-ice-plates.js';

const body = { p: new T.Vector3(0.2, 1.9, -0.35), r: new T.Vector3(1.6, 1.1, 1.3) };
const dir = [0.8, 0.6, 0];
test('radii affect the surface point and normal differently', () => {
  const { p, n } = contactFrame(body, dir);
  assert.ok(
    p
      .clone()
      .sub(body.p)
      .divide(body.r)
      .distanceTo(new T.Vector3(...dir)) < 1e-8
  );
  const tangent = new T.Vector3(0.6, -0.8, 0).multiply(body.r);
  assert.ok(Math.abs(tangent.dot(n)) < 1e-8);
});
test('the breaking hit anchors the fracture tree on the actual ellipsoid', () => {
  const hit = { ...contactFrame(body, dir), body, i: 0, w: 3 };
  const edges = fracturePaths(hit);
  assert.ok(edges.length > 25);
  assert.deepEqual(edges, fracturePaths(hit));
  assert.ok(edges[0].start.distanceTo(hit.p) < 1e-8);
  for (const e of edges) {
    assert.ok(e.until > e.when);
    assert.ok(Math.abs(e.end.clone().sub(body.p).divide(body.r).length() - 1) < 1e-6);
  }
});
test('ice plates share their edges and form a single closed shell', () => {
  const net = icePlates(0);
  assert.equal(net.plates.length, 68);
  assert.equal(net.junctions.length - net.edges.length + net.plates.length, 2);
  for (const edge of net.edges) {
    assert.equal(edge.a.links.get(edge.b), edge);
    assert.equal(edge.b.links.get(edge.a), edge);
    assert.ok(edge.line.every((p) => Math.abs(p.length() - 1) < 1e-6));
  }
});
test('repeated hits keep the previous fracture and still create a crater', () => {
  const ledger = damageNetwork(icePlates(0), 0);
  let count = 0;
  for (let i = 0; i < 4; i++) {
    ledger.impact(new T.Vector3(...dir), i, i === 3);
    assert.equal(ledger.craters.length, i + 1);
    assert.ok(ledger.segments.length > count);
    count = ledger.segments.length;
  }
  const geo = fractureGeometry(ledger);
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  assert.ok(geo.attributes.normal.array.every(Number.isFinite));
  geo.dispose();
});
test('a direct seek regenerates the same scars as continuous playback', () => {
  const scene = new T.Scene(),
    pass = { screenSize: { value: new T.Vector2(1280, 720) }, sceneMap: { value: null } };
  const layer = shieldLayer(scene, body, pass);
  const seq = plan('storm');
  const scars = () => layer.root.getObjectByName('Persistent fractures').geometry.attributes.position.array;
  const hits = () => layer.root.getObjectByName('Glacial plates').userData.contacts;
  for (let j = 0; j < 110; j++) layer.paint(seq, 'ice', j / 30);
  layer.paint(seq, 'ice', 3.72);
  const result = scars().slice();
  assert.equal(hits(), 12);
  layer.paint(seq, 'ice', 3.72);
  assert.equal(hits(), 12);
  layer.paint(seq, 'ice', 0.9);
  assert.equal(hits(), 0);
  layer.paint(seq, 'ice', 3.72);
  assert.deepEqual(scars(), result);
  layer.paint(seq, 'water', 3.72);
  layer.paint(seq, 'light', 3.72);
  layer.paint(seq, 'ice', 3.72);
  assert.deepEqual(scars(), result);
  layer.paint(seq, 'ice', seq.stop + 0.01);
  assert.equal(hits(), 16);
  layer.paint(seq, 'ice', seq.duration);
  assert.equal(hits(), 0);
  layer.dispose();
  assert.equal(scene.children.length, 0);
});
