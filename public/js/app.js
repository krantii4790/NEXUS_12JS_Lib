/* NEXUS client — jQuery · Lodash · Socket.IO · React · Chart.js · D3 · GSAP · Anime.js · TensorFlow.js
   (Alpine.js + HTMX live in index.html; Three.js in globe.js) */
const NX=window.NX,socket=io(),bus={};
const S={ticks:[],orders:[],chat:[],total:0,count:0,users:0,cat:{},reg:{}};
const fmt=n=>'$'+Math.round(n).toLocaleString(),emit=()=>$(bus).trigger('state');

/* ---------- jQuery: toasts, buttons, shortcuts, history ---------- */
const toast=(t,m,c='')=>{const $t=$('<div class="toast"><b></b><span></span></div>').addClass(c);$t.find('b').text(t);$t.find('span').text(m);$('#toasts').append($t);
  gsap.from($t[0],{x:80,opacity:0,duration:.4});setTimeout(()=>gsap.to($t[0],{x:80,opacity:0,duration:.3,onComplete:()=>$t.remove()}),4500)};
$('#spike').on('click',()=>{socket.emit('simulate:spike');toast('Simulating spike','Injecting a burst of large orders…','warn')});
$('#export').on('click',()=>{location.href='/api/export.csv'});
$(document).on('keydown',e=>{if(e.key==='s'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))$('#spike').trigger('click')});
$.getJSON('/api/history',h=>{S.ticks=h;draw()});

/* ---------- Socket.IO: live stream ---------- */
socket.on('connect',()=>$('#conn').addClass('on')).on('disconnect',()=>$('#conn').removeClass('on'));
socket.on('presence',n=>$('#presence').text(n));
socket.on('chat:history',m=>{S.chat=m;emit()});
socket.on('chat:msg',m=>{S.chat=_.takeRight([...S.chat,m],30);emit()});
socket.on('tick',t=>{if(NX.paused)return;
  S.ticks=_.takeRight([...S.ticks,{t:t.t,revenue:t.revenue}],120);
  S.orders=_.take([...t.orders,...S.orders],60);
  S.total+=t.revenue;S.count+=t.orders.length;S.users=t.users;
  t.orders.forEach(o=>{S.cat[o.category]=(S.cat[o.category]||0)+o.amount;S.reg[o.region]=(S.reg[o.region]||0)+o.amount;NX.globe&&NX.globe.pulse(o)});
  if(!model&&S.ticks.length>=40)train();
  infer();draw();emit()});

/* ---------- Chart.js ---------- */
Chart.defaults.color='#8b9bb4';
const line=new Chart($('#line')[0],{type:'line',data:{labels:[],datasets:[
  {label:'Revenue',data:[],borderColor:'#5eead4',backgroundColor:'rgba(94,234,212,.12)',fill:true,tension:.35,pointRadius:0},
  {label:'AI forecast',data:[],borderColor:'#f59e0b',borderDash:[5,4],tension:.35,pointRadius:0}]},
  options:{maintainAspectRatio:false,animation:false,scales:{x:{display:false},y:{grid:{color:'#8b9bb422'}}}}});
const donut=new Chart($('#donut')[0],{type:'doughnut',data:{labels:[],datasets:[{data:[],borderWidth:0,backgroundColor:['#5eead4','#60a5fa','#a78bfa','#f59e0b','#f472b6','#34d399']}]},options:{maintainAspectRatio:false,cutout:'65%'}});

/* ---------- D3: animated treemap ---------- */
const tree=data=>{const w=$('#tree').width(),h=260;if(!w||_.isEmpty(data))return;
  const root=d3.hierarchy({children:_.map(data,(v,k)=>({name:k,v}))}).sum(d=>d.v);d3.treemap().size([w,h]).padding(3)(root);
  const col=d3.scaleOrdinal(d3.schemeTableau10);
  const g=d3.select('#tree').selectAll('svg').data([0]).join('svg').attr('width',w).attr('height',h)
    .selectAll('g').data(root.leaves(),d=>d.data.name).join(e=>{const n=e.append('g');n.append('rect').attr('rx',8);n.append('text').attr('dy','1.5em').attr('dx',8);return n});
  g.transition().duration(600).attr('transform',d=>`translate(${d.x0},${d.y0})`);
  g.select('rect').transition().duration(600).attr('width',d=>d.x1-d.x0).attr('height',d=>d.y1-d.y0).attr('fill',d=>col(d.data.name));
  g.select('text').text(d=>`${d.data.name} ${fmt(d.data.v)}`)};

const draw=_.throttle(()=>{const r=_.takeRight(S.ticks,60),fc=NX.fc||[];
  line.data.labels=[...r.map(x=>new Date(x.t).toLocaleTimeString()),...fc.map((_v,i)=>'+'+(i+1)+'s')];
  line.data.datasets[0].data=r.map(x=>x.revenue);
  line.data.datasets[1].data=fc.length&&r.length?[...Array(r.length-1).fill(null),_.last(r).revenue,...fc]:[];
  line.update();
  const reg=_(S.reg).toPairs().orderBy(1,'desc').value();
  donut.data.labels=reg.map(x=>x[0]);donut.data.datasets[0].data=reg.map(x=>x[1]);donut.update();
  tree(S.cat)},700);

