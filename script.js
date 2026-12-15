
import * as THREE from "three";

/* =========================================
   VELOCIDADE EXTREMA 3D
   ACELERAÇÃO TURBO + CHEGADA 3D
========================================= */

const CONFIG = {
  acceleration: 380,
  braking: 300,
  friction: 12,
  handling: 13,
  roadWidth: 18,
  finishDistance: 5000,
  obstacleCount: 10,
  pixelRatio: 1.25,

  nitroAcceleration: 1100,
  nitroDrain: 30,
  nitroRecharge: 16,

  worldScale: 1 / 3
};

const CAR_OPTIONS = {
  red: {
    name: "RED PHANTOM",
    color: 0xe51c36,
    acceleration: 380
  },
  blue: {
    name: "BLUE STORM",
    color: 0x087bdb,
    acceleration: 350
  },
  black: {
    name: "BLACK SHADOW",
    color: 0x20252c,
    acceleration: 420
  }
};

const TRACK_OPTIONS = {
  coast: {
    name: "ESTRADA COSTEIRA",
    road: 0x30363d,
    ground: 0x8b9e72,
    sky: 0x75b9e8,
    fog: 0x75b9e8
  },
  city: {
    name: "AVENIDA DA CIDADE",
    road: 0x292d33,
    ground: 0x555e67,
    sky: 0x8293a5,
    fog: 0x8293a5
  },
  mountain: {
    name: "ESTRADA DA MONTANHA",
    road: 0x37393a,
    ground: 0x607653,
    sky: 0x9bb8d2,
    fog: 0x9bb8d2
  }
};

/* =========================================
   ELEMENTOS HTML
========================================= */

const $ = (id) => document.getElementById(id);

const elements = {
  game: $("game"),
  loading: $("loading"),
  error: $("error"),
  errorMessage: $("errorMessage"),

  menu: $("menu"),
  hud: $("hud"),

  carSelect: $("carSelect"),
  trackSelect: $("trackSelect"),
  cameraSelect: $("cameraSelect"),
  playButton: $("playButton"),

  speedValue: $("speedValue"),
  speedBar: $("speedBar"),
  distanceValue: $("distanceValue"),
  timerValue: $("timerValue"),
  statusLabel: $("statusLabel"),

  message: $("message"),

  pauseButton: $("pauseButton"),
  pauseScreen: $("pauseScreen"),
  resumeButton: $("resumeButton"),
  quitButton: $("quitButton"),

  finishScreen: $("finishScreen"),
  finishTitle: $("finishTitle"),
  finishText: $("finishText"),
  finishTime: $("finishTime"),
  retryButton: $("retryButton"),
  menuButton: $("menuButton"),

  leftButton: $("leftButton"),
  rightButton: $("rightButton"),
  brakeButton: $("brakeButton"),
  accelerateButton: $("accelerateButton")
};

/* =========================================
   ESTADO DO JOGO
========================================= */

let scene;
let camera;
let renderer;
let clock;

let player;
let finishLine;

let roadMarks = [];
let obstacles = [];
let roadsideObjects = [];

let environmentGroup;
let roadGroup;
let obstacleGroup;

let playerSpeed = 0;
let playerX = 0;
let distance = 0;
let raceTime = 0;

let nitroEnergy = 100;
let nitroActive = false;

let gameRunning = false;
let gamePaused = false;
let raceFinished = false;

let selectedCar = "red";
let selectedTrack = "coast";
let selectedCamera = "third";

let cameraShake = 0;
let messageTimeout;
let speedEffect;

let previousCameraFov = 65;

const keys = {
  left: false,
  right: false,
  accelerate: false,
  brake: false,
  nitro: false
};

/* =========================================
   MATERIAIS
========================================= */

const materials = {
  tire: new THREE.MeshStandardMaterial({
    color: 0x080808,
    roughness: 0.95
  }),

  rim: new THREE.MeshStandardMaterial({
    color: 0xb8c1c9,
    metalness: 0.85,
    roughness: 0.25
  }),

  hub: new THREE.MeshStandardMaterial({
    color: 0x333b44,
    metalness: 0.8,
    roughness: 0.3
  }),

  glass: new THREE.MeshStandardMaterial({
    color: 0x162b3b,
    metalness: 0.4,
    roughness: 0.2
  }),

  dark: new THREE.MeshStandardMaterial({
    color: 0x10151c,
    metalness: 0.4,
    roughness: 0.4
  }),

  headlight: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.2
  }),

  taillight: new THREE.MeshStandardMaterial({
    color: 0xff1b28,
    emissive: 0xff0000,
    emissiveIntensity: 0.8
  })
};

