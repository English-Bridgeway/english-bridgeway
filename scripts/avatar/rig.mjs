// Adds a face rig to the static avatar: morph targets (jawOpen, mouthFunnel, mouthWide,
// eyeBlinkLeft/Right, browUp), a 3-bone skeleton (root, spine, head) and a _MOUTH attribute
// (x: jaw weight, y: lip-seam mask) the web shader uses to darken the inside of the open mouth.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import sharp from 'sharp';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc=await io.read(process.argv[2]);
const root=doc.getRoot(), buf=root.listBuffers()[0];
const mesh=root.listMeshes()[0], prim=mesh.listPrimitives()[0], node=root.listNodes()[0];
const P=prim.getAttribute('POSITION').getArray(), UV=prim.getAttribute('TEXCOORD_0').getArray();
const N=P.length/3;
const tex=prim.getMaterial().getBaseColorTexture();
const {data:img,info}=await sharp(Buffer.from(tex.getImage())).raw().toBuffer({resolveWithObject:true});
const color=i=>{const u=UV[2*i]-Math.floor(UV[2*i]),v=UV[2*i+1]-Math.floor(UV[2*i+1]);const px=Math.min(info.width-1,Math.floor(u*info.width)),py=Math.min(info.height-1,Math.floor(v*info.height));const o=(py*info.width+px)*info.channels;return [img[o]/255,img[o+1]/255,img[o+2]/255];};
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const L=JSON.parse(process.argv[4]||'{}');
// Landmarks (metres, model faces +Z, measured from orthographic renders).
const M={cx:-0.0283, hw:0.0483, seamC:0.6068, seamCorner:0.6228, ...L.mouth};
const seam=x=>{const t=Math.min(1,Math.abs(x-M.cx)/M.hw);return M.seamC+(M.seamCorner-M.seamC)*t*t;};
const pivot={y:0.655,z:0.055}; const jawAng=0.11;
const eyes={eyeBlinkRight:{x:-0.0828,lo:0.7050,up:0.7240,hw:0.0235},eyeBlinkLeft:{x:0.0222,lo:0.7035,up:0.7246,hw:0.027}};
const T={jawOpen:new Float32Array(3*N),mouthFunnel:new Float32Array(3*N),mouthWide:new Float32Array(3*N),eyeBlinkLeft:new Float32Array(3*N),eyeBlinkRight:new Float32Array(3*N),browUp:new Float32Array(3*N)};
const MOUTH=new Float32Array(2*N), J=new Uint16Array(4*N), W=new Float32Array(4*N);
let hairN=0;
for(let i=0;i<N;i++){
  const x=P[3*i],y=P[3*i+1],z=P[3*i+2], dx=x-M.cx, ax=Math.abs(dx);
  const front=ss(0.10,0.15,z);
  // Jaw: sharp split on the lip line inside the mouth, soft at the corners and cheeks.
  let wv; const inMouth=ax<M.hw*0.95;
  if(inMouth) wv = y<seam(x)?1:0; else wv = 1-ss(M.seamCorner-0.014,M.seamCorner+0.002,y);
  const wj = wv*(1-ss(0.045,0.075,ax))*ss(0.515,0.56,y)*front;
  if(wj>0){const ry=y-pivot.y,rz=z-pivot.z,c=Math.cos(jawAng),s=Math.sin(jawAng);
    T.jawOpen[3*i+1]=(ry*c-rz*s-ry)*wj; T.jawOpen[3*i+2]=(ry*s+rz*c-rz)*wj;}
  MOUTH[2*i]=wj; MOUTH[2*i+1]=(1-ss(M.hw*0.75,M.hw*0.98,ax))*(1-ss(0.004,0.009,Math.abs(y-seam(x))))*front;
  // Lips: funnel (O / U) pulls corners in and pushes lips out; wide (EE) stretches them.
  const r=Math.hypot(dx/0.062,(y-0.613)/0.034), f=(1-ss(0.35,1,r))*front;
  if(f>0){T.mouthFunnel[3*i]=-dx*0.40*f; T.mouthFunnel[3*i+2]=0.005*f*(1-ss(0,0.9,r)); T.mouthFunnel[3*i+1]=(y-0.613)*0.10*f;
          T.mouthWide[3*i]=dx*0.11*f; T.mouthWide[3*i+1]=0.0012*f*ss(0.2,1,ax/M.hw); T.mouthWide[3*i+2]=-0.0015*f;}
  // Blinks: squash the eye into a thin line at the lower lid and stretch the lid skin over it.
  for(const [name,e] of Object.entries(eyes)){
    const top=e.up+0.010, h=1-ss(e.hw*0.65,e.hw*1.3,Math.abs(x-e.x));
    if(h<=0||y<e.lo-0.003||y>top+0.004||z<0.12) continue;
    const closed=e.lo+0.0012; let ny;
    if(y<=e.lo) ny=y; else if(y<=e.up) ny=e.lo+(y-e.lo)*0.06; else ny=closed+(y-e.up)*(top-closed)/(top-e.up);
    if(y>top) ny=y; const fade=1-ss(top,top+0.004,y);
    T[name][3*i+1]=(ny-y)*h*fade; T[name][3*i+2]=0.0012*h*fade*ss(e.lo,e.up,y);
  }
  // Brows lift.
  const bw=ss(0.727,0.738,y)*(1-ss(0.765,0.785,y))*(1-ss(0.06,0.10,Math.abs(x+0.03)))*front;
  T.browUp[3*i+1]=0.0028*bw;
  // Skin weights: head follows from the neck up; hair hanging lower follows partly.
  const [R,G,B]=color(i), lum=0.3*R+0.59*G+0.11*B, sat=Math.max(R,G,B)-Math.min(R,G,B);
  const hair = lum<0.2 && sat<0.12 && !(z>0.04 && Math.abs(x+0.03)<0.11 && y<0.5);
  if(hair) hairN++;
  let wh = hair ? ss(0.40,0.62,y) : ss(0.52,0.585,y);
  if(Math.abs(x+0.03)>0.16) wh*=1-ss(0.16,0.22,Math.abs(x+0.03)); // shoulders never follow the head
  const ws=(1-wh)*ss(0.12,0.42,y);
  J.set([0,1,2,0],4*i); W.set([1-wh-ws,ws,wh,0],4*i);
}
console.log('verts',N,'hair verts',hairN);
const acc=(arr,type)=>doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
const names=Object.keys(T);
for(const n of names){const t=doc.createPrimitiveTarget(n).setAttribute('POSITION',acc(T[n],'VEC3'));prim.addTarget(t);}
mesh.setWeights(names.map(()=>0)).setExtras({targetNames:names});
prim.setAttribute('_MOUTH',acc(MOUTH,'VEC2'));
prim.setAttribute('JOINTS_0',acc(J,'VEC4')).setAttribute('WEIGHTS_0',acc(W,'VEC4'));
// Skeleton
const scene=root.listScenes()[0];
const bRoot=doc.createNode('Root').setTranslation([0,0,0]);
const bSpine=doc.createNode('Spine').setTranslation([-0.03,0.25,0.0]);
const bHead=doc.createNode('Head').setTranslation([0,0.30,0.02]); // world (-0.03,0.55,0.02)
bRoot.addChild(bSpine); bSpine.addChild(bHead); scene.addChild(bRoot);
const inv=(x,y,z)=>[1,0,0,0, 0,1,0,0, 0,0,1,0, -x,-y,-z,1];
const ibm=acc(new Float32Array([...inv(0,0,0),...inv(-0.03,0.25,0),...inv(-0.03,0.55,0.02)]),'MAT4');
const skin=doc.createSkin('Rig').addJoint(bRoot).addJoint(bSpine).addJoint(bHead).setSkeleton(bRoot).setInverseBindMatrices(ibm);
node.setName('Tutor').setSkin(skin);
await io.write(process.argv[3],doc);
