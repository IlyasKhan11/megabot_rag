// ============================================================
// Megabot 3D - the robot drawn with Three.js
// ============================================================
//
// mountBot3D(container) puts a 3D Megabot inside `container` and
// returns { celebrate() } so other code can make it jump and spin.
//
// If WebGL (the browser's 3D graphics) is not available, nothing
// happens and the old flat SVG robot stays on the page.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";

// ---------- Colors (match style.css) ----------
const ORANGE = 0xff6a00;
const CYAN = 0x35d0ff;
const SCREEN_DARK = 0x0f1b2d;

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

// Mouse position over the whole page, from -1 to 1 on each axis.
// Shared by every robot so they all look at the cursor.
const pointer = { x: 0, y: 0 };
window.addEventListener("pointermove", function (event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});


// ============================================================
// Small helpers
// ============================================================

// Moves `current` a little toward `target` each frame (smooth following).
function approach(current, target, speed, deltaSeconds) {
  return current + (target - current) * (1 - Math.exp(-speed * deltaSeconds));
}

// Bouncy "pop" curve used for the entrance and the jump: 0 -> overshoot -> 1.
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// A soft round dot, drawn once on a canvas, used for sparkles and the shadow.
function makeSoftDotTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.6)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// Flat rounded rectangle outline, used for the face screen.
function roundedRectShape(width, height, radius) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

// Half an ellipse: flat edge at the bottom when `pointingUp` (the happy "^" eyes),
// flat edge at the top otherwise (the smile).
function halfEllipseShape(width, height, pointingUp) {
  const shape = new THREE.Shape();
  const startAngle = pointingUp ? 0 : Math.PI; // top half or bottom half
  shape.absellipse(0, 0, width / 2, height, startAngle, startAngle + Math.PI, false);
  return shape;
}


// ============================================================
// Building the robot
// ============================================================

function buildMaterials() {
  return {
    whiteShell: new THREE.MeshPhysicalMaterial({
      color: 0xf4f6fa,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
    }),
    greyPart: new THREE.MeshPhysicalMaterial({
      color: 0xc9ced8,
      roughness: 0.35,
      metalness: 0.2,
      clearcoat: 0.6,
    }),
    screen: new THREE.MeshPhysicalMaterial({
      color: SCREEN_DARK,
      roughness: 0.08,
      metalness: 0.4,
      clearcoat: 1,
    }),
    // toneMapped: false keeps these colors bright, so they look like they glow.
    cyanGlow: new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false }),
    orangeGlow: new THREE.MeshBasicMaterial({ color: ORANGE, toneMapped: false }),
  };
}

function buildHead(materials) {
  const head = new THREE.Group();

  const shell = new THREE.Mesh(new RoundedBoxGeometry(1.36, 1.04, 0.9, 6, 0.3), materials.whiteShell);
  head.add(shell);

  // Dark face screen that bulges slightly out of the front, like a visor.
  const screenGeometry = new THREE.ExtrudeGeometry(roundedRectShape(1.06, 0.74, 0.26), {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 16,
  });
  const screen = new THREE.Mesh(screenGeometry, materials.screen);
  screen.position.z = 0.42;
  head.add(screen);

  // Face parts sit just in front of the screen.
  const faceZ = 0.52;

  const eyeGeometry = new THREE.ShapeGeometry(halfEllipseShape(0.22, 0.17, true), 24);
  const leftEye = new THREE.Mesh(eyeGeometry, materials.cyanGlow);
  const rightEye = new THREE.Mesh(eyeGeometry, materials.cyanGlow);
  leftEye.position.set(-0.22, -0.02, faceZ);
  rightEye.position.set(0.22, -0.02, faceZ);
  head.add(leftEye, rightEye);

  const smile = new THREE.Mesh(
    new THREE.ShapeGeometry(halfEllipseShape(0.16, 0.08, false), 24),
    materials.cyanGlow
  );
  smile.position.set(0, -0.15, faceZ);
  head.add(smile);

  // Ear pods with a glowing cyan ring.
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 32), materials.greyPart);
    ear.rotation.z = Math.PI / 2;
    ear.position.x = side * 0.72;
    head.add(ear);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 12, 32), materials.cyanGlow);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = side * 0.79;
    head.add(ring);
  }

  // Antenna with an orange light on top.
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 12), materials.greyPart);
  stalk.position.y = 0.64;
  head.add(stalk);

  const antennaLight = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 24), materials.orangeGlow.clone());
  antennaLight.position.y = 0.8;
  head.add(antennaLight);

  return { head, leftEye, rightEye, smile, antennaLight };
}

