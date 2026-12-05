// Three.js: interactive 3D globe — every order fires a pulse + arc to the hub
import*as THREE from 'three';import{OrbitControls}from 'three/addons/controls/OrbitControls.js';
const el=document.getElementById('globe'),W=()=>el.clientWidth||300,H=()=>el.clientHeight||260;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,W()/H(),.1,100);cam.position.set(0,0,4.4);
const ren=new THREE.WebGLRenderer({antialias:true,alpha:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(W(),H());el.appendChild(ren.domElement);
const ctl=new OrbitControls(cam,ren.domElement);Object.assign(ctl,{enablePan:false,enableZoom:false,enableDamping:true,autoRotate:true,autoRotateSpeed:.8});
const R=1.5,ll=(lat,lon,r=R)=>{const p=(90-lat)*Math.PI/180,t=(lon+180)*Math.PI/180;return new THREE.Vector3(-r*Math.sin(p)*Math.cos(t),r*Math.cos(p),r*Math.sin(p)*Math.sin(t))};
const N=2200,pos=new Float32Array(N*3);                        // Fibonacci-sphere dots
for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;pos.set([Math.cos(a)*r*R,y*R,Math.sin(a)*r*R],i*3)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0x5eead4,size:.02,transparent:true,opacity:.7})));
scene.add(new THREE.Mesh(new THREE.SphereGeometry(R*.985,48,48),new THREE.MeshBasicMaterial({color:0x07111f})));
const fx=[],HUB=ll(51.5,-.1);
window.NX.globe={pulse:o=>{if(fx.length>40)return;const p=ll(o.lat,o.lon);
  const m=new THREE.Mesh(new THREE.RingGeometry(.02,.03,32),new THREE.MeshBasicMaterial({color:0xf59e0b,transparent:true,side:THREE.DoubleSide}));
  m.position.copy(p);m.lookAt(p.clone().multiplyScalar(2));scene.add(m);
  const mid=p.clone().add(HUB).multiplyScalar(.5).setLength(R*1.5),c=new THREE.QuadraticBezierCurve3(p,mid,HUB);
  const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(40)),new THREE.LineBasicMaterial({color:0x60a5fa,transparent:true}));scene.add(l);fx.push({m,l,t:0})}};
const clk=new THREE.Clock();
(function loop(){requestAnimationFrame(loop);const d=clk.getDelta();
  for(let i=fx.length;i--;){const f=fx[i];f.t+=d;f.m.scale.setScalar(1+f.t*6);f.m.material.opacity=f.l.material.opacity=Math.max(0,1-f.t/1.2);
    if(f.t>1.2){scene.remove(f.m,f.l);[f.m,f.l].forEach(x=>{x.geometry.dispose();x.material.dispose()});fx.splice(i,1)}}
  ctl.update();ren.render(scene,cam)})();
addEventListener('resize',()=>{cam.aspect=W()/H();cam.updateProjectionMatrix();ren.setSize(W(),H())});
