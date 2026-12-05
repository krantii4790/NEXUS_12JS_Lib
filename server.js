// NEXUS server: Express + Socket.IO (real-time) + HTMX HTML partials + Lodash
const express=require('express'),http=require('http'),path=require('path'),_=require('lodash');
const {Server}=require('socket.io');
const app=express(),srv=http.createServer(app),io=new Server(srv);
const nm=p=>path.join(__dirname,'node_modules',p);
const V={jquery:'jquery/dist',alpine:'alpinejs/dist',htmx:'htmx.org/dist',d3:'d3/dist',chart:'chart.js/dist',three:'three',gsap:'gsap/dist',anime:'animejs/lib',lodash:'lodash',react:'react/umd','react-dom':'react-dom/umd',tf:'@tensorflow/tfjs/dist'};
_.forEach(V,(p,k)=>app.use('/vendor/'+k,express.static(nm(p))));   // libs served locally from node_modules
app.use(express.static(path.join(__dirname,'public')));
app.use(express.urlencoded({extended:false}));app.use(express.json());

const CITIES=[['New York',40.7,-74,'Americas'],['San Francisco',37.8,-122.4,'Americas'],['São Paulo',-23.5,-46.6,'Americas'],['London',51.5,-0.1,'Europe'],['Frankfurt',50.1,8.7,'Europe'],['Lagos',6.5,3.4,'Africa'],['Dubai',25.2,55.3,'Middle East'],['Mumbai',19.1,72.9,'Asia'],['Singapore',1.35,103.8,'Asia'],['Tokyo',35.7,139.7,'Asia'],['Sydney',-33.9,151.2,'Oceania']];
const CATS=['Electronics','Fashion','Home','Software','Grocery','Sports'];
const NAMES=['Aarav','Mia','Liam','Sofia','Kenji','Zara','Noah','Priya','Omar','Elena'];
let orders=[],alerts=[],chat=[],hist=[],seq=1000,spike=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mk=(o={})=>{const c=_.sample(CITIES);return{id:++seq,city:c[0],lat:c[1],lon:c[2],region:c[3],category:_.sample(CATS),customer:_.sample(NAMES),
  amount:Math.round(_.random(12,480)*(1+.4*Math.sin(Date.now()/20000))),ts:Date.now(),...o}};

setInterval(()=>{                                   // 1 tick / second
  const hot=spike>0;if(hot)spike--;
  const batch=_.times(_.random(1,3)+(hot?_.random(6,9):0),()=>mk(hot?{amount:_.random(300,900)}:{}));
  orders=_.take([...batch,...orders],300);
  const tick={t:Date.now(),revenue:_.sumBy(batch,'amount'),orders:batch,users:_.random(900,1400)+(hot?500:0)};
  hist=_.takeRight([...hist,{t:tick.t,revenue:tick.revenue}],120);
  io.emit('tick',tick);
},1000);

// ---- HTMX partials (server returns HTML fragments)
const row=o=>`<tr><td>#${o.id}</td><td>${esc(o.customer)}</td><td>${esc(o.city)}</td><td>${esc(o.category)}</td><td>$${o.amount}</td></tr>`;
const rows=(q='',r='')=>{q=String(q).toLowerCase();
  return _.take(orders.filter(o=>(!r||o.region===r)&&(!q||(o.customer+o.city+o.category).toLowerCase().includes(q))),10).map(row).join('')||'<tr><td colspan="5" class="muted">No matching orders</td></tr>'};
const alertHtml=()=>alerts.length?alerts.map(a=>`<li class="alert"><b>${esc(a.title)}</b><time>${new Date(a.ts).toLocaleTimeString()}</time><span>${esc(a.msg)}</span></li>`).join(''):'<li class="muted">All clear</li>';
app.get('/partials/orders',(q,r)=>r.send(rows(q.query.q,q.query.region)));
app.post('/partials/orders',(q,r)=>{const c=CITIES.find(x=>x[0]===q.body.city)||CITIES[0];
  orders.unshift(mk({city:c[0],lat:c[1],lon:c[2],region:c[3],customer:String(q.body.customer||'Guest').slice(0,20),amount:Math.max(1,Math.min(+q.body.amount||1,5000))}));r.send(rows())});
app.get('/partials/alerts',(q,r)=>r.send(alertHtml()));
app.post('/partials/alerts/clear',(q,r)=>{alerts=[];r.send(alertHtml())});
app.get('/partials/leaders',(q,r)=>r.send(_(orders).groupBy('customer').map((v,k)=>({k,s:_.sumBy(v,'amount')})).orderBy('s','desc').take(5).map(x=>`<li>${esc(x.k)}<b>$${x.s}</b></li>`).join('')));
// ---- JSON / CSV (used by jQuery)
app.get('/api/history',(q,r)=>r.json(hist));
app.post('/api/alerts',(q,r)=>{alerts=_.take([{title:String(q.body.title).slice(0,60),msg:String(q.body.msg).slice(0,140),ts:Date.now()},...alerts],8);r.json({ok:1})});
const csv=s=>String(s).replace(/[,\r\n"]/g,' ').replace(/^[=+\-@]/,"'$&");
app.get('/api/export.csv',(q,r)=>r.type('text/csv').attachment('orders.csv').send('id,customer,city,category,amount\n'+orders.map(o=>[o.id,csv(o.customer),o.city,o.category,o.amount].join(',')).join('\n')));

// ---- Socket.IO: chat, presence, spike simulator
io.on('connection',s=>{
  s.emit('chat:history',chat);io.emit('presence',io.engine.clientsCount);
  s.on('chat:send',m=>{const text=String(m&&m.text||'').trim().slice(0,200);if(!text)return;
    const x={id:Date.now()+Math.random(),user:String(m.user||'anon').slice(0,16),text};chat=_.takeRight([...chat,x],30);io.emit('chat:msg',x)});
  s.on('simulate:spike',()=>{spike=6});
  s.on('disconnect',()=>io.emit('presence',io.engine.clientsCount));
});
const PORT=process.env.PORT||3000;srv.listen(PORT,()=>console.log('NEXUS running → http://localhost:'+PORT));
