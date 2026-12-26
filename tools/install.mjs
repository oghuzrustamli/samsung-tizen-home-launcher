// Sends a .wgt to the TV through a TizenBrew Installer that is already running on this computer.
//   node tools/install.mjs build/TvHome.wgt TV_IP
import fs from 'fs';
const [,,file,ip]=process.argv;let ws;
for(let i=0;i<40;i++){try{ws=new WebSocket('ws://127.0.0.1:8091');await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});break}catch{ws=null;await new Promise(r=>setTimeout(r,250))}}
if(!ws){console.log('no installer');process.exit(1)}
let sent=false;const t=setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},40000);
ws.onmessage=e=>{const m=JSON.parse(e.data);console.log(JSON.stringify(m).slice(0,3000));
 if(m.type===6){if(!m.payload.success)process.exit(3);if(!sent){sent=true;setTimeout(()=>ws.send(JSON.stringify({type:7,payload:fs.readFileSync(file).toString('base64')})),1500)}}
 if(m.type===3)process.exit(4);if(m.type===1){clearTimeout(t);process.exit(0)}};
ws.send(JSON.stringify({type:6,payload:ip}));