function buildBody(materials) {
  const body = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 48), materials.whiteShell);
  torso.scale.set(1, 0.92, 0.9);
  body.add(torso);

  // Glowing "heart" light on the chest.
  const chestLight = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), materials.cyanGlow.clone());
  chestLight.position.set(0, 0.05, 0.452);
  body.add(chestLight);

  const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 12, 40), materials.greyPart);
  chestRing.position.set(0, 0.05, 0.445);
  body.add(chestRing);

  // Arms hang from a shoulder pivot so they can swing and wave.
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.5, 0.12, 0);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 8, 24), materials.whiteShell);
    arm.position.y = -0.3; // hang below the shoulder
    shoulder.add(arm);

    shoulder.rotation.z = side * 0.22; // tilt slightly outward
    body.add(shoulder);
    arms.push(shoulder);
  }

  return { body, chestLight, leftArm: arms[0], rightArm: arms[1] };
}

// Sparkles that slowly orbit the robot.
function buildSparkles(dotTexture, count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const orbit = []; // per sparkle: radius, angle, height, speed

  const orange = new THREE.Color(ORANGE);
  const cyan = new THREE.Color(CYAN);

  for (let i = 0; i < count; i++) {
    orbit.push({
      radius: 1.1 + Math.random() * 0.9,
      angle: Math.random() * Math.PI * 2,
      height: (Math.random() - 0.5) * 2.4,
      speed: 0.15 + Math.random() * 0.35,
    });
    const color = Math.random() < 0.7 ? orange : cyan;
    colors.set([color.r, color.g, color.b], i * 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.09,
    map: dotTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return { points: new THREE.Points(geometry, material), orbit };
}

function buildLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x221100, 0.6));

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(2, 3, 4);
  scene.add(keyLight);

  // Orange light from behind gives the warm edge glow.
  const rimLight = new THREE.PointLight(ORANGE, 14, 10);
  rimLight.position.set(-2, 1, -2);
  scene.add(rimLight);

  // Cyan light in front of the face, as if the screen lights up the scene.
  const faceLight = new THREE.PointLight(CYAN, 2.5, 4);
  faceLight.position.set(1.4, 1.6, 1.4); // off to the side, so it doesn't reflect in the screen
  scene.add(faceLight);
}


// ============================================================
// Mounting + animating
// ============================================================

