const ORIGIN="https://dshark71.github.io";
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization","Content-Type":"application/json","Cache-Control":"no-store"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(url.pathname==="/"||url.pathname==="/health")return json({service:"StickFront Multiplayer",version:"0.8.0",status:"online",rooms:!!env.LOBBY});
  if(url.pathname==="/rooms"||url.pathname==="/join"||url.pathname==="/room")return env.LOBBY.get(env.LOBBY.idFromName("lobby")).fetch(request);
  return json({error:"Not found"},404);
 }
};
export class Lobby {
 constructor(ctx,env){this.ctx=ctx;ctx.blockConcurrencyWhile(async()=>{if(!(await ctx.storage.getAlarm()))await ctx.storage.setAlarm(Date.now()+3600000);});}
 async fetch(request){
  const url=new URL(request.url);
  if(!["GET","POST"].includes(request.method))return json({error:"Method not allowed"},405);
  let body={};
  if(request.method==="POST"){try{const raw=await request.text();if(raw.length>4096)return json({error:"Request too large"},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Invalid JSON"},400);}catch{return json({error:"Invalid JSON"},400);}}
  const now=Date.now(), ttl=3600000;
  const token=()=>crypto.randomUUID();
  return this.ctx.storage.transaction(async tx=>{
   if(url.pathname==="/rooms"&&request.method==="POST"){
    const last=await tx.get("createRate")||{time:now,count:0};
    if(now-last.time>60000){last.time=now;last.count=0;}
    if(last.count>=30)return json({error:"Please try again later"},429);
    last.count++;await tx.put("createRate",last);
    let code;do{code=crypto.randomUUID().replace(/-/g,"").slice(0,8).toUpperCase();}while(await tx.get("room:"+code));
    const host=token(), room={code,host,guest:null,created:now,expires:now+ttl};
    await tx.put("room:"+code,room);
    return json({code,token:host,seat:0,expires:room.expires},201);
   }
   const code=String(body.code??url.searchParams.get("code")??"").toUpperCase();
   if(!/^[A-F0-9]{8}$/.test(code))return json({error:"Invalid room code"},400);
   const key="room:"+code,room=await tx.get(key);
   if(!room||room.expires<=now){if(room)await tx.delete(key);return json({error:"Room not found or expired"},404);}
   if(url.pathname==="/join"&&request.method==="POST"){
    if(room.guest)return json({error:"Room full"},409);
    room.guest=token();await tx.put(key,room);
    return json({code,token:room.guest,seat:1,expires:room.expires});
   }
   if(url.pathname==="/room"&&request.method==="GET"){
    const auth=request.headers.get("Authorization")||"";
    if(auth!=="Bearer "+room.host&&(!room.guest||auth!=="Bearer "+room.guest))return json({error:"Unauthorized"},401);
    return json({code,players:room.guest?2:1,expires:room.expires});
   }
   return json({error:"Method not allowed"},405);
  });
 }
 async alarm(){
  const rooms=await this.ctx.storage.list({prefix:"room:"});const now=Date.now();
  for(const [key,room] of rooms)if(room.expires<=now)await this.ctx.storage.delete(key);
  await this.ctx.storage.setAlarm(now+3600000);
 }
}