/* =========================================
   EFEITOS DE VELOCIDADE
========================================= */

function createSpeedEffects() {
  speedEffect = document.createElement("div");

  speedEffect.id = "speedEffect";

  Object.assign(speedEffect.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "4",
    opacity: "0",
    transition: "opacity 0.15s ease",
    background: "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.5) 100%)"
  });

  elements.game.appendChild(speedEffect);
}

function updateSpeedEffects() {
  if (!speedEffect) return;

  const speedIntensity = Math.min(playerSpeed / 1800, 1);

  let opacity = speedIntensity * 0.55;

  if (nitroActive) {
    opacity = Math.min(opacity + 0.3, 0.85);
  }

  speedEffect.style.opacity =
    gameRunning ? String(opacity) : "0";

  speedEffect.style.background = nitroActive
    ? "radial-gradient(ellipse at center, transparent 30%, rgba(0,100,255,0.4) 100%)"
    : "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.5) 100%)";
}

/* =========================================
   INICIALIZAÇÃO
========================================= */

function initialize() {
  if (!elements.game) {
    throw new Error("Elemento #game não encontrado.");
  }

  scene = new THREE.Scene();

  scene.background = new THREE.Color(TRACK_OPTIONS.coast.sky);
  scene.fog = new THREE.Fog(TRACK_OPTIONS.coast.fog, 100, 1800);

  camera = new THREE.PerspectiveCamera(
    65,
    window.innerWidth / window.innerHeight,
    0.1,
    2500
  );

  camera.position.set(0, 6, 14);
  camera.lookAt(0, 1, -10);

  renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
    alpha: false
  });

  renderer.setSize(window.innerWidth, window.innerHeight);

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio)
  );

  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  renderer.domElement.style.display = "block";

  elements.game.appendChild(renderer.domElement);

  createSpeedEffects();

  clock = new THREE.Clock();

  createLights();

  environmentGroup = new THREE.Group();
  roadGroup = new THREE.Group();
  obstacleGroup = new THREE.Group();

  scene.add(environmentGroup);
  scene.add(roadGroup);
  scene.add(obstacleGroup);

  buildTrack("coast");

  player = createPlayerCar(CAR_OPTIONS.red.color);
  player.position.set(0, 0.15, 4);

  scene.add(player);

  createObstacles();
  setupEvents();

  animate();

  elements.loading?.classList.add("hidden");
  elements.menu?.classList.remove("hidden");
  elements.hud?.classList.add("hidden");
}

/* =========================================
   ILUMINAÇÃO
========================================= */

function createLights() {
  const ambient = new THREE.HemisphereLight(
    0xffffff,
    0x536170,
    2
  );

  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(
    0xffffff,
    2
  );

  sunlight.position.set(-20, 40, 20);
  scene.add(sunlight);
}

/* =========================================
   LIMPEZA
========================================= */

function clearGroup(group) {
  while (group.children.length > 0) {
    const object = group.children[0];

    group.remove(object);

    object.traverse((child) => {
      if (child.geometry) {
        child.geometry.dispose();
      }
    });
  }
}

/* =========================================
   CONSTRUÇÃO DAS PISTAS
========================================= */

function buildTrack(trackName) {
  selectedTrack = TRACK_OPTIONS[trackName]
    ? trackName
    : "coast";

  const track = TRACK_OPTIONS[selectedTrack];

  clearGroup(environmentGroup);
  clearGroup(roadGroup);

  roadMarks = [];
  roadsideObjects = [];

  scene.background = new THREE.Color(track.sky);
  scene.fog = new THREE.Fog(track.fog, 100, 1800);

  createGround(track);
  createRoad(track);
  createRoadMarks();
  createRoadsideObjects(selectedTrack);

  if (selectedTrack === "coast") {
    createOcean();
  }

  if (selectedTrack === "mountain") {
    createMountains();
  }

  if (selectedTrack === "city") {
    createCityBackground();
  }
}

/* =========================================
   TERRENO
========================================= */

function createGround(track) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 2000),
    new THREE.MeshStandardMaterial({
      color: track.ground,
      roughness: 1
    })
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.16, -700);

  environmentGroup.add(ground);
}

/* =========================================
   ESTRADA
========================================= */

function createRoad(track) {
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.roadWidth, 1800),
    new THREE.MeshStandardMaterial({
      color: track.road,
      roughness: 0.95,
      metalness: 0.02
    })
  );

  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -0.05, -700);

  roadGroup.add(road);

  createRoadEdges();
}

