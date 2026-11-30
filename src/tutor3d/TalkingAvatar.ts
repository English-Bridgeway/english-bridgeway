/**
 * Bridget, the 3D AI tutor: renders public/models/tutor.glb with three.js and brings it to life.
 *
 * The model was a static scan, so scripts/avatar/rig.mjs gave it a face rig: morph targets
 * (jawOpen, mouthFunnel, mouthWide, eyeBlinkLeft, eyeBlinkRight, browUp), a 3-bone skeleton
 * (Root, Spine, Head) and a `_MOUTH` attribute that tells the shader where the lips part, so the
 * inside of the mouth turns dark when the jaw opens.
 *
 * Lip-sync:
 * - ElevenLabs audio (an <audio> element): the sound is analysed live (loudness opens the jaw,
 *   low tones round the lips for O/U, hissy high tones widen them for EE/S).
 * - The browser's own voice (speechSynthesis) gives no audio to analyse, so mouth shapes are made
 *   from the text's letters and kept in time with the voice's word events.
 * Blinking, breathing, head motion and brow lifts run all the time.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { avatarAudioContext } from "./audio";

export type AvatarMood = "idle" | "listening" | "thinking";

type Shape = { jaw: number; funnel: number; wide: number };
type Key = Shape & { t: number };

const MODEL_URL = "/models/tutor.glb";
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Moves `v` toward `target` at `rate` per second, independent of the frame rate. */
const approach = (v: number, target: number, rate: number, dt: number) => v + (target - v) * (1 - Math.exp(-rate * dt));
/** Smooth random-looking motion from a few sine waves. */
const wobble = (t: number, seed: number) => Math.sin(t * 0.31 + seed) * 0.5 + Math.sin(t * 0.73 + seed * 2.1) * 0.3 + Math.sin(t * 1.37 + seed * 3.7) * 0.2;

// --- Mouth shapes from text ----------------------------------------------------------------------

const CLOSED: Shape = { jaw: 0, funnel: 0, wide: 0 };
function letterShape(ch: string): Shape | null {
  switch (ch) {
    case "a": return { jaw: 0.75, funnel: 0, wide: 0.15 };
    case "e": return { jaw: 0.45, funnel: 0, wide: 0.6 };
    case "i": case "y": return { jaw: 0.35, funnel: 0, wide: 0.75 };
    case "o": return { jaw: 0.6, funnel: 0.85, wide: 0 };
    case "u": case "w": case "q": return { jaw: 0.3, funnel: 1, wide: 0 };
    case "m": case "b": case "p": return CLOSED;
    case "f": case "v": return { jaw: 0.12, funnel: 0, wide: 0.2 };
    case "s": case "z": case "c": case "x": return { jaw: 0.18, funnel: 0, wide: 0.55 };
    case "t": case "d": case "n": case "l": return { jaw: 0.28, funnel: 0, wide: 0.25 };
    case "r": return { jaw: 0.3, funnel: 0.45, wide: 0 };
    case "h": return { jaw: 0.4, funnel: 0, wide: 0.1 };
    case "g": case "k": case "j": return { jaw: 0.35, funnel: 0.1, wide: 0.1 };
    default: return /[a-zऀ-ॿ]/i.test(ch) ? { jaw: 0.4, funnel: 0.1, wide: 0.2 } : null;
  }
}

/** Builds a mouth timeline for `text`, at about 13 letters a second (normal speaking speed). */
function textTimeline(text: string) {
  const keys: Key[] = [];
  const wordStarts: { char: number; t: number }[] = [];
  const perLetter = 1 / 13;
  let t = 0.05;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i].toLowerCase();
    const s = letterShape(ch);
    if (s) {
      if (!inWord) wordStarts.push({ char: i, t });
      inWord = true;
      keys.push({ t, ...s });
      t += perLetter;
    } else {
      if (inWord) keys.push({ t, ...CLOSED, jaw: 0.08 });
      inWord = false;
      t += /[.!?]/.test(ch) ? 0.35 : /[,;:]/.test(ch) ? 0.18 : ch === " " ? 0.04 : 0;
    }
  }
  keys.push({ t, ...CLOSED });
  return { keys, wordStarts, length: t };
}

function sampleTimeline(keys: Key[], t: number): Shape {
  if (!keys.length || t >= keys[keys.length - 1].t) return CLOSED;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 0;
  const e = k * k * (3 - 2 * k);
  return { jaw: a.jaw + (b.jaw - a.jaw) * e, funnel: a.funnel + (b.funnel - a.funnel) * e, wide: a.wide + (b.wide - a.wide) * e };
}

// --- The avatar ----------------------------------------------------------------------------------

export class TalkingAvatar {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(20, 1, 0.05, 20);
  private clock = new THREE.Clock();
  private mesh: THREE.SkinnedMesh | null = null;
  private morph: Record<string, number> = {};
  private head: THREE.Bone | null = null;
  private spine: THREE.Bone | null = null;
  private jawUniform = { value: 0 };
  private resizeObs: ResizeObserver;
  private visObs: IntersectionObserver;
  private visible = true;
  private raf = 0;
  private disposed = false;

