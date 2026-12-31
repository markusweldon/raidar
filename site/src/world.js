/**
 * The Relive scene, in plain WebGL2: a dark plain of servers under one red eye.
 * Each block is a machine counted in the report. Nothing here knows about dates or text.
 */
const COLORS = { seen: 1, tried: 2, finding: 3, decoy: 3, open: 4, full: 5 };
const FOV = 0.9, MAX_STREAKS = 220;

const COMMON = `#version 300 es
precision highp float;
uniform mat4 view; uniform mat4 proj; uniform vec3 cam; uniform float now, beam, reach; uniform vec2 screen;
const vec3 BG=vec3(.026,.036,.058), RED=vec3(1.,.22,.24), AMBER=vec3(1.,.74,.2), LIME=vec3(.78,.96,.2), STEEL=vec3(.36,.45,.6);
float sweep(vec2 p){float r=length(p)/(reach*1.3),d=beam-r;return exp(-pow(d*(d>0.?5.:16.),2.))*smoothstep(1.,.45,r);}
float fog(vec3 p){return exp(-pow(distance(p,cam)/(reach*2.3+16.),2.));}`;

const BLOCK_V = `${COMMON}
layout(location=0) in vec3 pos; layout(location=1) in vec3 normal; layout(location=2) in vec4 at; layout(location=3) in vec2 state;
out vec3 P,N,L; uniform int own; flat out float S,T,Id,Own; out float H;
void main(){float age=max(now-state.y,0.), lit=step(3.5,state.x)*step(state.y,now), pop=lit*(1.+1.1*exp(-age*2.2)*sin(min(age*7.,3.14159)));
 float h=at.w*(1.+pop*.55); vec3 p=vec3(pos.x*at.z,(pos.y+.5)*h,pos.z*at.z)+vec3(at.x,0,at.y);
 P=p;N=normal;L=pos;S=now<state.y?0.:state.x;T=age;Own=gl_InstanceID==own?1.:0.;H=h;Id=float(gl_InstanceID);gl_Position=proj*view*vec4(p,1);}`;
const BLOCK_F = `${COMMON}
in vec3 P,N,L; flat in float S,T,Id,Own; in float H; out vec4 o;
float rnd(float x){return fract(sin(x*12.9898)*43758.5453);}
void main(){vec3 toEye=normalize(vec3(0,reach*.42+3.,0)-P); float d=max(dot(N,toEye),0.), s=sweep(P.xz);
 vec3 c=vec3(.062,.082,.12)+STEEL*((.17+.16*smoothstep(30.,70.,reach))*d+.55*s*(.35+d)); float rim=pow(1.-abs(dot(N,normalize(cam-P))),3.); c+=STEEL*rim*.16;
 float side=1.-step(.5,abs(N.y)), near=smoothstep(26.,5.,distance(P,cam));
 float rows=P.y*7., slot=smoothstep(.0,.12,fract(rows))*smoothstep(1.,.88,fract(rows)); c*=mix(1.,.55+.6*slot,side*near);
 float face=abs(N.x)>.5?L.z:L.x; vec2 led=vec2(face*9.+.5,rows); float on=step(.35,rnd(floor(rows)+Id*7.+floor(now*(1.+3.*rnd(Id+floor(rows))))));
 float dot_=smoothstep(.34,.1,length((fract(led)-.5)*vec2(1.,1.4)))*step(2.9,abs(floor(led.x)))*side*near*on;
 vec3 lamp=vec3(.35,.75,1.); vec3 glow=vec3(0);
 if(S>4.5){glow=RED*1.05;lamp=RED;}else if(S>3.5){glow=RED*.62;lamp=RED;}else if(S>2.5){glow=AMBER*.5;lamp=AMBER;}
 else if(S>1.5){glow=AMBER*(1.1*exp(-T*3.2)+.035);}else if(S>.5){glow=STEEL*(.5*exp(-T*1.6)+.11);}
 c+=glow*(.4+.6*max(N.y,0.)+.35*P.y/max(H,.1))+lamp*dot_*.9;
 if(Own>.5&&S<3.5){c+=LIME*(.14+.5*max(N.y,0.)+.5*rim);c+=LIME*dot_;}
 if(Own>.5&&S>3.5)c+=vec3(1.,.72,.68)*(.42+.18*sin(now*4.));
 if(S>3.5)c+=vec3(1.,.8,.7)*exp(-T*4.)*.9;
 o=vec4(mix(BG,c,fog(P)),1);}`;