/* ---------- TensorFlow.js: learn the revenue pattern, forecast + flag anomalies ---------- */
const WIN=8;let model=null,busy=false,lastAlert=0;const res=[];
const build=()=>{const m=tf.sequential();m.add(tf.layers.dense({units:16,activation:'relu',inputShape:[WIN]}));m.add(tf.layers.dense({units:8,activation:'relu'}));m.add(tf.layers.dense({units:1}));
  m.compile({optimizer:tf.train.adam(.01),loss:'meanSquaredError'});return m};
const pred=w=>tf.tidy(()=>model.predict(tf.tensor2d([w])).dataSync()[0]);
async function train(){const y=S.ticks.map(t=>t.revenue);if(y.length<40||busy)return;busy=true;
  const mean=_.mean(y),sd=Math.sqrt(_.meanBy(y,v=>(v-mean)**2))||1,z=y.map(v=>(v-mean)/sd),X=[],Y=[];
  for(let i=WIN;i<z.length;i++){X.push(z.slice(i-WIN,i));Y.push([z[i]])}
  const m=model||build(),xs=tf.tensor2d(X),ys=tf.tensor2d(Y);
  await m.fit(xs,ys,{epochs:25,batchSize:16,verbose:0});xs.dispose();ys.dispose();
  NX.ai={mean,sd};model=m;busy=false;$('#ai').text('AI model trained · TF.js '+tf.getBackend())}
setInterval(train,15000);
function infer(){if(!model||!NX.ai||S.ticks.length<WIN+2)return;
  const{mean,sd}=NX.ai,z=S.ticks.map(t=>(t.revenue-mean)/sd),cur=_.last(z),p=pred(z.slice(-WIN-1,-1)),err=Math.abs(cur-p);
  const m=_.mean(res),s=Math.sqrt(_.meanBy(res,r=>(r-m)**2));
  if(res.length>20&&err>m+NX.sens*s&&Date.now()-lastAlert>8000){lastAlert=Date.now();
    const msg=`Revenue ${fmt(cur*sd+mean)} vs expected ${fmt(p*sd+mean)}`;toast('AI anomaly detected',msg,'bad');
    $.post('/api/alerts',{title:'Anomaly detected',msg},()=>htmx.trigger('#alerts','refresh'));       // jQuery → HTMX
    anime({targets:'header',translateX:[-8,8,-5,5,0],duration:500,easing:'easeInOutSine'})}
  else{res.push(err);if(res.length>80)res.shift()}
  let w=z.slice(-WIN);NX.fc=_.times(10,()=>{const q=pred(w);w=[...w.slice(1),q];return q*sd+mean})}
tf.ready().then(()=>$('#ai').text('TF.js ready · collecting data…'));

/* ---------- React: KPI cards, live feed, team chat ---------- */
const h=React.createElement,{useState,useEffect,useRef}=React;
const useStore=()=>{const[,f]=useState(0);useEffect(()=>{const cb=_.throttle(()=>f(n=>n+1),400);$(bus).on('state',cb);return()=>$(bus).off('state',cb)},[]);return S};
function Kpi({label,value,f}){const ref=useRef(),o=useRef({v:0});
  useEffect(()=>{gsap.to(o.current,{v:value,duration:.8,ease:'power2.out',onUpdate:()=>ref.current&&(ref.current.textContent=f(o.current.v))})},[value]);
  return h('div',{className:'kpi'},h('small',null,label),h('strong',{ref},f(0)))}
function Kpis(){const s=useStore(),int=n=>Math.round(n).toLocaleString();
  return h(React.Fragment,null,h(Kpi,{label:'Revenue',value:s.total,f:fmt}),h(Kpi,{label:'Orders',value:s.count,f:int}),
    h(Kpi,{label:'Average order',value:s.count?s.total/s.count:0,f:fmt}),h(Kpi,{label:'Active users',value:s.users,f:int}))}
function Side(){const s=useStore(),[txt,setT]=useState(''),me=useRef('user'+_.random(100,999)).current,top=s.orders[0]&&s.orders[0].id;
  useEffect(()=>{anime({targets:'.feed li:first-child',backgroundColor:['rgba(94,234,212,.35)','rgba(94,234,212,0)'],duration:900,easing:'easeOutQuad'})},[top]);
  const send=e=>{e.preventDefault();if(txt.trim())socket.emit('chat:send',{user:me,text:txt});setT('')};
  return h(React.Fragment,null,
    h('section',{className:'card'},h('h2',null,'Live feed',h('small',null,'React + Anime.js')),
      h('ul',{className:'feed'},_.take(s.orders,6).map(o=>h('li',{key:o.id},`${o.city} · ${o.category}`,h('b',null,fmt(o.amount)))))),
    h('section',{className:'card'},h('h2',null,'Team chat',h('small',null,'Socket.IO')),
      h('ul',{className:'chat'},_.reverse(_.clone(s.chat)).map(m=>h('li',{key:m.id},h('span',null,h('b',null,m.user+': '),m.text)))),
      h('form',{onSubmit:send},h('input',{value:txt,onChange:e=>setT(e.target.value),placeholder:'Message everyone…',maxLength:200}))))}
ReactDOM.createRoot($('#kpis')[0]).render(h(Kpis));
ReactDOM.createRoot($('#side')[0]).render(h(Side));

/* ---------- GSAP intro + Anime.js logo ---------- */
gsap.timeline().from('header',{y:-50,opacity:0,duration:.5}).from('.card',{y:24,opacity:0,duration:.6,stagger:.07,ease:'power3.out'},'-=.2');
anime({targets:'#logo path',strokeDashoffset:[anime.setDashoffset,0],duration:1800,easing:'easeInOutSine',loop:true,direction:'alternate'});
