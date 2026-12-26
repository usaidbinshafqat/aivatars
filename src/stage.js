// One WebGL context for any number of avatars: each is drawn offscreen and copied to its own 2D canvas.
import * as THREE from 'three';
import { clock } from './surfaces.js';

export class Stage {
  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(1); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = (this.scene = new THREE.Scene()); this.camera = new THREE.PerspectiveCamera(22, 1, 0.1, 60);
    const key = (this.key = new THREE.DirectionalLight('#fff3e2', 2.5)); key.position.set(-2.4, 4.2, 5.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 13 });
    const rimL = new THREE.DirectionalLight('#cfe0ff', 1.7), rimR = new THREE.DirectionalLight('#ffe2c4', 1.5); rimL.position.set(-4, 2.4, -3.4); rimR.position.set(4.4, 1.4, -2.8);
    s.add(key, rimL, rimR, new THREE.HemisphereLight('#ffffff', '#6a5a56', 0.75)); s.environment = this.studio(); s.environmentIntensity = 0.62;
  }
  studio() { // softboxes in a dark room: gives gloss and metal something to reflect
    const s = new THREE.Scene(), add = (c, i, p, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){gl_FragColor=vec4(mix(vec3(.13,.11,.11),vec3(.62,.66,.74),smoothstep(-.6,.9,p.y)),1.);}' })));
    add('#fff4e4', 9, [-6, 6, 6], 5, 5); add('#dfeaff', 5, [8, 3, 3], 3, 7); add('#ffffff', 7, [0, 9, -1], 8, 3); add('#ffe0c8', 5, [-8, 1, -5], 2.5, 8); add('#ffffff', 2, [3, -1, 9], 3, 2);
    const g = new THREE.PMREMGenerator(this.renderer), t = g.fromScene(s, 0.035).texture; g.dispose(); return t;
  }
  render(avatar, w, h, { angle = 0, zoom = 1, tilt = 0 } = {}) {
    const r = this.renderer, c = this.camera, f = avatar.frame, sz = r.getSize(new THREE.Vector2());
    if (sz.x < w || sz.y < h) r.setSize(Math.max(sz.x, w), Math.max(sz.y, h), false);
    const H = r.domElement.height; r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(false); r.clear(); r.setScissorTest(true); // clear past the edge too, or the scaled copy picks up a line of the last avatar
    c.aspect = w / h; const d = (f.size / (zoom * (avatar.zoom ?? 1)) / 2 / Math.tan(THREE.MathUtils.degToRad(11))) / Math.min(1, c.aspect) + 0.4, e = 0.09 + tilt;
    c.position.set(Math.sin(angle) * Math.cos(e) * d, f.y + Math.sin(e) * d, Math.cos(angle) * Math.cos(e) * d); c.lookAt(0, f.y, 0); c.updateProjectionMatrix();
    clock.value = avatar.time; this.scene.add(avatar.root); r.render(this.scene, c); this.scene.remove(avatar.root);
    return { canvas: r.domElement, sx: 0, sy: H - h, w, h };
  }
  draw(avatar, target, opts) { // supersampled copy into a 2D canvas
    const ss = opts?.supersample ?? 2, w = target.width, h = target.height, o = this.render(avatar, Math.min(2048, Math.round(w * ss)), Math.min(2048, Math.round(h * ss)), opts), x = target.getContext('2d');
    x.clearRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(o.canvas, o.sx, o.sy, o.w, o.h, 0, 0, w, h);
  }
}
let shared; export const getStage = () => (shared ??= new Stage());