function createRoadEdges() {
  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: 0xd5d5d5,
    roughness: 0.8
  });

  const barrierMaterial = new THREE.MeshStandardMaterial({
    color: 0x777e86,
    metalness: 0.5,
    roughness: 0.5
  });

  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.08, 1800),
      edgeMaterial
    );

    edge.position.set(
      side * (CONFIG.roadWidth / 2 - 0.15),
      0.02,
      -700
    );

    roadGroup.add(edge);

    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.55, 1800),
      barrierMaterial
    );

    barrier.position.set(
      side * (CONFIG.roadWidth / 2 + 0.35),
      0.25,
      -700
    );

    roadGroup.add(barrier);
  }
}

/* =========================================
   MARCAÇÕES DA ESTRADA
========================================= */

function createRoadMarks() {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8
  });

  for (let i = 0; i < 40; i++) {
    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.035, 5),
      material
    );

    mark.position.set(0, 0.015, -i * 18);

    roadGroup.add(mark);
    roadMarks.push(mark);
  }
}

/* =========================================
   CENÁRIO COSTEIRO
========================================= */

function createOcean() {
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 2000),
    new THREE.MeshStandardMaterial({
      color: 0x167ca6,
      roughness: 0.4,
      metalness: 0.1
    })
  );

  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-470, -0.12, -700);

  environmentGroup.add(ocean);

  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 2000),
    new THREE.MeshStandardMaterial({
      color: 0xc4b48b,
      roughness: 1
    })
  );

  beach.rotation.x = -Math.PI / 2;
  beach.position.set(-35, -0.13, -700);

  environmentGroup.add(beach);
}

/* =========================================
   CENÁRIO DE MONTANHA
========================================= */

function createMountains() {
  const mountainColors = [
    0x596b61,
    0x758574,
    0x465c52
  ];

  for (let i = 0; i < 12; i++) {
    const height = 35 + Math.random() * 45;
    const radius = 25 + Math.random() * 25;

    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 6),
      new THREE.MeshStandardMaterial({
        color: mountainColors[i % mountainColors.length],
        roughness: 1
      })
    );

    const side = i % 2 === 0 ? -1 : 1;

    mountain.position.set(
      side * (55 + Math.random() * 65),
      height / 2 - 2,
      -i * 55 - 30
    );

    mountain.rotation.y = Math.random() * Math.PI;

    environmentGroup.add(mountain);
  }
}

/* =========================================
   CENÁRIO URBANO
========================================= */

function createCityBackground() {
  const buildingMaterial = new THREE.MeshStandardMaterial({
    color: 0x424d5b,
    roughness: 0.9,
    metalness: 0.1
  });

  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;

    const height = 15 + Math.random() * 40;
    const width = 9 + Math.random() * 10;
    const depth = 10 + Math.random() * 12;

    const building = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      buildingMaterial
    );

    building.position.set(
      side * (25 + Math.random() * 30),
      height / 2 - 0.15,
      -i * 30 - 20
    );

    environmentGroup.add(building);
  }
}

/* =========================================
   OBJETOS NAS LATERAIS
========================================= */

function createRoadsideObjects(trackName) {
  for (let i = 0; i < 28; i++) {
    for (const side of [-1, 1]) {
      const object = trackName === "city"
        ? createStreetLight(side)
        : createTree(trackName);

      object.position.z = -i * 30 - 10;
      object.position.x = side * (13 + Math.random() * 5);

      environmentGroup.add(object);
      roadsideObjects.push(object);
    }
  }
}

function createTree(trackName) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.4, 3, 7),
    new THREE.MeshStandardMaterial({
      color: 0x62442d
    })
  );

  trunk.position.y = 1.5;
  group.add(trunk);

  const leafColor = trackName === "mountain"
    ? 0x315a3b
    : 0x27633c;

  const leavesMaterial = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 1
  });

  for (let i = 0; i < 3; i++) {
    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(1.8 - i * 0.35, 3.2, 7),
      leavesMaterial
    );

    leaves.position.y = 3.4 + i * 1.25;
    group.add(leaves);
  }

  group.scale.setScalar(1 + Math.random() * 0.5);

  return group;
}

function createStreetLight(side) {
  const group = new THREE.Group();

  const metalMaterial = new THREE.MeshStandardMaterial({
    color: 0x515b66,
    metalness: 0.6,
    roughness: 0.5
  });

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 7, 6),
    metalMaterial
  );

  pole.position.y = 3.5;
  group.add(pole);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.12, 0.12),
    metalMaterial
  );

  arm.position.set(-side * 0.9, 6.8, 0);
  group.add(arm);

  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.2, 0.45),
    new THREE.MeshStandardMaterial({
      color: 0xffe7ae,
      emissive: 0xffc56a,
      emissiveIntensity: 0.3
    })
  );

  lamp.position.set(-side * 1.8, 6.65, 0);
  group.add(lamp);

  return group;
}