const FLOOR_V = `${COMMON}
out vec2 G; void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;G=q*(reach*3.+30.);gl_Position=proj*view*vec4(G.x,0,G.y,1);}`;
const FLOOR_F = `${COMMON}
in vec2 G; out vec4 o; float line(float x,float w){float f=fwidth(x);return 1.-smoothstep(w,w+f*1.5,abs(fract(x-.5)-.5));}
void main(){float r=length(G),s=sweep(G); float ring=line(r/(reach*.25),.004)*step(r,reach*1.3), grid=max(line(G.x*.25,.006),line(G.y*.25,.006));
 vec3 c=BG+STEEL*(grid*.05+ring*.16+grid*s*.3)+RED*s*.07+RED*.2*exp(-r/(reach*.2));
 o=vec4(mix(BG,c,fog(vec3(G.x,0,G.y))),1);}`;
/* soft lights: glows on lit blocks, and the eye itself */
const GLOW_V = `${COMMON}
layout(location=2) in vec4 at; layout(location=3) in vec2 state; uniform float eye,mood; out vec2 Q; flat out vec4 C; flat out float E;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float age=max(now-state.y,0.); vec3 p; float size;
 if(eye>.5){p=vec3(0,reach*.42+3.,0);size=reach*.2+1.6;C=vec4(mix(RED,LIME,mood),1);}
 else{p=vec3(at.x,at.w*1.1,at.y);float f=exp(-age*2.2);size=at.z*(2.+2.2*f);C=vec4(state.x>3.5?RED:AMBER,state.x>2.5?.16+.5*f:0.);if(state.x>1.5&&state.x<2.5){C=vec4(AMBER,.4*exp(-age*3.2));size=at.z*2.6;};if(C.a<.01||now<state.y)size=0.;C.a*=fog(p);}
 vec4 v=view*vec4(p,1);v.xy+=q*size;Q=q;E=eye;gl_Position=proj*v;}`;
const GLOW_F = `${COMMON}
in vec2 Q; flat in vec4 C; flat in float E; uniform float fire,mood; out vec4 o;
void main(){float r=length(Q); if(r>1.)discard; if(E<.5){o=vec4(C.rgb*C.a*pow(1.-r,2.4),0);return;}
 float a=atan(Q.y,Q.x), core=smoothstep(.15,.11,r), lens=smoothstep(.02,.0,abs(r-.2)), rim=smoothstep(.012,.0,abs(r-.4));
 float blades=smoothstep(.04,.12,abs(fract((a+now*.12)*.95493+r*1.6)-.5))*smoothstep(.22,.25,r)*smoothstep(.38,.35,r);
 vec3 c=C.rgb*(core*(1.1+.7*fire)+lens*.5+rim*.75+blades*(.1+.16*fire)+(.45+.4*fire)*pow(1.-r,3.)); c+=mix(vec3(1.,.8,.75),vec3(1.),mood)*smoothstep(.08,.0,r); o=vec4(c*(.94+.06*sin(now*2.)),0);}`;
/* the agents: streaks that arc from the eye to a machine */
const STREAK_V = `${COMMON}
layout(location=2) in vec4 to; layout(location=3) in vec2 info; out float U,V; flat out float K;
float b0(){return length(vec3(to.x,to.y-reach*.42-3.,to.z));}
vec3 path(float t){vec3 a=vec3(0,reach*.42+3.,0),b=vec3(to.x,to.y,to.z),m=mix(a,b,.45)+vec3(0,reach*.18+1.,0);return mix(mix(a,m,t),mix(m,b,t),t);}
void main(){float u=float(gl_VertexID>>1)/20.,side=float(gl_VertexID&1)*2.-1.,age=(now-to.w)/info.y,head=age*1.35,t=clamp(head-.35*(1.-u),0.,1.);
 vec4 p=proj*view*vec4(path(t),1),q=proj*view*vec4(path(min(t+.01,1.01)),1);vec2 d=normalize((q.xy/q.w-p.xy/p.w)*screen+vec2(1e-5));
 p.xy+=vec2(-d.y,d.x)/screen*side*(.5+.9*u)*p.w*1.3;V=t*b0()*1.6;U=(age<0.||age>1.)?0.:u*u*smoothstep(1.,.8,age);K=info.x;if(p.w<.2)U=0.;gl_Position=p;}`;
