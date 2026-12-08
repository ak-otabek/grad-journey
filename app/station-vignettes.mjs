import { VIGNETTE_ORIGIN } from './station-cameras.mjs';
import { english } from './i18n.mjs';

const ease = (progress, start, end) => {
  const t = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

// The panels illustrate organizer tasks. The HTML station guide is the source
// for instructions and actions, including the accessible text tour.
export function buildStationVignettes(THREE) {
  const group = new THREE.Group();
  group.name = 'Station editorial views';
  group.position.set(...VIGNETTE_ORIGIN);
  group.visible = false;

  const metal = new THREE.MeshStandardMaterial({color: 0x111c30, metalness: .38, roughness: .52, fog: false});
  const edge = new THREE.MeshStandardMaterial({color: 0x768da8, metalness: .58, roughness: .4, fog: false});
  const glass = new THREE.MeshPhysicalMaterial({color: 0xa8bbc9, roughness: .3, metalness: .16,
    clearcoat: .85, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, fog: false});
  const charcoal = new THREE.MeshBasicMaterial({color: 0x131b2a, fog: false});
  const accent = new THREE.MeshBasicMaterial({color: 0xa8cafa, toneMapped: false, fog: false});
  const ice = new THREE.MeshBasicMaterial({color: 0xcfddff, toneMapped: false, fog: false});
  const quiet = new THREE.MeshBasicMaterial({color: 0x617b9b, fog: false});
  const black = new THREE.MeshBasicMaterial({color: 0x070b17, fog: false});

  function box(parent, name, dimensions, position, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), material);
    mesh.name = name;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  function stroke(parent, start, end, material, width = .017, z = .115) {
    const dx = end[0] - start[0], dy = end[1] - start[1];
    const mesh = box(parent, 'Inlay', [Math.hypot(dx, dy), width, width],
      [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, z], material);
    mesh.rotation.z = Math.atan2(dy, dx);
  }

  function ring(parent, x, y, z, radius, material, width = .012) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(radius - width, radius, 48), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function panel(parent, name, width, height, position, rotation = 0) {
    const slab = new THREE.Group();
    slab.name = name;
    slab.position.set(...position);
    slab.rotation.y = rotation;
    box(slab, 'Machined graphite back', [width, height, .09], [0,0,0], metal);
    box(slab, 'Frosted face', [width - .024, height - .024, .024], [0,0,.056], glass);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, .096)),
      new THREE.LineBasicMaterial({color: 0x94abc8, transparent: true, opacity: .62, fog: false}));
    slab.add(outline);
    parent.add(slab);
    return slab;
  }

  function typeSurface(parent, width, height, position) {
    if (!globalThis.document?.createElement) return () => {};
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = Math.round(768 * height / width);
    const ctx = canvas.getContext('2d');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
      map, transparent: true, depthWrite: false, toneMapped: false, fog: false}));
    mesh.position.set(...position);
    parent.add(mesh);
    return (lines, language) => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = language === 'ar' ? 'rtl' : 'ltr';
      for (const [index, {text, color, size, weight = 500}] of lines.entries()) {
        ctx.fillStyle = color;
        ctx.font = `${weight} ${size}px Tajawal, Arial, sans-serif`;
        ctx.fillText(text, canvas.width / 2, canvas.height * (index + .50) / lines.length, canvas.width - 26);
      }
      map.needsUpdate = true;
    };
  }

  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(27,17), new THREE.ShaderMaterial({
    vertexShader: `varying vec2 viewUv; void main(){viewUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 viewUv;
      void main(){
        float light = exp(-length((viewUv-vec2(.49,.49))*vec2(5.,6.))*2.1);
        float grain = (fract(sin(dot(floor(viewUv*720.),vec2(12.9898,78.233))) * 43758.5453)-.5)*.012;
        gl_FragColor=vec4(mix(vec3(.011,.020,.045),vec3(.13,.20,.34),light)+grain,1.);
      }`, fog: false,
  }));
  backdrop.name = 'Graphite studio background';
  backdrop.position.set(0, 3.2, -7);
  group.add(backdrop);

  const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.56,1.60,.22,80), metal);
  podium.position.set(0,.07,0);
  podium.name = 'Graphite display plinth';
  group.add(podium);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.55,1.56,.018,80), edge);
  lip.position.y = .187;
  group.add(lip);
  box(group, 'Studio floor', [32,.06,26], [0,-.27,0], charcoal);

  const art = new Map();
  function set(name) {
    const composition = new THREE.Group();
    composition.name = name;
    composition.visible = false;
    art.set(name, composition);
    group.add(composition);
    return composition;
  }
  const primary = (text, size = 104) => ({text, color:'#f8f9fd', size, weight:700});
  const secondary = (text, size = 60) => ({text, color:'#a8cafa', size});
  const localized = (language, ar, en) => language === 'ar' ? ar : en;

  const status = set('status');
  const statusBack = panel(status, 'Attendance review cover', 1.85,1.88,[.25,1.44,-.23],.13);
  statusBack.rotation.z = .07;
  const statusFace = panel(status, 'Graduate profile review', 2.35,1.77,[-.12,1.45,.03],.15);
  ring(statusFace,0,.39,.12,.245,accent,.018);
  const reviewArc = new THREE.Mesh(new THREE.RingGeometry(.271,.287,32,1,0,Math.PI*.74),accent);
  reviewArc.name = 'Profile review progress arc';
  reviewArc.position.set(0,.39,.123);
  statusFace.add(reviewArc);
  ring(statusFace,0,.44,.12,.076,accent,.016);
  stroke(statusFace,[-.105,.295],[.105,.295],accent);
  stroke(statusFace,[-.105,.295],[-.067,.35],accent);
  stroke(statusFace,[.067,.35],[.105,.295],accent);
  const profileType = typeSurface(statusFace,1.93,.59,[0,-.27,.119]);
  status.userData.update = (data, language) => profileType([
    secondary(localized(language,'مراجعة ملف الخريج','GRADUATE PROFILE REVIEW'),54),
    primary(data.graduate ?? '',111),
  ],language);
  status.userData.sample = progress => {
    const open = ease(progress,.06,.72);
    statusBack.position.x = .04 + .34 * open;
    statusBack.rotation.z = -.09 + .20 * open;
    statusFace.rotation.y = .35 - .34 * open;
    reviewArc.rotation.z = .56 + progress * 4.3;
  };

  const schedule = set('schedule');
  const scheduleFace = panel(schedule, 'Appointment planner', 2.56,1.92,[.07,1.43,.01],-.23);
  for (const x of [-.69,.69]) box(scheduleFace,'Calendar binding',[.11,.23,.18],[x,.91,.055],edge);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .277;
    ring(scheduleFace,x,.37,.118,.057,quiet,.012);
    ring(scheduleFace,x,.14,.118,.057,quiet,.012);
  }
  const selection = new THREE.Group();
  selection.name = 'Appointment selection';
  selection.position.set(0,.14,.122);
  scheduleFace.add(selection);
  ring(selection,0,0,0,.085,ice,.012);
  box(selection,'Selected date center',[.053,.053,.014],[0,0,.002],ice);
  const scheduleType = typeSurface(scheduleFace,2.23,.69,[0,-.43,.129]);
  schedule.userData.update = (data,language) => {
    const date = data.date ? new Date(`${data.date}T12:00:00+03:00`) : null;
    selection.visible = Number.isFinite(date?.getTime());
    if (selection.visible) selection.position.x = (date.getUTCDay() - 3) * .277;
    const format = {weekday:'short', day:'numeric', month:'short', timeZone:'Asia/Riyadh', calendar:'gregory'};
    const day = selection.visible ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-GB',format).format(date) : '';
    scheduleType([primary(day,106),secondary(language === 'ar' ? data.room ?? '' : english(data.room),58)],language);
  };
  schedule.userData.sample = progress => {
    const open = ease(progress,.04,.57);
    scheduleFace.rotation.x = .26 * (1 - open) - .048 * ease(progress,.56,.95);
    scheduleFace.rotation.y = -.38 + .24 * open;
    selection.scale.setScalar(.35 + .65 * ease(progress,.13,.52) + .13 * ease(progress,.54,.88));
  };

  const invitations = set('invitations');
  const cardColors = [0x263b55,0x263850,0x223247,0x182b43].map(color =>
    new THREE.MeshBasicMaterial({color, toneMapped:false, fog:false}));
  const tickets = [3,2,1,0].map((layer,index) => {
    const ticket = new THREE.Group();
    ticket.name = 'Digital guest pass';
    invitations.add(ticket);
    box(ticket,'Opaque ticket stock',[2.11,1.12,.034],[0,0,0],cardColors[index]);
    for(const y of [.532,-.532])stroke(ticket,[-1.04,y],[1.04,y],quiet,.01,.022);
    for(const x of [-1.037,1.037])stroke(ticket,[x,-.53],[x,.53],quiet,.01,.022);
    box(ticket,'Ticket stub',[.33,1.05,.006],[.846,0,.018],cardColors[0]);
    if(layer===0){
      for (let point = 0; point < 7; point++) {
        const y = -.45 + point * .14;
        stroke(ticket,[.67,y],[.67,y+.045],ice,.011,.025);
      }
      ring(ticket,.85,0,.025,.09,ice,.012);
      for(const x of [-.57,-.41,-.25])stroke(ticket,[x,-.35],[x+.07,-.35],accent,.013,.024);
    }
    ticket.position.z=-layer*.15;
    return ticket;
  });
  const invitationType = typeSurface(tickets.at(-1),1.56,.61,[-.18,.06,.025]);
  invitations.userData.update = (data, language) => {
    const count = Number.isFinite(data.tickets) ? data.tickets : 0;
    tickets.forEach((ticket,index) => { ticket.visible = index >= tickets.length - Math.max(1,count); });
    invitationType([primary(localized(language,'دعوات الحفل','GUEST INVITATIONS'),86),
      secondary(count ? new Intl.NumberFormat(language).format(count)+' · '+localized(language,'التخصيص التجريبي','DEMO ALLOCATION') : '',54)],language);
  };
  invitations.userData.sample = progress => {
    const fan = ease(progress,.04,.81);
    invitations.position.set(-.16,1.36,.05);
    invitations.rotation.y = .25 - .19 * ease(progress,.22,.97);
    for (const [index,ticket] of tickets.entries()) {
      const layer = 3 - index;
      ticket.position.x = layer * (.09 + .13 * fan);
      ticket.position.y = layer * (.034 + .071 * fan);
      ticket.rotation.z = -.105 + layer * (.036 + .061 * fan);
    }
  };

  const buses = set('buses');
  const bus = new THREE.Group();
  bus.name = 'Schematic shuttle';
  bus.rotation.y = -.105;
  buses.add(bus);
  const bodyPaint = new THREE.MeshStandardMaterial({color:0x29445e,emissive:0x263f57,emissiveIntensity:.30,
    metalness:.21,roughness:.37,fog:false});
  const trim = new THREE.MeshBasicMaterial({color:0x91a7bb,fog:false});
  const lamp = new THREE.MeshBasicMaterial({color:0xecf0ed,toneMapped:false,fog:false});
  const glazing = new THREE.ShaderMaterial({side:THREE.DoubleSide,
    vertexShader:`varying vec2 paneUv; void main(){paneUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 paneUv; void main(){
      float horizon = smoothstep(.1, .69, paneUv.y);
      float sky = exp(-pow((paneUv.y + paneUv.x*.15 - .66) * 5., 2.));
      vec3 dark = vec3(.028,.060,.093);
      vec3 reflection = dark + vec3(.17,.24,.31)*sky*.62 + horizon*vec3(.026,.047,.067);
      gl_FragColor=vec4(reflection,1.);
    }`, fog:false});
  function windowPane(name, corners) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(corners.flat(),3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    geometry.setIndex([0,1,2,0,2,3]);
    const pane=new THREE.Mesh(geometry,glazing);
    pane.name=name;
    bus.add(pane);
  }
  // The side profile includes open wheel wells. The windshield follows the
  // raked nose and the passenger glass sits in the body's window recess.
  const coach = new THREE.Shape();
  const axleCenters = [-.83,.87];
  coach.moveTo(-1.45,.093);
  for(const axle of axleCenters){
    coach.lineTo(axle-.18,.093);
    coach.lineTo(axle-.18,.145);
    coach.absarc(axle,.145,.18,Math.PI,0,true);
    coach.lineTo(axle+.18,.093);
  }
  coach.lineTo(1.37,.093);
  coach.quadraticCurveTo(1.48,.13,1.48,.29);
  coach.lineTo(1.45,.72);
  coach.quadraticCurveTo(1.45,.84,1.27,.86);
  coach.lineTo(-1.11,.86);
  coach.quadraticCurveTo(-1.29,.86,-1.36,.75);
  coach.lineTo(-1.48,.42);
  coach.quadraticCurveTo(-1.51,.36,-1.51,.18);
  coach.quadraticCurveTo(-1.51,.093,-1.45,.093);
  coach.closePath();
  const coachShell = new THREE.Mesh(new THREE.ExtrudeGeometry(coach,{depth:.686,steps:1,bevelEnabled:true,
    bevelSize:.016,bevelThickness:.026,bevelSegments:3,curveSegments:18}),bodyPaint);
  coachShell.name='Rounded coach shell';
  coachShell.position.z=-.343;
  bus.add(coachShell);
  for(const side of [-1,1]){
    const z = side * .373;
    const windowPairs = [[-1.35,-1.04],[-.98,-.67],[-.635,-.29],[-.255,.09],[.125,.475],[.51,.855],[.89,1.28]];
    for(const [index,[start,end]] of windowPairs.entries()){
      const front=index===0;
      const top=front?.716:.741;
      const bottom=front?.385:.453;
      windowPane(front?'Passenger door glazing':'Passenger side glazing',[
        [start-(front?.076:0),bottom,z],[end,bottom,z],[end,top,z],[start,top,z]
      ]);
    }
    box(bus,'Glazing sill',[2.71,.017,.006],[-.025,.432,z],trim);
    box(bus,'Luggage bay seam',[2.6,.010,.007],[.04,.342,z],quiet);
    for (const x of [-.38,.13,.63]) box(bus,'Luggage bay latch',[.07,.015,.009],[x,.326,z],black);
    box(bus,'Entry door seam',[.009,.31,.008],[-1.022,.31,z],black);
    box(bus,'Wing mirror',[.085,.12,.041],[-1.33,.495,side*.434],metal);
    box(bus,'Mirror arm',[.024,.028,.095],[-1.293,.485,side*.395],black);
    box(bus,'Headlamp',[.021,.046,.139],[-1.508,.24,side*.245],lamp);
  }
  windowPane('Raked wraparound windshield',[
    [-1.507,.427,-.318],[-1.507,.427,.318],[-1.390,.745,.292],[-1.390,.745,-.292]
  ]);
  box(bus,'Bumper',[.051,.05,.627],[-1.51,.154,0],black);
  box(bus,'Front grille',[.027,.071,.293],[-1.514,.247,0],black);
  box(bus,'Wing badge',[.026,.028,.075],[-1.514,.328,0],trim);
  box(bus,'Roof air conditioning',[.56,.041,.47],[.16,.895,0],bodyPaint);
  const tyreMaterial=new THREE.MeshStandardMaterial({color:0x0b1014,roughness:.95,fog:false});
  const wheels = [];
  for (const x of axleCenters) for (const z of [-.32,.32]) {
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.145,.145,.107,40).rotateX(Math.PI/2),tyreMaterial);
    tyre.position.set(x,.145,z);
    bus.add(tyre);
    const side=Math.sign(z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.091,.091,.008,36).rotateX(Math.PI/2),trim);
    rim.position.z=side*.055;
    tyre.add(rim);
    for(let lug=0;lug<5;lug++){
      const angle=lug*Math.PI*2/5;
      box(tyre,'Wheel lug',[.019,.019,.01],[Math.cos(angle)*.052,Math.sin(angle)*.052,side*.06],quiet);
    }
    wheels.push(tyre);
  }
  const stop = panel(buses,'Schematic boarding sign',1.97,.51,[.43,1.51,-.67],-.20);
  for (const x of [-.21,1.04]) box(buses,'Boarding sign support',[.036,1.096,.036],[x,.744,-.67],edge);
  const busType = typeSurface(stop,1.89,.46,[0,-.005,.105]);
  buses.userData.update = (data,language) => busType([
    secondary(localized(language,'نقطة الركوب في الدليل التجريبي','DEMO BOARDING OPTION'),55),
    primary(data.isFemale ? localized(language,'مواقف مدارس الجامعة','University Schools parking')
      : localized(language,'محطة ٣٠٣','Stop 303'),94),
  ],language);
  buses.userData.sample = progress => {
    const pullIn = ease(progress,.02,.83);
    bus.position.set(.24-.42*pullIn,.196,-.01+.044*pullIn);
    for (const wheel of wheels) wheel.rotation.z = .42 / .145 * pullIn;
  };

  let lastVignette, lastLanguage, lastData;
  function sample(view, language, progress = .5) {
    const composition = art.get(view?.vignette);
    group.visible = !!composition;
    if (lastVignette) lastVignette.visible = false;
    if (composition) {
      composition.visible = true;
      if (composition !== lastVignette || language !== lastLanguage || view.vignetteData !== lastData) {
        composition.userData.update(view.vignetteData ?? {},language);
      }
      composition.userData.sample(progress);
    }
    lastVignette = composition;
    lastLanguage = language;
    lastData = view?.vignetteData;
    return group.visible;
  }
  return {group,sample};
}
