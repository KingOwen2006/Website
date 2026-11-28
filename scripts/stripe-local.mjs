import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadEnv} from 'vite';
const root=fileURLToPath(new URL('../',import.meta.url));
const config=loadEnv('development',root,'');
if(!config.STRIPE_SECRET_KEY?.startsWith('rk_live_'))throw Error('Missing local restricted live key');
const cli=fileURLToPath(new URL('../node_modules/@stripe/cli/bin/shim.js',import.meta.url));
const child=spawn(process.execPath,[cli,'listen','--live','--events','checkout.session.completed,checkout.session.async_payment_succeeded','--forward-to','http://127.0.0.1:5173/api/stripe-webhook','--skip-update'],{cwd:root,env:{...process.env,STRIPE_API_KEY:config.STRIPE_SECRET_KEY},windowsHide:true});
let configured=false;
function processLine(line){
  const secret=line.match(/whsec_[A-Za-z0-9]+/)?.[0];
  if(secret&&!configured){const path=new URL('../.env.local',import.meta.url);let content=readFileSync(path,'utf8');content=content.split(/\r?\n/).filter(l=>!l.startsWith('STRIPE_WEBHOOK_SECRET=')).join('\n').replace(/\n*$/,'\n')+`STRIPE_WEBHOOK_SECRET=${secret}\n`;writeFileSync(path,content,{mode:0o600});configured=true;console.log('Local Stripe webhook signing secret configured.');}
  const safe=line.replace(/(?:whsec_|(?:rk|sk|pk)_(?:live|test)_)[A-Za-z0-9]+/g,'[redacted]');
  if(safe.trim())console.log(safe);
}
for(const stream of [child.stdout,child.stderr]){let pending='';stream.setEncoding('utf8');stream.on('data',chunk=>{pending+=chunk;const lines=pending.split('\n');pending=lines.pop()??'';lines.forEach(processLine);});stream.on('end',()=>{if(pending)processLine(pending);});}
child.on('error',()=>{console.log('Stripe local listener could not start.');process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
process.on('SIGINT',()=>child.kill());