const STREAK_F = `${COMMON}
in float U,V; flat in float K; out vec4 o; void main(){o=vec4((K>.5?RED:mix(STEEL*1.4,AMBER,.35))*U*.8*smoothstep(.62,.45,abs(fract(V)-.5)*2.),0);}`;

const CUBE = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]].flatMap((n) => {
  const u = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]], v = n[1] ? [0, 0, -n[1]] : [0, 1, 0];
  return [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) / 2).concat(n));
});

/** Where every machine stands: small groups in blocks near the middle, big ones in a wide field round them. */
function place(groups) {
  const small = groups.map((g, i) => [g, i]).filter(([g]) => g.count <= 400), size = (g) => (groups.every((x) => x.count === 1) ? 2.6 : g.count <= 12 ? 1.5 : 0.95);
  const side = (g) => Math.ceil(Math.sqrt(g.count)) * size(g) * 1.75, all = small.reduce((n, [g]) => n + side(g) + 3, 0);
  const ring = small.length > 1 ? Math.max(all / (Math.PI * 2), Math.max(...small.map(([g]) => side(g))) * 0.62 + 1.5) : 0;
  const spots = [], centers = [];
  let turn = -Math.PI / 2;
  for (const [g, i] of small) {
    const share = ((side(g) + 3) / all) * Math.PI * 2, a = turn + share / 2, cols = Math.ceil(Math.sqrt(g.count)), gap = size(g) * 1.75;
    turn += share;
    centers[i] = [Math.cos(a) * ring, Math.sin(a) * ring, side(g) / 2 + 1];
    for (let k = 0; k < g.count; k++) spots.push({ group: i, x: centers[i][0] + ((k % cols) - (cols - 1) / 2) * gap, z: centers[i][1] + (Math.floor(k / cols) - (Math.ceil(g.count / cols) - 1) / 2) * gap, w: size(g), h: size(g) * (1.25 + ((k * 7919) % 13) / 26) });
  }
  let inner = small.length ? Math.max(...centers.filter(Boolean).map(([x, z, r]) => Math.hypot(x, z) + r * 1.35)) + 1 : 3, reach = Math.max(inner, 8);
  groups.forEach((g, i) => {
    if (g.count <= 400) return;
    const step = g.count > 4000 ? 0.62 : 0.95, w = step * 0.62;
    for (let k = 0; k < g.count; k++) {
      const r = Math.sqrt(inner * inner + (k * step * step) / 0.8), a = k * 2.399963;
      spots.push({ group: i, x: Math.cos(a) * r, z: Math.sin(a) * r, w, h: w * (0.7 + ((k * 7919) % 17) / 14) });
      reach = r;
    }
    centers[i] = [0, 0, reach];
    inner = reach + 1.5;
  });
  return { spots, centers, reach };
}

const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d], norm = (a) => a.map((x) => x / Math.hypot(...a));

