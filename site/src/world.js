/**
 * The Relive scene, in plain WebGL2: a dark plain of servers round one black machine, the attacker's.
 * Each block is a machine counted in the report. Nothing here knows about dates or text.
 */
const COLORS = { seen: 1, tried: 2, finding: 3, decoy: 3, open: 4, full: 5, good: 6, plain: 7, soft: 8 };
const FOV = 0.9, TRAVEL = 0.8;
/** Room for traces that fade, and for the ones that stay. */
const FADE = 400, KEEP = 1600;

const COMMON = `#version 300 es
precision highp float;
uniform mat4 view; uniform mat4 proj; uniform vec3 cam; uniform float now, beam, reach; uniform vec2 screen;
const vec3 BG=vec3(.026,.036,.058), RED=vec3(1.,.22,.24), AMBER=vec3(1.,.74,.2), LIME=vec3(.78,.96,.2), STEEL=vec3(.36,.45,.6);
float sweep(vec2 p){float r=length(p)/(reach*1.3),d=beam-r;return exp(-pow(d*(d>0.?5.:16.),2.))*smoothstep(1.,.45,r);}
float tall(){return reach*.16+4.6;}
float fog(vec3 p){return exp(-pow(distance(p,cam)/(reach*2.3+16.),2.));}`;

const BLOCK_V = `${COMMON}
layout(location=0) in vec3 pos; layout(location=1) in vec3 normal; layout(location=2) in vec4 at; layout(location=3) in vec2 state;
out vec3 P,N,L; uniform int own; uniform float flip; flat out float S,T,Id,Own; out float H;
void main(){float age=max(now-state.y,0.), lit=step(3.5,state.x)*step(state.y,now), pop=lit*(1.+1.1*exp(-age*2.2)*sin(min(age*7.,3.14159)));
 float h=at.w*(1.+pop*.55); vec3 p=vec3(pos.x*at.z,(pos.y+.5)*h,pos.z*at.z)+vec3(at.x,0,at.y);
 P=p;N=normal;L=pos;S=now<state.y?0.:state.x;T=age;Own=gl_InstanceID==own?1.:0.;H=h;Id=float(gl_InstanceID);gl_Position=proj*view*vec4(p.x,p.y*flip,p.z,1);}`;
const BLOCK_F = `${COMMON}
in vec3 P,N,L; flat in float S,T,Id,Own; in float H; uniform float flip,detail; out vec4 o;
float rnd(float x){return fract(sin(x*12.9898)*43758.5453);}
void main(){vec3 toEye=normalize(vec3(0,reach*.42+3.,0)-P); float d=max(dot(N,toEye),0.), s=sweep(P.xz);
 vec3 c=vec3(.062,.082,.12)+STEEL*((.17+.16*smoothstep(30.,70.,reach))*d+.55*s*(.35+d)); float rim=pow(1.-abs(dot(N,normalize(cam-P))),3.); c+=STEEL*rim*.16;
 float side=1.-step(.5,abs(N.y)), near=max(detail,smoothstep(26.,5.,distance(P,cam)));
 float rows=P.y*7., slot=smoothstep(.0,.12,fract(rows))*smoothstep(1.,.88,fract(rows)); c*=mix(1.,.55+.6*slot,side*near);
 float face=abs(N.x)>.5?L.z:L.x; vec2 led=vec2(face*9.+.5,rows); float on=step(.35,rnd(floor(rows)+Id*7.+floor(now*(1.+3.*rnd(Id+floor(rows))))));
 float dot_=smoothstep(.34,.1,length((fract(led)-.5)*vec2(1.,1.4)))*step(2.9,abs(floor(led.x)))*side*near*on;
 vec3 lamp=vec3(.35,.75,1.); vec3 glow=vec3(0);
 if(S>7.5){glow=LIME*.3;lamp=LIME*.55;}else if(S>6.5){glow=vec3(.62,.68,.78)*.8;lamp=vec3(1);}else if(S>5.5){glow=LIME*.62;lamp=LIME;}else if(S>4.5){glow=RED*1.05;lamp=RED;}else if(S>3.5){glow=RED*.62;lamp=RED;}else if(S>2.5){glow=AMBER*.5;lamp=AMBER;}
 else if(S>1.5){glow=AMBER*(1.1*exp(-T*3.2)+.035);}else if(S>.5){glow=STEEL*(.5*exp(-T*1.6)+.11);}
 float up=P.y/max(H,.1);
 if(detail>0.&&S>2.5){ // a dark machine with the light coming out of it: seams, edges, lamps and a glow from below
  float edge=max(smoothstep(.43,.495,abs(face))*side,side*smoothstep(.985,1.,up)), lid=max(abs(L.x),abs(L.z)), seam=smoothstep(.055,.02,abs(face))*side*smoothstep(.04,.1,up)*smoothstep(.96,.9,up), run=exp(-pow((fract(now*.22+rnd(Id))*1.5-.25-up)*6.,2.));
  float power=S>7.5?.5:S<3.5?.75:1.;
  c=c*.5+lamp*power*(edge*.75+seam*(.85+1.1*run)+side*(.05+.3*pow(1.-up,3.)+.14*run)+side*exp(-abs(face)*9.)*.3+(1.-side)*(.1+.9*smoothstep(.4,.49,lid)))+mix(lamp,vec3(1),.3)*power*dot_*.9+vec3(1)*seam*run*.35*power;
 } else c=c*(1.+.15*detail)+glow*(.4+.6*max(N.y,0.)+.35*up)+lamp*dot_*.9;
 if(Own>.5&&S<3.5){c+=LIME*(.14+.5*max(N.y,0.)+.5*rim);c+=LIME*dot_;}
 if(Own>.5&&S>3.5)c+=vec3(1.,.72,.68)*(.42+.18*sin(now*4.));
 if(S>3.5)c+=(detail>0.?lamp*.8:vec3(1.,.8,.7))*exp(-T*4.)*.9;
 if(flip<0.)c*=.75*exp(-P.y*.75);
 o=vec4(mix(BG,c,fog(P)),1);}`;