export function mountBot3D(container, { interactive = true, sparkleCount = 140 } = {}) {
  // ----- Renderer -----
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    console.warn("WebGL not available, keeping the 2D robot.", error);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = "bot3d-canvas";
  container.appendChild(renderer.domElement);
  container.classList.add("has-3d"); // CSS hides the SVG fallback

  // ----- Scene + camera -----
  const scene = new THREE.Scene();
  // A soft built-in "room" gives the glossy shell nice reflections.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0.1, 4.8);
  camera.lookAt(0, 0.05, 0);

  buildLights(scene);

  // ----- Robot -----
  const materials = buildMaterials();
  const { head, leftEye, rightEye, smile, antennaLight } = buildHead(materials);
  const { body, chestLight, leftArm, rightArm } = buildBody(materials);

  const robot = new THREE.Group(); // moves as a whole (float, jump, spin)
  head.position.y = 0.42;
  body.position.y = -0.5;
  robot.add(head, body);
  scene.add(robot);

  const dotTexture = makeSoftDotTexture();

  // Orange glow on the "floor" that shrinks as the robot floats up.
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({
      map: dotTexture,
      color: ORANGE,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = -1.2;
  scene.add(floorGlow);

  const sparkles = buildSparkles(dotTexture, sparkleCount);
  scene.add(sparkles.points);

  // ----- Animation state -----
  const state = {
    elapsed: 0,
    entranceStart: 0, // the robot "pops" in when the page loads
    nextBlinkAt: 1.5,
    blinkStart: -1,
    nextWaveAt: 1.2,
    waveStart: -1,
    celebrateStart: -1,
    lookX: 0,
    lookY: 0,
    sparkleBoost: 0, // sparkles spin faster for a moment after a celebration
  };

  const BLINK_SECONDS = 0.18;
  const WAVE_SECONDS = 1.8;
  const CELEBRATE_SECONDS = 1.1;

  function updateBlink(t) {
    if (t >= state.nextBlinkAt) {
      state.blinkStart = t;
      state.nextBlinkAt = t + 2 + Math.random() * 3; // blink every 2-5 seconds
    }
    let openness = 1;
    if (state.blinkStart >= 0 && t - state.blinkStart < BLINK_SECONDS) {
      const progress = (t - state.blinkStart) / BLINK_SECONDS;
      openness = Math.abs(Math.cos(progress * Math.PI)); // 1 -> 0 -> 1
      openness = Math.max(openness, 0.1);
    }
    leftEye.scale.y = rightEye.scale.y = openness;
  }

  function updateWave(t) {
    if (t >= state.nextWaveAt && state.waveStart < 0) {
      state.waveStart = t;
    }
    const sinceWave = t - state.waveStart;
    if (state.waveStart >= 0 && sinceWave < WAVE_SECONDS) {
      // Raise the right arm, wag it, then lower it.
      const lift = Math.sin((sinceWave / WAVE_SECONDS) * Math.PI);
      rightArm.rotation.z = 0.22 + lift * 2.3 + Math.sin(sinceWave * 14) * 0.25 * lift;
    } else {
      if (state.waveStart >= 0) {
        state.waveStart = -1;
        state.nextWaveAt = t + 7 + Math.random() * 5; // wave again later
      }
      rightArm.rotation.z = 0.22 + Math.sin(t * 1.6 + 1) * 0.05;
    }
    leftArm.rotation.z = -0.22 - Math.sin(t * 1.6) * 0.05;
  }

  function updateLookAtPointer(deltaSeconds) {
    const targetX = interactive && !prefersReducedMotion ? pointer.x : 0;
    const targetY = interactive && !prefersReducedMotion ? pointer.y : 0;
    state.lookX = approach(state.lookX, targetX, 4, deltaSeconds);
    state.lookY = approach(state.lookY, targetY, 4, deltaSeconds);

    head.rotation.y = state.lookX * 0.55;
    head.rotation.x = state.lookY * 0.3;
    body.rotation.y = state.lookX * 0.2; // body turns a little too
  }

  function updateCelebrate(t) {
    if (state.celebrateStart < 0) return { jump: 0, spin: 0 };
    const progress = (t - state.celebrateStart) / CELEBRATE_SECONDS;
    if (progress >= 1) {
      state.celebrateStart = -1;
      return { jump: 0, spin: 0 };
    }
    return {
      jump: Math.sin(progress * Math.PI) * 0.55,
      spin: easeOutBack(progress) * Math.PI * 2,
    };
  }

  function updateSparkles(deltaSeconds) {
    state.sparkleBoost = approach(state.sparkleBoost, 0, 1.5, deltaSeconds);
    const positions = sparkles.points.geometry.attributes.position.array;
    sparkles.orbit.forEach(function (sparkle, i) {
      sparkle.angle += sparkle.speed * (1 + state.sparkleBoost * 6) * deltaSeconds;
      const wobble = Math.sin(state.elapsed * sparkle.speed * 2 + i) * 0.08;
      positions[i * 3] = Math.cos(sparkle.angle) * sparkle.radius;
      positions[i * 3 + 1] = sparkle.height + wobble;
      positions[i * 3 + 2] = Math.sin(sparkle.angle) * sparkle.radius * 0.6;
    });
    sparkles.points.geometry.attributes.position.needsUpdate = true;
  }

  function updateLights(t) {
    // Antenna and chest lights "breathe".
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    antennaLight.scale.setScalar(0.85 + pulse * 0.35);
    antennaLight.material.color.setHex(ORANGE).multiplyScalar(0.7 + pulse * 0.8);
    chestLight.material.color.setHex(CYAN).multiplyScalar(0.6 + (1 - pulse) * 0.8);
  }

  function animate(deltaSeconds) {
    state.elapsed += deltaSeconds;
    const t = state.elapsed;

    // Entrance pop (first ~0.9s).
    const entrance = Math.min((t - state.entranceStart) / 0.9, 1);
    robot.scale.setScalar(Math.max(easeOutBack(entrance), 0.001));

    const motion = prefersReducedMotion ? 0 : 1;
    const float = Math.sin(t * 2) * 0.12 * motion;
    const { jump, spin } = updateCelebrate(t);

    robot.position.y = float + jump;
    robot.rotation.y = spin;
    robot.rotation.z = Math.sin(t * 1.3) * 0.04 * motion; // gentle sway

    // The floor glow shrinks and fades as the robot rises.
    const height = robot.position.y + 0.12;
    floorGlow.scale.setScalar(1 - height * 0.5);
    floorGlow.material.opacity = 0.55 - height * 0.3;

    // While spinning, smile wider.
    smile.scale.set(1 + jump * 0.8, 1 + jump * 1.5, 1);

    updateBlink(t);
    updateWave(t);
    updateLookAtPointer(deltaSeconds);
    updateLights(t);
    if (motion) updateSparkles(deltaSeconds);
  }

  // ----- Sizing -----
  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // ----- Render loop -----
  // Only draw while the robot is actually on screen, to save battery.
  const clock = new THREE.Clock();
  if (!prefersReducedMotion) updateSparkles(0);
  renderer.setAnimationLoop(function () {
    const deltaSeconds = Math.min(clock.getDelta(), 0.05);
    const isVisible = container.isConnected && container.offsetParent !== null;
    if (!isVisible || document.hidden) return;
    animate(deltaSeconds);
    renderer.render(scene, camera);
  });

  // ----- Public controls -----
  function celebrate() {
    state.celebrateStart = state.elapsed;
    state.sparkleBoost = 1;
  }

  // The robot returns to the page each time a new chat starts,
  // so let it pop in again.
  function replayEntrance() {
    state.entranceStart = state.elapsed;
  }

  if (interactive) {
    renderer.domElement.addEventListener("click", celebrate);
  }

  return { celebrate, replayEntrance };
}