/* =========================================
   RODAS
========================================= */

function createWheel() {
  const wheel = new THREE.Group();

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.38, 16),
    materials.tire
  );

  tire.rotation.z = Math.PI / 2;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.40, 16),
    materials.rim
  );

  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.42, 10),
    materials.hub
  );

  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  return wheel;
}

/* =========================================
   CARRO DO JOGADOR
========================================= */

function createPlayerCar(color) {
  const car = new THREE.Group();

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.65,
    roughness: 0.3
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.55, 4.5),
    bodyMaterial
  );

  body.position.y = 0.7;
  car.add(body);

  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.25, 1.5),
    bodyMaterial
  );

  hood.position.set(0, 1.02, -1.3);
  car.add(hood);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.75, 2.1),
    materials.glass
  );

  cabin.position.set(0, 1.3, 0.25);
  car.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.12, 1.35),
    bodyMaterial
  );

  roof.position.set(0, 1.72, 0.3);
  car.add(roof);

  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.22, 0.3),
    materials.dark
  );

  frontBumper.position.set(0, 0.55, -2.2);
  car.add(frontBumper);

  const rearBumper = frontBumper.clone();
  rearBumper.position.z = 2.2;
  car.add(rearBumper);

  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.12, 0.4),
    materials.dark
  );

  spoiler.position.set(0, 1.5, 2.05);
  car.add(spoiler);

  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.16, 0.08),
      materials.headlight
    );

    headlight.position.set(side * 0.68, 0.95, -2.27);
    car.add(headlight);

    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.16, 0.08),
      materials.taillight
    );

    tailLight.position.set(side * 0.68, 0.95, 2.27);
    car.add(tailLight);
  }

  const wheels = [];

  for (const x of [-1.18, 1.18]) {
    for (const z of [-1.48, 1.48]) {
      const wheel = createWheel();

      wheel.position.set(x, 0.48, z);

      car.add(wheel);
      wheels.push(wheel);
    }
  }

  car.userData.wheels = wheels;

  return car;
}

/* =========================================
   LINHA DE CHEGADA 3D
========================================= */

function createFinishLine() {
  if (finishLine) {
    scene.remove(finishLine);
  }

  finishLine = new THREE.Group();

  const postMaterial = new THREE.MeshStandardMaterial({
    color: 0xe51c36,
    metalness: 0.3,
    roughness: 0.4
  });

  const whiteMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5
  });

  // Pilares laterais.
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 8, 0.65),
      postMaterial
    );

    post.position.set(side * 8.25, 4, 0);
    finishLine.add(post);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.45, 1.4),
      whiteMaterial
    );

    base.position.set(side * 8.25, 0.22, 0);
    finishLine.add(base);
  }

  // Estrutura superior.
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(17.2, 0.8, 0.8),
    postMaterial
  );

  top.position.set(0, 8, 0);
  finishLine.add(top);

  // Placa com o nome da chegada.
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 1024;
  signCanvas.height = 256;

  const signContext = signCanvas.getContext("2d");

  signContext.fillStyle = "#10151c";
  signContext.fillRect(0, 0, 1024, 256);

  signContext.fillStyle = "#e51c36";
  signContext.fillRect(0, 0, 1024, 18);
  signContext.fillRect(0, 238, 1024, 18);

  signContext.fillStyle = "#ffffff";
  signContext.font = "bold 105px Arial";
  signContext.textAlign = "center";
  signContext.textBaseline = "middle";
  signContext.fillText("FINISH", 512, 132);

  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2.5),
    new THREE.MeshBasicMaterial({
      map: signTexture,
      side: THREE.DoubleSide
    })
  );

  sign.position.set(0, 8, 0.43);
  finishLine.add(sign);

  // Faixa quadriculada no chão.
  const checkerCanvas = document.createElement("canvas");
  checkerCanvas.width = 512;
  checkerCanvas.height = 128;

  const checkerContext = checkerCanvas.getContext("2d");

  const square = 64;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      checkerContext.fillStyle =
        (row + col) % 2 === 0 ? "#ffffff" : "#111111";

      checkerContext.fillRect(
        col * square,
        row * square,
        square,
        square
      );
    }
  }

  const checkerTexture = new THREE.CanvasTexture(checkerCanvas);
  checkerTexture.colorSpace = THREE.SRGBColorSpace;

  const finishStripe = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.roadWidth, 4),
    new THREE.MeshBasicMaterial({
      map: checkerTexture,
      side: THREE.DoubleSide
    })
  );

  finishStripe.rotation.x = -Math.PI / 2;
  finishStripe.position.set(0, 0.035, 0);
  finishLine.add(finishStripe);

  // Bandeiras laterais.
  for (const side of [-1, 1]) {
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.2, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x333333
      })
    );

    flag.position.set(side * 7.3, 6.7, 0.5);
    finishLine.add(flag);
  }

  scene.add(finishLine);

  updateFinishLine();
}

