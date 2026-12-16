// The・Island — entry point.
import * as THREE from "three";
import { Engine } from "./core/engine.js";
import { Loader, loadTerrainData } from "./core/loader.js";
import { Input } from "./core/input.js";
import { installCoast } from "./gfx/coast.js";
import { Game } from "./game/game.js";
import { Audio } from "./audio/audio.js";
import { G, patchMaterial } from "./gfx/shaderlib.js";
import { SPECIES } from "./game/data.js";

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

async function boot() {
  const engine = new Engine($("stage"));
  const loader = new Loader();
  let shown=0;
  loader.onProgress = () => {
    const p=loader.done/(loader.done+Math.max(6,loader.total-loader.done,160-loader.done));
    shown=Math.max(shown,p);
    $("lbar").style.width=(shown*100).toFixed(1)+"%";
  };
  const msg = (t) => { $("lmsg").textContent = t; };
  msg("島のデータを読み込んでいます…");
  const tdata = await loadTerrainData(loader);
  const input = new Input(engine.renderer.domElement);
  const game = new Game(engine, loader, input, tdata);
  game.kit = window.createIslandFieldKit?.(THREE,patchMaterial,G,engine);
  await game.load(msg);
  const coast = installCoast(game);
  game.kit?.install(game, SPECIES);
  window.__engine = engine;
  window.__game = game;
  $("lbar").style.width="100%";
  $("loading").hidden = true;

  // debug: ?cam=x,y,z,yawDeg,pitchDeg (free camera), ?play=1 (start an expedition), ?t=dayFraction
  const fly = !!params.get("cam") || params.get("fly") === "1";
  let yaw = 0, pitch = 0;
  if (fly) {
    const c = (params.get("cam") || "0,60,600,0,-5").split(",").map(Number);
    engine.camera.position.set(c[0], c[1], c[2]);
    yaw = c[3] * Math.PI / 180;
    pitch = c[4] * Math.PI / 180;
    game.state = "debug";
  } else if (params.get("play") === "1") {
    game.startExpedition();
    if (params.get("x")) game.player.spawn(+params.get("x"), +params.get("z"), +(params.get("yaw") || 180) * Math.PI / 180);
  } else game.toTitle();
  if(game.state==="title" && params.get("models")==="1") game.kit?.showModels();
  if(game.state==="title" && params.get("tour")==="1") coast.begin();
  if (params.get("t")) { engine.setTime(+params.get("t")); game.dayFrac = +params.get("t"); }

  input.onLockChange = () => {};
  // debug camera control for capture scripts
  window.__fly = {
    set(x, y, z, yawDeg, pitchDeg) { engine.camera.position.set(x, y, z); yaw = yawDeg * Math.PI / 180; pitch = pitchDeg * Math.PI / 180; },
    look(x, y, z, tx, ty, tz) {
      engine.camera.position.set(x, y, z);
      const dx = tx - x, dy = ty - y, dz = tz - z;
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(dy, Math.hypot(dx, dz));
    },
  };
  document.addEventListener("pointerdown", () => Audio.init(), { once: true });
  window.__stats = () => {
    const out = {};
    engine.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const g = o.geometry;
      const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
      const n = o.isInstancedMesh ? o.count : (g.isInstancedBufferGeometry ? g.instanceCount : 1);
      const key = o.name || (o.parent && o.parent.name) || "?";
      out[key] = (out[key] || 0) + tris * n;
    });
    return Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => k + " " + Math.round(v / 1000) + "k");
  };

  let last = performance.now();
  let frames = 0;
  const still = +(params.get("still") || 0);
  function frame(now) {
    if (!fly && !still && (game.state==="title" || game.state==="brief" || game.state==="result" || (game.paused&&!game.coop.active)) && now-last < 65) {
      requestAnimationFrame(frame); return;
    }
    const elapsed=Math.max(0,(now-last)/1000);
    const dt=Math.min(elapsed,0.1);
    last = now;
    const cam = engine.camera;
    if (game.state==="cabinet") {
      game.kit.display(dt);
    } else if (game.state==="vista") {
      coast.fly(elapsed);
    } else if (fly) {
      const look = input.consumeLook();
      yaw -= look.dx;
      pitch = Math.max(-1.45, Math.min(1.45, pitch - look.dy));
      const ax = input.axes();
      const speed = input.held.sprint ? 60 : 12;
      const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      cam.position.addScaledVector(fwd, ax.y * speed * dt).addScaledVector(right, ax.x * speed * dt);
      const gh = game.terrain.heightAt(cam.position.x, cam.position.z);
      cam.position.y = Math.max(cam.position.y, Math.max(gh, 0) + 0.2);
      cam.rotation.set(pitch, yaw, 0);
      const b = game.terrain.biomeAt(cam.position.x, cam.position.z);
      engine.canopyAtCamera = b.forest * (1 - b.vol) * (1 - THREE.MathUtils.smoothstep(cam.position.y - gh, 6, 26));
      if (params.get("anim") === "1") {
        game.fauna.update(dt, { players: [], antennas: [], decoys: [] }, cam);
        game.world.update(dt, engine.time, G.uNight.value);
      }
    } else {
      // On slower devices, integrate extra time in small steps, processing taps just once.
      const total=game.state==="play" && !document.hidden && elapsed<1.5?Math.min(.42,elapsed):dt;
      const steps=Math.max(1,Math.ceil(total/.07));
      for(let i=0;i<steps;i++){
        if(i) input.endFrame();
        game.update(total/steps);
      }
    }
    game.kit?.update(game,dt);
    if (!fly && !still && (game.state==="play" ? (game.paused && !game.coop.active) : game.state!=="vista" && coast.menuReady())) {
      input.endFrame(); requestAnimationFrame(frame); return;
    }
    cam.updateMatrixWorld();
    engine.update(dt);
    const canopy=engine.canopyAtCamera, night=G.uNight.value;
    const golden=Math.max(0,1-Math.abs(engine.sky.sunDir.y-.14)*2.8);
    engine.grade.tint.set(1.04+golden*.1-canopy*.055,1.045,1.01+night*.08-golden*.09);
    if(!fly) engine.exposure += (engine.targetExposure*(.28 + canopy*.18)-0.18*(engine.exposure-engine.targetExposure))*dt;
    if(game.state!=="cabinet"){
      game.terrain.update(cam);
      game.foliage.update(cam);
      game.ground.update(cam);
    }
    if(engine.quality.tier===0 && !fly) {
      engine.renderer.shadowMap.autoUpdate=false;
      engine.renderer.shadowMap.needsUpdate=(frames%3===0);
    }
    coast.update();
    engine.render();
    if(!game.paused && game.state==="play") engine.dynres.tick(dt);
    input.endFrame();
    frames++;
    if (still && frames >= still) { window.__ready = true; return; }
    if (frames === 3) window.__ready = true;
    if (window.__hold) { window.__held = true; return; }
    requestAnimationFrame(frame);
  }
  // capture scripts: __hold = true stops the loop; __step(n) renders n frames synchronously
  window.__step = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) { last = performance.now() - dt * 1000; frame(performance.now()); } };
  requestAnimationFrame(frame);
}

boot().catch((e) => {
  console.error(e);
  $("retry").hidden=false;
  $("lmsg").textContent = "読み込みに失敗しました: " + (e && e.message ? e.message : e);
});