  private mood: AvatarMood = "idle";
  private current: Shape = { ...CLOSED };
  private level = 0;
  private emphasis = 0;
  private brows = 0;
  private tilt = 0;
  private blinkAt = 1.5;
  private blinkStart = -1;
  private blinkTwice = false;

  // Speaking sources (at most one is active).
  private audio: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private timeData = new Float32Array(1024);
  private freqData = new Uint8Array(512);
  private timeline: ReturnType<typeof textTimeline> | null = null;
  private timelineStart = 0;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xfff1e6, 1.6);
    key.position.set(0.6, 1.4, 1.6);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 1.1);
    rim.position.set(-1.2, 1.2, -0.8);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x445566, 0.6));

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.visObs = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    this.visObs.observe(container);
    this.resize();
  }

  async load(url = MODEL_URL) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    if (this.disposed) return;
    gltf.scene.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) this.mesh = o as THREE.SkinnedMesh;
    });
    const mesh = this.mesh;
    if (!mesh?.morphTargetDictionary) throw new Error("The tutor model has no face rig.");
    this.morph = mesh.morphTargetDictionary;
    this.head = mesh.skeleton.getBoneByName("Head") ?? null;
    this.spine = mesh.skeleton.getBoneByName("Spine") ?? null;
    mesh.frustumCulled = false;

    // Darken the part of the face that stretches between the lips when the jaw opens.
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uJaw = this.jawUniform;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 _mouth;\nvarying vec2 vMouth;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMouth = _mouth;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uJaw;\nvarying vec2 vMouth;")
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          float inside = vMouth.y * smoothstep(0.0, 0.12, vMouth.x) * smoothstep(1.0, 0.88, vMouth.x) * smoothstep(0.0, 0.08, uJaw);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.13, 0.03, 0.04) * (0.6 + 0.6 * vMouth.x), inside);`,
        );
    };
    material.needsUpdate = true;
    this.scene.add(gltf.scene);
    this.clock.start();
    this.loop();
  }

  /** Lip-syncs to an ElevenLabs <audio> element. Call before or right after play(). */
  attachAudio(audio: HTMLAudioElement, text?: string) {
    this.stopSpeaking();
    this.audio = audio;
    const audioCtx = avatarAudioContext();
    if (audioCtx?.state === "running") {
      try {
        this.source = audioCtx.createMediaElementSource(audio);
        this.analyser = audioCtx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.analyser.smoothingTimeConstant = 0.5;
        this.source.connect(this.analyser);
        this.analyser.connect(audioCtx.destination);
        return;
      } catch {
        this.source = null;
        this.analyser = null;
      }
    }
    // No analysable sound: follow the text while the audio plays.
    if (text) this.timeline = textTimeline(text);
  }

  /** Lip-syncs to the browser's voice. Call when the utterance starts. */
  speakText(text: string) {
    this.stopSpeaking();
    this.timeline = textTimeline(text);
    this.timelineStart = this.clock.elapsedTime;
  }

  /** Keeps the text mouth in time with the voice (a speechSynthesis `boundary` event). */
  syncWord(charIndex: number) {
    const tl = this.timeline;
    if (!tl || this.audio) return;
    let best = tl.wordStarts[0];
    for (const w of tl.wordStarts) if (w.char <= charIndex) best = w;
    if (best) this.timelineStart = this.clock.elapsedTime - best.t;
  }

  stopSpeaking() {
    try {
      this.source?.disconnect();
      this.analyser?.disconnect();
    } catch {
      // already disconnected
    }
    this.source = null;
    this.analyser = null;
    this.audio = null;
    this.timeline = null;
  }

  setMood(mood: AvatarMood) {
    this.mood = mood;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.stopSpeaking();
    this.resizeObs.disconnect();
    this.visObs.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      [mat.map, mat.normalMap, mat.metalnessMap, mat.roughnessMap].forEach((t) => t?.dispose());
      mat.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Frame head and shoulders (model units: the head is about 0.36 tall): 0.56 tall, and at
    // least 0.5 wide on narrow screens.
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const dist = Math.max(0.28 / Math.tan(halfFov), 0.25 / (Math.tan(halfFov) * this.camera.aspect));
    this.camera.position.set(-0.03, 0.7, 0.04 + dist);
    this.camera.lookAt(-0.03, 0.665, 0.04);
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (!this.visible || document.hidden || !this.mesh) return;
    this.update(dt, this.clock.elapsedTime);
    this.renderer.render(this.scene, this.camera);
  };

  /** Reads the speech sound: returns loudness (0–1) and a mouth shape. */
  private fromAudio(): Shape & { level: number } {
    const an = this.analyser!;
    an.getFloatTimeDomainData(this.timeData);
    let sum = 0;
    for (let i = 0; i < this.timeData.length; i++) sum += this.timeData[i] * this.timeData[i];
    const rms = Math.sqrt(sum / this.timeData.length);
    const level = clamp01((20 * Math.log10(rms + 1e-6) + 48) / 32);
    an.getByteFrequencyData(this.freqData);
    const hz = an.context.sampleRate / an.fftSize;
    const band = (lo: number, hi: number) => {
      let s = 0;
      const a = Math.round(lo / hz);
      const b = Math.round(hi / hz);
      for (let i = a; i < b; i++) s += this.freqData[i];
      return s / Math.max(1, b - a);
    };
    const low = band(90, 500);
    const mid = band(500, 2000);
    const high = band(2000, 6000);
    const total = low + mid + high + 1e-3;
    return {
      level,
      jaw: Math.pow(level, 0.85) * 0.9,
      funnel: clamp01((low / total - 0.5) * 3) * level,
      wide: clamp01((high / total - 0.12) * 3.5) * level,
    };
  }

  private update(dt: number, t: number) {
    // 1. Mouth
    let target: Shape = CLOSED;
    let level = 0;
    if (this.analyser && this.audio && !this.audio.paused) {
      const a = this.fromAudio();
      target = a;
      level = a.level;
    } else if (this.timeline) {
      const playing = this.audio ? !this.audio.paused && !this.audio.ended : true;
      const time = this.audio ? this.audio.currentTime : t - this.timelineStart;
      if (playing) target = sampleTimeline(this.timeline.keys, time);
      level = target.jaw;
      if (!this.audio && time > this.timeline.length + 0.5) this.timeline = null;
    }
    const c = this.current;
    const opening = target.jaw > c.jaw;
    c.jaw = approach(c.jaw, target.jaw, opening ? 30 : 16, dt);
    c.funnel = approach(c.funnel, target.funnel, 14, dt);
    c.wide = approach(c.wide, target.wide, 14, dt);
    this.level = approach(this.level, level, 6, dt);
    const speaking = this.level > 0.08;

    // 2. Blinks every 2–6 s, sometimes twice; a bit more often while talking.
    if (this.blinkStart < 0 && t >= this.blinkAt) {
      this.blinkStart = t;
      this.blinkTwice = Math.random() < 0.2;
    }
    let blink = 0;
    if (this.blinkStart >= 0) {
      const k = t - this.blinkStart;
      const one = (x: number) => (x < 0.07 ? x / 0.07 : x < 0.1 ? 1 : x < 0.2 ? 1 - (x - 0.1) / 0.1 : 0);
      blink = Math.max(one(k), this.blinkTwice ? one(k - 0.24) : 0);
      if (k > (this.blinkTwice ? 0.46 : 0.22)) {
        this.blinkStart = -1;
        this.blinkAt = t + (speaking ? 1.6 : 2.2) + Math.random() * 3.8;
      }
    }

    // 3. Brows lift on stressed words, and while listening.
    this.emphasis = approach(this.emphasis, clamp01((level - this.level - 0.05) * 4), 8, dt);
    const browTarget = this.mood === "listening" ? 0.35 : this.mood === "thinking" ? 0.5 : 0;
    this.brows = approach(this.brows, Math.max(browTarget, this.emphasis * 0.8), 5, dt);

    const inf = this.mesh!.morphTargetInfluences!;
    const set = (name: string, v: number) => {
      const i = this.morph[name];
      if (i !== undefined) inf[i] = v;
    };
    set("jawOpen", c.jaw);
    set("mouthFunnel", c.funnel);
    set("mouthWide", c.wide);
    set("eyeBlinkLeft", blink);
    set("eyeBlinkRight", Math.max(0, blink - 0.03));
    set("browUp", this.brows);
    this.jawUniform.value = c.jaw;

    // 4. Head: slow drift, nods with the speech, a curious tilt while listening.
    this.tilt = approach(this.tilt, this.mood === "listening" ? 0.06 : this.mood === "thinking" ? -0.04 : 0, 2.5, dt);
    if (this.head) {
      const talk = speaking ? 1 : 0.4;
      this.head.rotation.x = 0.025 * wobble(t * talk, 1) - 0.035 * this.level - 0.02 * this.emphasis + (this.mood === "thinking" ? -0.03 : 0);
      this.head.rotation.y = 0.05 * wobble(t * 0.8, 4) + (this.mood === "thinking" ? 0.07 : 0);
      this.head.rotation.z = 0.02 * wobble(t * 0.6, 7) + this.tilt;
    }
    // 5. Breathing and a gentle sway.
    if (this.spine) {
      this.spine.rotation.x = 0.006 * Math.sin(t * 2 * Math.PI * 0.22);
      this.spine.rotation.y = 0.015 * wobble(t * 0.35, 9);
      this.spine.rotation.z = 0.006 * wobble(t * 0.4, 11);
    }
  }
}