function updateFinishLine() {
  if (!finishLine || !player) return;

  const remainingDistance = Math.max(
    0,
    CONFIG.finishDistance - distance
  );

  finishLine.position.set(
    0,
    0,
    player.position.z - remainingDistance * CONFIG.worldScale
  );
}

/* =========================================
   OBSTÁCULOS
========================================= */

function createObstacles() {
  clearGroup(obstacleGroup);
  obstacles = [];

  for (let i = 0; i < CONFIG.obstacleCount; i++) {
    const obstacle = createTrafficCar();

    obstacle.position.set(
      randomLane(),
      0.1,
      -45 - i * 42
    );

    obstacleGroup.add(obstacle);
    obstacles.push(obstacle);
  }
}

function randomLane() {
  const lanes = [-5.2, 0, 5.2];

  return lanes[Math.floor(Math.random() * lanes.length)];
}

/* =========================================
   CARROS DO TRÂNSITO
========================================= */

function createTrafficCar() {
  const colors = [
    0xf0f0f0,
    0x1b2735,
    0xd4a42d,
    0x2772a8,
    0x7b3138
  ];

  const group = new THREE.Group();

  const color = colors[
    Math.floor(Math.random() * colors.length)
  ];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.7, 3.8),
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.4,
      roughness: 0.4
    })
  );

  body.position.y = 0.75;
  group.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.65, 1.7),
    materials.glass
  );

  cabin.position.set(0, 1.35, 0.1);
  group.add(cabin);

  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.2, 1.2]) {
      const wheel = createWheel();

      wheel.scale.setScalar(0.85);
      wheel.position.set(x, 0.43, z);

      group.add(wheel);
    }
  }

  return group;
}

/* =========================================
   INICIAR CORRIDA
========================================= */

function startRace() {
  selectedCar = elements.carSelect?.value || "red";
  selectedTrack = elements.trackSelect?.value || "coast";
  selectedCamera = elements.cameraSelect?.value || "third";

  if (!TRACK_OPTIONS[selectedTrack]) {
    selectedTrack = "coast";
  }

  if (!CAR_OPTIONS[selectedCar]) {
    selectedCar = "red";
  }

  buildTrack(selectedTrack);

  const carData = CAR_OPTIONS[selectedCar];

  if (player) {
    scene.remove(player);
  }

  player = createPlayerCar(carData.color);
  player.position.set(0, 0.15, 4);

  scene.add(player);

  createObstacles();
  createFinishLine();

  resetGame();

  gameRunning = true;
  gamePaused = false;
  raceFinished = false;

  resetKeys();

  elements.menu?.classList.add("hidden");
  elements.hud?.classList.remove("hidden");
  elements.pauseScreen?.classList.add("hidden");
  elements.finishScreen?.classList.add("hidden");

  if (elements.statusLabel) {
    elements.statusLabel.textContent = "EM CORRIDA";
  }

  showMessage("PREPARE-SE!");

  clock.getDelta();
  updateCamera(0);
}

/* =========================================
   REINICIAR ESTADO
========================================= */

function resetGame() {
  playerSpeed = 0;
  playerX = 0;
  distance = 0;
  raceTime = 0;

  nitroEnergy = 100;
  nitroActive = false;

  cameraShake = 0;

  player.position.set(0, 0.15, 4);
  player.rotation.set(0, 0, 0);

  obstacles.forEach((obstacle, index) => {
    obstacle.position.x = randomLane();
    obstacle.position.z = -45 - index * 42;
  });

  roadMarks.forEach((mark, index) => {
    mark.position.z = -index * 18;
  });

  roadsideObjects.forEach((object, index) => {
    object.position.z = -Math.floor(index / 2) * 30 - 10;
  });

  updateFinishLine();
  updateHUD();
}

/* =========================================
   CONTROLES
========================================= */

function resetKeys() {
  keys.left = false;
  keys.right = false;
  keys.accelerate = false;
  keys.brake = false;
  keys.nitro = false;
}

