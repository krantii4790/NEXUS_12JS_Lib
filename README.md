# NEXUS — Live Ops Command Center
A real-time analytics dashboard that uses 12 JavaScript libraries together.

## Run
    npm install
    npm start        # then open http://localhost:3000

Press **S** (or click "Simulate spike") ~40 s after start to watch the TensorFlow.js model flag an anomaly.

## Where each library is used
| Library | Role |
|---|---|
| React | KPI cards, live order feed, team chat (public/js/app.js) |
| jQuery | toasts, button/keyboard events, $.getJSON/$.post, event bus |
| Alpine.js | theme, pause, sensitivity slider, tabs (index.html) |
| HTMX | orders table + search/filter, new-order form, alerts, leaderboard (HTML partials from server.js) |
| D3.js | animated revenue-by-category treemap |
| Chart.js | live revenue line + AI forecast, region doughnut |
| Three.js | 3D globe with order pulses/arcs (public/js/globe.js) |
| GSAP | intro timeline, animated KPI counters, toast motion |
| Anime.js | SVG logo drawing, feed highlight, anomaly shake |
| Lodash | aggregation/throttle/sampling on client and server |
| Socket.IO | live ticks, chat, presence, spike simulator |
| TensorFlow.js | in-browser neural net: next-value forecast + anomaly detection |

All libraries are served locally from node_modules (no CDN needed after `npm install`).