const FLOOR_V = `${COMMON}
out vec2 G; void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;G=q*(reach*3.+30.);gl_Position=proj*view*vec4(G.x,0,G.y,1);}`;
const FLOOR_F = `${COMMON}
in vec2 G; out vec4 o; float line(float x,float w){float f=fwidth(x);return 1.-smoothstep(w,w+f*1.5,abs(fract(x-.5)-.5));}
void main(){float r=length(G),s=sweep(G); float ring=line(r/(reach*.25),.004)*step(r,reach*1.3), grid=max(line(G.x*.25,.006),line(G.y*.25,.006));
 vec3 c=BG+STEEL*(grid*.05+ring*.16+grid*s*.3)+RED*s*.07+RED*.2*exp(-r/(reach*.2));
 o=vec4(mix(BG,c,fog(vec3(G.x,0,G.y))),1);}`;
/* soft lights: glows on lit blocks, and round the attacker's machine */
const GLOW_V = `${COMMON}
layout(location=2) in vec4 at; layout(location=3) in vec2 state; uniform float self,mood; out vec2 Q; flat out vec4 C; flat out float E;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float age=max(now-state.y,0.); vec3 p; float size;
 if(self>.5){p=vec3(0,tall()*.55,0);size=tall()*1.15;C=vec4(mix(RED,LIME,mood),1);}
 else{p=vec3(at.x,at.w*1.1,at.y);float f=exp(-age*2.2);size=at.z*(2.+2.2*f);C=vec4(state.x>7.5?LIME*.3:state.x>6.5?STEEL*1.6:state.x>5.5?LIME:state.x>3.5?RED:AMBER,state.x>2.5?.16+.5*f:0.);if(state.x>1.5&&state.x<2.5){C=vec4(AMBER,.4*exp(-age*3.2));size=at.z*2.6;};if(C.a<.01||now<state.y)size=0.;C.a*=fog(p);}
 vec4 v=view*vec4(p,1);v.xy+=q*size;Q=q;E=self;gl_Position=proj*v;}`;