function handlePlayerControls(delta) {
  const carData = CAR_OPTIONS[selectedCar];

  // Aceleração turbo: sem limite máximo.
  if (keys.accelerate) {
    playerSpeed += carData.acceleration * delta;
  } else {
    playerSpeed -= CONFIG.friction * delta;
  }

  // Freio.
  if (keys.brake) {
    playerSpeed -= CONFIG.braking * delta;
  }

  // Nitro.
  nitroActive =
    keys.nitro &&
    nitroEnergy > 0 &&
    playerSpeed > 0;

  if (nitroActive) {
    playerSpeed += CONFIG.nitroAcceleration * delta;
    nitroEnergy -= CONFIG.nitroDrain * delta;
  } else {
    nitroEnergy += CONFIG.nitroRecharge * delta;
  }

  nitroEnergy = THREE.MathUtils.clamp(
    nitroEnergy,
    0,
    100
  );

  playerSpeed = Math.max(0, playerSpeed);

  // Direção.
  const steering =
    (keys.right ? 1 : 0) - (keys.left ? 1 : 0);

  const steeringPower = CONFIG.handling * delta;

  playerX += steering * steeringPower *
    (0.5 + Math.min(playerSpeed / 180, 4));

  playerX = THREE.MathUtils.clamp(playerX, -7, 7);

  player.position.x = THREE.MathUtils.lerp(
    player.position.x,
    playerX,
    Math.min(delta * 8, 1)
  );

  player.rotation.z = THREE.MathUtils.lerp(
    player.rotation.z,
    -steering * 0.13,
    Math.min(delta * 5, 1)
  );

  player.rotation.y = THREE.MathUtils.lerp(
    player.rotation.y,
    -steering * 0.08,
    Math.min(delta * 5, 1)
  );

  player.userData.wheels.forEach((wheel) => {
    wheel.rotation.x -= playerSpeed * delta * 0.08;
  });

  if (playerX <= -6.8 || playerX >= 6.8) {
    playerSpeed = Math.max(0, playerSpeed - 35 * delta);
  }
}

/* =========================================
   MOVIMENTAÇÃO DA ESTRADA
========================================= */

function updateRoad(delta) {
  const movement = playerSpeed * CONFIG.worldScale * delta;

  roadMarks.forEach((mark) => {
    mark.position.z += movement;

    if (mark.position.z > 15) {
      mark.position.z -= 720;
    }
  });

  roadsideObjects.forEach((object) => {
    object.position.z += movement;

    if (object.position.z > 20) {
      object.position.z -= 840;
    }
  });
}

/* =========================================
   MOVIMENTAÇÃO DOS OBSTÁCULOS
========================================= */

function updateObstacles(delta) {
  const movement = playerSpeed * CONFIG.worldScale * delta;

  obstacles.forEach((obstacle) => {
    const previousZ = obstacle.position.z;

    obstacle.position.z += movement;

    checkCollision(obstacle, previousZ);

    if (obstacle.position.z > 12) {
      obstacle.position.z = -430 - Math.random() * 180;
      obstacle.position.x = randomLane();
    }
  });
}

/* =========================================
   COLISÕES
========================================= */

function checkCollision(obstacle, previousZ) {
  const playerZ = player.position.z;

  const crossedPlayer =
    previousZ <= playerZ + 2.4 &&
    obstacle.position.z >= playerZ - 2.4;

  const closeX = Math.abs(
    obstacle.position.x - player.position.x
  ) < 1.8;

  const closeZ = Math.abs(
    obstacle.position.z - playerZ
  ) < 2.4;

  if ((crossedPlayer || closeZ) && closeX) {
    playerSpeed *= 0.45;
    cameraShake = 0.35;

    obstacle.position.z = -450 - Math.random() * 100;
    obstacle.position.x = randomLane();

    showMessage("COLISÃO!");

    if (elements.statusLabel) {
      elements.statusLabel.textContent = "COLISÃO";
    }
  }
}

/* =========================================
   CÂMERAS
========================================= */

function updateCamera(delta) {
  if (!player) return;

  const targetPosition = new THREE.Vector3();

  if (selectedCamera === "hood") {
    targetPosition.set(
      player.position.x,
      1.65,
      player.position.z - 1.4
    );

    camera.position.lerp(
      targetPosition,
      1 - Math.exp(-10 * Math.max(delta, 0.016))
    );

    camera.lookAt(
      player.position.x,
      1.3,
      player.position.z - 45
    );
  } else {
    targetPosition.set(
      player.position.x * 0.65,
      5.1,
      player.position.z + 10.5
    );

    camera.position.lerp(
      targetPosition,
      1 - Math.exp(-5 * Math.max(delta, 0.016))
    );

    camera.lookAt(
      player.position.x * 0.5,
      1.1,
      player.position.z - 12
    );
  }

  const speedFov = Math.min(playerSpeed / 100, 32);

  const targetFov =
    65 + speedFov + (nitroActive ? 8 : 0);

  if (Math.abs(targetFov - previousCameraFov) > 0.1) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();

    previousCameraFov = targetFov;
  }

  if (cameraShake > 0) {
    camera.position.x +=
      (Math.random() - 0.5) * cameraShake;

    camera.position.y +=
      (Math.random() - 0.5) * cameraShake;

    cameraShake = Math.max(0, cameraShake - delta);
  }
}

