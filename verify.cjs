const fs=require('node:fs'), crypto=require('node:crypto');
const map=JSON.parse(fs.readFileSync('handoff-sha256.json','utf8'));
for (const [file,expected] of Object.entries(map)) {
 if(!fs.existsSync(file)||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==expected){
  console.error('Missing or changed:',file);process.exitCode=1;
 }
}
if(!process.exitCode){
 const api=require('./driver/program.cjs');
 for(const rate of ['4','2'])for(const img of api.inventory(rate))console.log(rate+' Mbps',img.role,img.size);
 console.log('PASS',Object.keys(map).length,'files');
}