const GLOW_F = `${COMMON}
in vec2 Q; flat in vec4 C; flat in float E; uniform float fire,mood; out vec4 o;
void main(){float r=length(Q); if(r>1.)discard; o=E<.5?vec4(C.rgb*C.a*pow(1.-r,2.4),0):vec4(C.rgb*(.13+.2*fire)*pow(1.-r,2.),0);}`;
/* what the agents do: traces along the floor, each with one bend, like a circuit board. Failures fade; break-ins stay lit. */
const TRACE_V = `${COMMON}
layout(location=2) in vec4 ends; layout(location=3) in vec3 info; out float D,U; out vec3 P; flat out float L,T,K;
void main(){vec2 a=ends.xy,b=ends.zw,d=b-a,turn=sign(d)*min(abs(d.x),abs(d.y)); bool early=fract(sin(dot(b,vec2(12.9898,78.233)))*43758.5453)>.5;
 vec2 c=early?a+turn:b-turn; float before=length(c-a); bool one=gl_VertexID<6; int v=gl_VertexID%6; vec2 p=one?a:c,q=one?c:b; float len=length(q-p);
 vec2 dir=len>1e-4?(q-p)/len:vec2(1,0); float x=(v==1||v==2||v==4)?1.:0., y=(v==2||v==4||v==5)?1.:-1., w=max(reach*.0018+.035,distance(cam,vec3(p.x,0,p.y))*.0014), run=mix(-w,len+w,x);
 vec2 g=p+dir*run+vec2(-dir.y,dir.x)*y*w; P=vec3(g.x,.03,g.y); D=(one?0.:before)+run; U=y; L=before+length(b-c); K=info.z; gl_Position=info.y>0.&&now>=info.x?proj*view*vec4(P,1):vec4(2,2,2,1); T=now-info.x;}`;
const TRACE_F = `${COMMON}
in float D,U; in vec3 P; flat in float L,T,K; out vec4 o;
void main(){float head=L*min(1.,T/${TRAVEL}), after=max(T-${TRAVEL},0.); if(D>head+.05)discard;
 float tip=T<${TRAVEL}?exp(-(head-D)/(reach*.05+.4)):0., pulse=pow(.5+.5*sin(D*(9./(reach*.3+3.))-now*3.),12.);
 float body=K>1.5?.6+.5*exp(-after*2.)+.22*pulse:K>.5?.2+.5*exp(-after*2.):.45*exp(-after*2.4);
 vec3 c=K>1.5?RED:mix(STEEL*1.3,AMBER,.6); o=vec4(mix(c,vec3(1),tip*.35)*(body+tip*.9)*smoothstep(1.,.55,abs(U))*fog(P),0);}`;
/* the attacker: one more computer, black, with a light down each side */
const SLAB_V = `${COMMON}
layout(location=0) in vec3 pos; layout(location=1) in vec3 normal; out vec3 P,N,L;
void main(){float h=tall(); P=vec3(pos.x*h*.2,(pos.y+.5)*h,pos.z*h*.2); N=normal; L=pos; gl_Position=proj*view*vec4(P,1);}`;
const SLAB_F = `${COMMON}
in vec3 P,N,L; uniform float fire,mood; out vec4 o;
void main(){float x=abs(abs(N.x)>.5?L.z:L.x), y=L.y+.5, side=1.-step(.5,abs(N.y)); vec3 lamp=mix(RED,LIME,mood);
 vec3 c=vec3(.012,.015,.022)+STEEL*(.05*max(dot(N,normalize(cam-P)),0.)+.3*smoothstep(.46,.5,max(x,side*abs(L.y)))); 
 float ends=smoothstep(.05,.09,y)*smoothstep(.95,.91,y), wave=exp(-pow((fract(now*.4)-1.+y)*7.,2.));
 c+=side*ends*(mix(lamp,vec3(1),.25)*smoothstep(.05,.03,x)*(.8+.8*fire+.6*wave)+lamp*exp(-x*11.)*(.16+.2*fire));
 o=vec4(mix(BG,c,fog(P)),1);}`;

const CUBE = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]].flatMap((n) => {
  const u = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]], v = n[1] ? [0, 0, -n[1]] : [0, 1, 0];
  return [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) / 2).concat(n));
});