function toggleCamera() {
  selectedCamera =
    selectedCamera === "third" ? "hood" : "third";

  if (elements.cameraSelect) {
    elements.cameraSelect.value = selectedCamera;
  }

  showMessage(
    selectedCamera === "hood"
      ? "CÂMERA DO CAPÔ"
      : "CÂMERA TRASEIRA"
  );
}

/* =========================================
   HUD
========================================= */

function updateHUD() {
  if (elements.speedValue) {
    elements.speedValue.textContent =
      Math.floor(playerSpeed).toLocaleString("pt-BR");
  }

  if (elements.speedBar) {
    const visualSpeed = Math.min(
      (playerSpeed / 2000) * 100,
      100
    );

    elements.speedBar.style.width = `${visualSpeed}%`;
  }

  if (elements.distanceValue) {
    elements.distanceValue.textContent =
      `${Math.floor(distance).toLocaleString("pt-BR")} m`;
  }

  if (elements.timerValue) {
    elements.timerValue.textContent =
      formatTime(raceTime);
  }

  if (elements.statusLabel && gameRunning) {
    if (nitroActive) {
      elements.statusLabel.textContent = "NITRO ATIVADO";
    } else if (playerSpeed > 1200) {
      elements.statusLabel.textContent = "VELOCIDADE EXTREMA";
    } else {
      elements.statusLabel.textContent = "EM CORRIDA";
    }
  }

  updateNitroDisplay();
}

function updateNitroDisplay() {
  let nitroBar = $("nitroBar");

  if (!nitroBar && elements.hud) {
    const container = document.createElement("div");

    container.id = "nitroContainer";

    Object.assign(container.style, {
      position: "absolute",
      left: "50%",
      bottom: "105px",
      transform: "translateX(-50%)",
      width: "min(240px, 55vw)",
      padding: "8px 12px",
      background: "rgba(0,0,0,0.65)",
      border: "1px solid rgba(255,255,255,0.25)",
      borderRadius: "8px",
      color: "white",
      fontFamily: "Arial, sans-serif",
      fontSize: "11px",
      fontWeight: "bold",
      letterSpacing: "2px",
      textAlign: "center",
      pointerEvents: "none",
      zIndex: "8"
    });

    container.innerHTML = `
      <div style="margin-bottom:6px;">NITRO · SHIFT</div>
      <div style="
        height:7px;
        background:rgba(255,255,255,0.15);
        border-radius:10px;
        overflow:hidden;
      ">
        <div id="nitroBar" style="
          width:100%;
          height:100%;
          background:linear-gradient(90deg,#087bdb,#48d9ff);
          transition:width 0.1s;
        "></div>
      </div>
    `;

    elements.hud.appendChild(container);
    nitroBar = $("nitroBar");
  }

  if (nitroBar) {
    nitroBar.style.width = `${nitroEnergy}%`;

    nitroBar.style.background = nitroActive
      ? "linear-gradient(90deg,#00aaff,#ffffff)"
      : "linear-gradient(90deg,#087bdb,#48d9ff)";
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds % 1) * 100);

  return (
    `${String(minutes).padStart(2, "0")}:` +
    `${String(remainingSeconds).padStart(2, "0")}.` +
    `${String(centiseconds).padStart(2, "0")}`
  );
}

/* =========================================
   MENSAGENS
========================================= */

function showMessage(message) {
  if (!elements.message) return;

  elements.message.textContent = message;
  elements.message.classList.remove("hidden");

  clearTimeout(messageTimeout);

  messageTimeout = setTimeout(() => {
    elements.message?.classList.add("hidden");
  }, 1500);
}

/* =========================================
   PAUSA
========================================= */

function togglePause() {
  if (!gameRunning || raceFinished) return;

  gamePaused = !gamePaused;

  if (gamePaused) {
    resetKeys();

    elements.pauseScreen?.classList.remove("hidden");

    if (elements.statusLabel) {
      elements.statusLabel.textContent = "PAUSADO";
    }
  } else {
    elements.pauseScreen?.classList.add("hidden");

    if (elements.statusLabel) {
      elements.statusLabel.textContent = "EM CORRIDA";
    }

    clock.getDelta();
  }
}

/* =========================================
   FINALIZAR CORRIDA
========================================= */