/** A fixed scattered order. The reports give totals, not the order, and the page says so. */
export function shuffle(count) {
  const order = [...Array(count).keys()];
  let seed = 11;
  for (let i = count - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

/** Returns null where WebGL2 isn't available; the story still works without it. */
export function world(canvas, groups, calm, mark) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const { spots, centers, reach } = place(groups), eyeAt = [0, reach * 0.42 + 3, 0];
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const names = {};
    for (const n of ['view', 'proj', 'cam', 'now', 'beam', 'reach', 'screen', 'eye', 'own', 'mood', 'fire']) names[n] = gl.getUniformLocation(p, n);
    return { p, names };
  };
  const blocks = program(BLOCK_V, BLOCK_F), floor = program(FLOOR_V, FLOOR_F), glow = program(GLOW_V, GLOW_F), streak = program(STREAK_V, STREAK_F);
  const buffer = (data, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b; };
  const attribute = (b, i, n, stride, offset, each) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4); gl.vertexAttribDivisor(i, each); };
  const vao = (set) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); set(); gl.bindVertexArray(null); return v; };
  const state = new Float32Array(spots.length * 2).fill(0), runs = new Float32Array(MAX_STREAKS * 6).fill(-99);
  const cubeB = buffer(new Float32Array(CUBE)), atB = buffer(new Float32Array(spots.flatMap((s) => [s.x, s.z, s.w, s.h]))), stateB = buffer(state, gl.DYNAMIC_DRAW), runB = buffer(runs, gl.DYNAMIC_DRAW);
  const blockV = vao(() => { attribute(cubeB, 0, 3, 6, 0, 0); attribute(cubeB, 1, 3, 6, 3, 0); attribute(atB, 2, 4, 4, 0, 1); attribute(stateB, 3, 2, 2, 0, 1); });
  const glowV = vao(() => { attribute(atB, 2, 4, 4, 0, 1); attribute(stateB, 3, 2, 2, 0, 1); });
  const runV = vao(() => { attribute(runB, 2, 4, 6, 0, 1); attribute(runB, 3, 2, 6, 4, 1); }), empty = vao(() => {});

  const index = groups.map(() => []);
  spots.forEach((s, i) => index[s.group].push(i));
  const own = mark ? index[mark[0]][mark[1]] : -1;
  let now = 0, mood = 0, fire = 0, open = 0, opening = false, refusing = false, dirty = false, flights = [], spoke = -9, slot = 0, spare = 60, scale = 1, slow = 0, W = 1, H = 1, view, proj, cam;
  const mouse = [0, 0];
  const shot = { target: [0, 0, 0], dist: reach * 2, pitch: 0.5, yaw: 0.4 }, goal = structuredClone(shot);

  /** Machines change state. When it's live, the instruction that did it (`say`) flies there from the eye. */
  function set(group, k, name, live, say) {
    const i = index[group][k], value = COLORS[name];
    if (state[i * 2] >= value) return;
    // Only a few carry their words at once, slowly enough to read.
    const worded = live && say && flights.length < 7 && now - spoke > 0.28, time = worded ? 2 : 0.95;
    state[i * 2] = value;
    state[i * 2 + 1] = live && !calm && say ? now + time * 0.74 : live ? now : -99;
    dirty = true;
    if (!live || calm || !say) return;
    fire = 1;
    // In a flood, only as many lines as can finish their flight before their place is needed again.
    if (!worded && spare < 1) return;
    spare--;
    const s = spots[i];
    runs.set([s.x, s.h, s.z, now, value > 3 ? 1 : 0, time], (slot++ % MAX_STREAKS) * 6);
    gl.bindBuffer(gl.ARRAY_BUFFER, runB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, runs);
    if (worded) { flights.push({ say, hot: value > 3, to: [s.x, s.h, s.z], start: now, time }); spoke = now; }
  }

  /** Where each travelling instruction is now, at the head of its line. */
  function words() {
    flights = flights.filter((f) => (now - f.start) / f.time < 0.8);
    return flights.map((f) => {
      const t = Math.min(1, ((now - f.start) / f.time) * 1.35), mid = f.to.map((x, i) => eyeAt[i] * 0.55 + x * 0.45 + (i === 1 ? reach * 0.18 + 1 : 0));
      return { ...f, t, at: f.to.map((x, i) => eyeAt[i] * (1 - t) ** 2 + 2 * mid[i] * t * (1 - t) + x * t * t) };
    });
  }

  /** look: 'all', 'eye', 'mine' or a group number */
  function look(what, mine, cut) {
    const wide = canvas.clientWidth > 860, far = wide ? 1 : 1.35;
    if (what === 'mine' && mine) Object.assign(goal, { target: [mine.x, mine.h * 0.7, mine.z], dist: 7.5 * far, pitch: 0.16, yaw: Math.atan2(mine.z, mine.x) + 0.45 });
    else if (what === 'eye') Object.assign(goal, { target: [0, eyeAt[1] * 0.72, 0], dist: (reach * 0.75 + 9) * far, pitch: 0.06 });
    else if (centers[what]) { const [x, z, r] = centers[what]; Object.assign(goal, { target: [x, 0.8, z], dist: (Math.min(r, 22) * 1.75 + (groups[what].count === 1 ? 14 : 7)) * far, pitch: 0.4, ...(groups[what].count === 1 && { yaw: Math.atan2(z, x) + 0.5 }) }); }
    else Object.assign(goal, { target: [0, reach * 0.06, 0], dist: (reach * 1.55 + 8) * far, pitch: 0.5 });
    if (cut) Object.assign(shot, structuredClone(goal));
  }

  function frame(dt) {
    now += dt;
    spare = Math.min(60, spare + dt * 200);
    const box = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.75) * scale;
    W = Math.max(1, Math.round(box.width * d)); H = Math.max(1, Math.round(box.height * d));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // Weak graphics: draw fewer pixels rather than fewer frames.
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && scale > 0.5) { scale *= 0.8; slow = 0; }
    const ease = 1 - Math.exp(-dt * 1.15);
    if (!calm) goal.yaw += dt * 0.035;
    for (const k of ['dist', 'pitch', 'yaw']) shot[k] += (goal[k] - shot[k]) * ease;
    shot.target = shot.target.map((x, i) => x + (goal.target[i] - x) * ease);
    const yaw = shot.yaw + mouse[0] * 0.14, pitch = Math.max(0.04, shot.pitch + mouse[1] * 0.07);
    cam = [shot.target[0] + Math.cos(yaw) * Math.cos(pitch) * shot.dist, shot.target[1] + Math.sin(pitch) * shot.dist, shot.target[2] + Math.sin(yaw) * Math.cos(pitch) * shot.dist];
    const z = norm(sub(cam, shot.target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(FOV / 2), near = 0.3, far = reach * 8 + 200, wide = box.width > 860;
    view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, cam), -dot(y, cam), -dot(z, cam), 1]);
    // Shift the picture so the text and the log never cover its subject.
    open += ((opening ? 1 : 0) - open) * (calm ? 1 : ease);
    proj = new Float32Array([f / (W / H), 0, 0, 0, 0, f, 0, 0, wide ? -0.3 + open * 0.17 : 0, wide ? 0 : -0.2 + open * 0.16, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    mood += ((refusing ? 1 : 0) - mood) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    fire *= Math.exp(-dt * 4);
    const beam = calm ? 0.45 : (now * 0.16) % 1.3;
    if (dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, stateB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, state); dirty = false; }
    const use = ({ p, names }) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(names.view, false, view); gl.uniformMatrix4fv(names.proj, false, proj); gl.uniform3fv(names.cam, cam);
      gl.uniform1f(names.now, now); gl.uniform1f(names.beam, beam); gl.uniform1f(names.reach, reach); gl.uniform2f(names.screen, W / d, H / d);
      return names;
    };
    gl.viewport(0, 0, W, H); gl.clearColor(0.026, 0.036, 0.058, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    use(floor); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.uniform1i(use(blocks).own, own); gl.bindVertexArray(blockV); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, spots.length);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    const n = use(glow); gl.uniform1f(n.eye, 0); gl.bindVertexArray(glowV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots.length);
    use(streak); gl.bindVertexArray(runV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 42, MAX_STREAKS);
    use(glow); gl.uniform1f(n.eye, 1); gl.uniform1f(n.mood, mood); gl.uniform1f(n.fire, fire); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  /** Where a point in the world is on screen, in CSS pixels, or null when it's behind the viewer. */
  function screen([x, y, z]) {
    if (!view) return null;
    const v = [0, 1, 2].map((i) => view[i] * x + view[i + 4] * y + view[i + 8] * z + view[i + 12]);
    if (v[2] > -0.5) return null;
    return [((proj[0] * v[0] + proj[8] * v[2]) / -v[2] / 2 + 0.5) * canvas.clientWidth, (0.5 - (proj[5] * v[1] + proj[9] * v[2]) / -v[2] / 2) * canvas.clientHeight];
  }
  return {
    set, look, frame, screen, mouse, words,
    /** make room for the log once the show starts */
    room() { opening = true; },
    /** just above the attacker's eye */
    eye: [0, eyeAt[1] + (reach * 0.2 + 1.6) * 0.55, 0],
    /** the eye turns green while an agent is refusing */
    refuse(on) { refusing = on; },
    clear() { flights = []; state.fill(0); runs.fill(-99); dirty = true; gl.bindBuffer(gl.ARRAY_BUFFER, runB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, runs); },
    spot: (group, k) => spots[index[group][k]],
    label: (group) => { const [x, z, r] = centers[group]; return groups[group].count > 400 ? [reach * 0.8, 1.5, reach * 0.55] : [x, groups[group].count === 1 ? 5.4 : 3 + r * 0.42, z]; },
  };
}