/** Where every machine stands: small groups in blocks near the middle, big ones in a wide field round them. */
function place(groups) {
  const small = groups.map((g, i) => [g, i]).filter(([g]) => g.count <= 400), size = (g) => (groups.every((x) => x.count === 1) ? 2.6 : g.count <= 12 ? 1.5 : 0.95);
  const side = (g) => Math.ceil(Math.sqrt(g.count)) * size(g) * 1.75, all = small.reduce((n, [g]) => n + side(g) + 3, 0);
  const widest = Math.max(0, ...small.map(([g]) => side(g))), ring = small.length ? Math.max(all / (Math.PI * 2), widest * 0.7 + 2.4) : 0; // the middle is the attacker's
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
export function world(canvas, groups, calm, mark, stage) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const { spots, centers, reach } = stage ?? place(groups), tall = reach * 0.16 + 4.6;
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const names = {};
    for (const n of ['view', 'proj', 'cam', 'now', 'beam', 'reach', 'screen', 'self', 'own', 'mood', 'fire', 'flip', 'detail']) names[n] = gl.getUniformLocation(p, n);
    return { p, names };
  };
  const blocks = program(BLOCK_V, BLOCK_F), floor = program(FLOOR_V, FLOOR_F), glow = program(GLOW_V, GLOW_F), trace = program(TRACE_V, TRACE_F), slab = program(SLAB_V, SLAB_F);
  const buffer = (data, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b; };
  const attribute = (b, i, n, stride, offset, each) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4); gl.vertexAttribDivisor(i, each); };
  const vao = (set) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); set(); gl.bindVertexArray(null); return v; };
  const state = new Float32Array(spots.length * 2).fill(0), runs = new Float32Array((FADE + KEEP) * 7);
  const cubeB = buffer(new Float32Array(CUBE)), atB = buffer(new Float32Array(spots.flatMap((s) => [s.x, s.z, s.w, s.h]))), stateB = buffer(state, gl.DYNAMIC_DRAW), runB = buffer(runs, gl.DYNAMIC_DRAW);
  const blockV = vao(() => { attribute(cubeB, 0, 3, 6, 0, 0); attribute(cubeB, 1, 3, 6, 3, 0); attribute(atB, 2, 4, 4, 0, 1); attribute(stateB, 3, 2, 2, 0, 1); });
  const glowV = vao(() => { attribute(atB, 2, 4, 4, 0, 1); attribute(stateB, 3, 2, 2, 0, 1); });
  const runV = vao(() => { attribute(runB, 2, 4, 7, 0, 1); attribute(runB, 3, 3, 7, 4, 1); }), empty = vao(() => {});

  const index = groups.map(() => []);
  spots.forEach((s, i) => index[s.group].push(i));
  const own = mark ? index[mark[0]][mark[1]] : -1;
  let now = 0, mood = 0, fire = 0, high = 0.2, open = 0, opening = false, refusing = false, dirty = false, drawn = false, fading = 0, kept = 0, spare = 60, scale = 1, slow = 0, W = 1, H = 1, view, proj, cam;
  const mouse = [0, 0];
  const shot = stage ? structuredClone(stage.view) : { target: [0, 0, 0], dist: reach * 2, pitch: 0.5, yaw: 0.4 }, goal = structuredClone(shot);

  /** Machine `k` changes state for event `e`. A trace runs to it first: from the attacker, or from the group named in `via`. */
  function set(e, k, live) {
    const i = index[e.group][k], value = COLORS[e.state], kind = value > 3 ? 2 : value > 2 ? 1 : 0, moving = live && !calm && !e.unsent;
    if (state[i * 2] >= value) return;
    state[i * 2] = value;
    state[i * 2 + 1] = moving ? now + TRAVEL * 0.92 : live ? now : -99;
    dirty = true;
    if (e.unsent || (!kind && !moving)) return;
    if (moving) fire = 1;
    // In a flood, only as many fading traces as can finish before their place is needed again.
    if (!kind && spare < 1) return;
    if (!kind) spare--;
    const { x, z } = spots[i], from = e.via === undefined ? { x: 0, z: 0 } : spots[index[e.via][0]];
    runs.set([from.x, from.z, x, z, moving ? now : -99, 1, kind], (kind ? FADE + (kept++ % KEEP) : fading++ % FADE) * 7);
    drawn = true;
  }

  /** look: 'all', 'eye', 'mine' or a group number */
  function look(what, mine, cut) {
    const wide = canvas.clientWidth > 860, far = wide ? 1 : 1.35;
    if (what === 'mine' && mine) Object.assign(goal, { target: [mine.x, mine.h * 0.7, mine.z], dist: 7.5 * far, pitch: 0.16, yaw: Math.atan2(mine.z, mine.x) + 0.45 });
    else if (what === 'eye') Object.assign(goal, { target: [0, tall * 0.5, 0], dist: (tall * 2.3 + 6) * far, pitch: 0.16 });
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
    if (stage) goal.yaw = stage.view.yaw + (calm ? 0 : Math.sin(now * 0.22) * stage.sway);
    else if (!calm) goal.yaw += dt * 0.035;
    for (const k of ['dist', 'pitch', 'yaw']) shot[k] += (goal[k] - shot[k]) * ease;
    shot.target = shot.target.map((x, i) => x + (goal.target[i] - x) * ease);
    const yaw = shot.yaw + mouse[0] * 0.14, pitch = Math.max(0.04, shot.pitch + mouse[1] * 0.07);
    cam = [shot.target[0] + Math.cos(yaw) * Math.cos(pitch) * shot.dist, shot.target[1] + Math.sin(pitch) * shot.dist, shot.target[2] + Math.sin(yaw) * Math.cos(pitch) * shot.dist];
    const z = norm(sub(cam, shot.target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(FOV / 2), near = 0.3, far = reach * 8 + 200, wide = box.width > 860;
    view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, cam), -dot(y, cam), -dot(z, cam), 1]);
    // Shift the picture so the text and the log never cover its subject.
    open += ((opening ? 1 : 0) - open) * (calm ? 1 : ease);
    proj = new Float32Array([f / (W / H), 0, 0, 0, 0, f, 0, 0, stage ? stage.shift ?? 0 : wide ? -0.3 + open * 0.17 : 0, stage || wide ? 0 : -high + open * (high - 0.04), (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    mood += ((refusing ? 1 : 0) - mood) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    fire *= Math.exp(-dt * 4);
    const beam = calm ? 0.45 : (now * 0.16) % 1.3;
    if (dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, stateB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, state); dirty = false; }
    if (drawn) { gl.bindBuffer(gl.ARRAY_BUFFER, runB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, runs); drawn = false; }
    const use = ({ p, names }) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(names.view, false, view); gl.uniformMatrix4fv(names.proj, false, proj); gl.uniform3fv(names.cam, cam);
      gl.uniform1f(names.now, now); gl.uniform1f(names.beam, beam); gl.uniform1f(names.reach, reach); gl.uniform2f(names.screen, W / d, H / d);
      return names;
    };
    gl.viewport(0, 0, W, H); gl.clearColor(0.026, 0.036, 0.058, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const draw = (flip) => { const n = use(blocks); gl.uniform1i(n.own, own); gl.uniform1f(n.flip, flip); gl.uniform1f(n.detail, stage ? 0.85 : 0); gl.bindVertexArray(blockV); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, spots.length); };
    // A polished floor: the same machines upside down, seen through it.
    if (stage) { draw(-1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.62); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendEquation(gl.FUNC_ADD); }
    gl.depthMask(false); use(floor); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND);
    draw(1);
    if (!stage || stage.hub) { use(slab); gl.bindVertexArray(blockV); gl.drawArrays(gl.TRIANGLES, 0, 30); }
    // The brightest trace wins where they overlap, so a thousand of them don't turn white.
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendEquation(gl.MAX);
    use(trace); gl.bindVertexArray(runV); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, FADE + KEEP);
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE);
    const n = use(glow); gl.uniform1f(n.self, 0); gl.bindVertexArray(glowV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots.length);
    if (stage && !stage.hub) return gl.bindVertexArray(null);
    use(glow); gl.uniform1f(n.self, 1); gl.uniform1f(n.mood, mood); gl.uniform1f(n.fire, fire); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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
    set, look, frame, screen, mouse,
    /** one more try at machine `k`, without changing it */
    run(group, k) { const { x, z } = spots[index[group][k]]; runs.set([0, 0, x, z, now, 1, 0], (fading++ % FADE) * 7); drawn = true; },
    /** make room for the log once the show starts */
    room() { opening = true; },
    /** how far up a phone's screen the scene sits until then: 0 is the middle, 1 the top */
    lift(to) { high = to; },
    /** just above the attacker's machine */
    eye: [0, tall * 1.08, 0],
    /** its light turns green while an agent is refusing */
    refuse(on) { refusing = on; },
    clear() { state.fill(0); runs.fill(0); fading = kept = 0; dirty = drawn = true; },
    spot: (group, k) => spots[index[group][k]],
    label: (group) => { const [x, z, r] = centers[group]; return groups[group].count > 400 ? [reach * 0.8, 1.5, reach * 0.55] : [x, groups[group].count === 1 ? 5.4 : 3 + r * 0.42, z]; },
  };
}
