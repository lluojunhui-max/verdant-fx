import * as T from 'three';
import { moonGarden } from './garden.js';
import { flight } from './strike.js';
import { shieldLayer } from './shield.js';

export function stage(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 45);
  const scene = new T.Scene();
  const body = { p: new T.Vector3(0, 1.72, 0), r: new T.Vector3(1.68, 1.66, 1.68) };
  const buffer = new T.WebGLRenderTarget(1, 1);
  const screenSize = new T.Vector2();
  const pass = { sceneMap: { value: buffer.texture }, screenSize: { value: screenSize } };
  const garden = moonGarden(scene, body, pass);
  const shield = shieldLayer(scene, body, pass);
  const arrows = flight(scene, body);
  const local = new T.Matrix4()
    .makeScale(...body.r.toArray())
    .setPosition(body.p)
    .invert();
  const ray = new T.Raycaster(),
    sphere = new T.Sphere();
  sphere.radius = 1;
  function aim(x, y) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - (2 * (y - box.top)) / box.height),
      camera
    );
    const hit = ray.ray.clone().applyMatrix4(local).intersectSphere(sphere, new T.Vector3());
    return hit?.normalize().toArray();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(2025000 / (w * h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(screenSize);
    buffer.setSize(screenSize.x, screenSize.y);
    const compact = (w < 800 || w / h <= 1.17) && !(w > h && h < 520);
    const hz = compact ? Math.min(0.47, (w / h) * 0.81) : Math.min(0.605, (w / h) * 0.415);
    const d = body.r.y * Math.sqrt(1 + 1 / (hz * Math.tan((camera.fov * Math.PI) / 360)) ** 2);
    camera.position.copy(body.p).add(new T.Vector3(0, 0.154, 0.988).multiplyScalar(d));
    camera.lookAt(body.p);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, (compact ? 0.061 : 0.049) * h, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function draw(seq, kind, t) {
    const frame = shield.paint(seq, kind, t);
    const age = frame.last ? t - frame.last.at : 99;
    const response = Math.exp(-age * 6.6) * Math.sin(age * 24);
    garden(camera, t, response, kind);
    arrows(seq, t);
    // A separate render target avoids sampling the active framebuffer.
    // The background pass can be shared by many shield instances.
    if (kind !== 'light') {
      shield.root.visible = false;
      renderer.setRenderTarget(buffer);
      renderer.render(scene, camera);
      shield.root.visible = true;
    }
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    return frame;
  }
  function dispose() {
    shield.dispose();
    const resources = new Set();
    scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    resources.forEach((x) => x.dispose());
    buffer.dispose();
    renderer.dispose();
  }
  resize();
  return { draw, aim, resize, dispose };
}