function finishRace() {
  gameRunning = false;
  raceFinished = true;
  playerSpeed = 0;
  nitroActive = false;

  if (elements.finishTitle) {
    elements.finishTitle.textContent =
      "CORRIDA CONCLUÍDA!";
  }

  if (elements.finishText) {
    elements.finishText.textContent =
      `Você completou ${CONFIG.finishDistance.toLocaleString("pt-BR")} metros.`;
  }

  if (elements.finishTime) {
    elements.finishTime.textContent =
      formatTime(raceTime);
  }

  elements.finishScreen?.classList.remove("hidden");
  elements.hud?.classList.add("hidden");

  updateSpeedEffects();
}

/* =========================================
   VOLTAR AO MENU
========================================= */

function returnToMenu() {
  gameRunning = false;
  gamePaused = false;
  raceFinished = false;

  playerSpeed = 0;
  nitroActive = false;

  resetKeys();

  elements.menu?.classList.remove("hidden");
  elements.hud?.classList.add("hidden");
  elements.pauseScreen?.classList.add("hidden");
  elements.finishScreen?.classList.add("hidden");

  if (elements.statusLabel) {
    elements.statusLabel.textContent = "AGUARDANDO";
  }

  updateSpeedEffects();
}

/* =========================================
   ATUALIZAÇÃO DA CORRIDA
========================================= */

function updateGame(delta) {
  if (!gameRunning || gamePaused || raceFinished) {
    return;
  }

  raceTime += delta;

  handlePlayerControls(delta);
  updateRoad(delta);
  updateObstacles(delta);
  updateCamera(delta);

  distance += (playerSpeed / 3.6) * delta;

  updateFinishLine();
  updateHUD();
  updateSpeedEffects();

  if (distance >= CONFIG.finishDistance) {
    distance = CONFIG.finishDistance;
    updateFinishLine();
    finishRace();
  }
}

/* =========================================
   LOOP PRINCIPAL
========================================= */

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  if (!gamePaused) {
    updateGame(delta);
  }

  renderer.render(scene, camera);
}

/* =========================================
   EVENTOS DE TECLADO
========================================= */

function setupEvents() {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (
      [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        " "
      ].includes(key)
    ) {
      event.preventDefault();
    }

    if (key === "arrowleft" || key === "a") {
      keys.left = true;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = true;
    }

    if (key === "arrowup" || key === "w") {
      keys.accelerate = true;
    }

    if (key === "arrowdown" || key === "s") {
      keys.brake = true;
    }

    if (key === "shift") {
      keys.nitro = true;
    }

    if (key === "escape") {
      togglePause();
    }

    if (key === "c" && gameRunning && !gamePaused) {
      toggleCamera();
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = false;
    }

    if (key === "arrowup" || key === "w") {
      keys.accelerate = false;
    }

    if (key === "arrowdown" || key === "s") {
      keys.brake = false;
    }

    if (key === "shift") {
      keys.nitro = false;
    }
  });

  window.addEventListener("blur", resetKeys);

  elements.playButton?.addEventListener("click", startRace);

  elements.pauseButton?.addEventListener("click", togglePause);
  elements.resumeButton?.addEventListener("click", togglePause);
  elements.quitButton?.addEventListener("click", returnToMenu);

  elements.retryButton?.addEventListener("click", startRace);
  elements.menuButton?.addEventListener("click", returnToMenu);

  elements.cameraSelect?.addEventListener("change", () => {
    selectedCamera = elements.cameraSelect.value;
  });

  setupTouchButton(elements.leftButton, "left");
  setupTouchButton(elements.rightButton, "right");
  setupTouchButton(elements.brakeButton, "brake");
  setupTouchButton(elements.accelerateButton, "accelerate");

  window.addEventListener("resize", onResize);
}

/* =========================================
   CONTROLES PARA CELULAR
========================================= */

function setupTouchButton(button, control) {
  if (!button) return;

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();

    keys[control] = true;

    button.setPointerCapture?.(event.pointerId);
  });

  const release = (event) => {
    event.preventDefault();
    keys[control] = false;
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);

  button.addEventListener("lostpointercapture", () => {
    keys[control] = false;
  });
}

/* =========================================
   REDIMENSIONAMENTO
========================================= */

function onResize() {
  if (!camera || !renderer) return;

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, CONFIG.pixelRatio)
  );
}

/* =========================================
   INICIAR APLICAÇÃO
========================================= */

try {
  initialize();
} catch (error) {
  console.error("Erro ao iniciar o jogo:", error);

  elements.loading?.classList.add("hidden");
  elements.error?.classList.remove("hidden");

  if (elements.errorMessage) {
    elements.errorMessage.textContent =
      "Não foi possível carregar o jogo. Verifique sua conexão e tente novamente.";
  }
}
