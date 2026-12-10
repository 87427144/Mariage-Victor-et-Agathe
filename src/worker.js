const JSON_HEADERS = {"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:JSON_HEADERS});}
function safeName(name){return (name||"photo").normalize("NFKD").replace(/[^\w.-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,90)||"photo";}
function authorized(request,env){return Boolean(env.ADMIN_PASSWORD)&&(request.headers.get("authorization")||"")===`Bearer ${env.ADMIN_PASSWORD}`;}
async function counterRequest(env,path,method="GET"){const id=env.VISITOR_COUNTER.idFromName("site-global");return env.VISITOR_COUNTER.get(id).fetch(`https://visitor-counter${path}`,{method});}
export default {
 async fetch(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(path==="/api/auth"&&request.method==="POST"){if(!authorized(request,env))return json({error:"Mot de passe incorrect."},401);return json({authenticated:true});}
  if(path==="/api/stats"&&request.method==="GET"){
   if(!authorized(request,env))return json({error:"Accès administrateur refusé."},401);
   try{const response=await counterRequest(env,"/stats");const stats=await response.json();const listed=await env.PHOTOS.list({limit:1000});return json({...stats,photos:listed.objects.length});}
   catch{return json({error:"Statistiques momentanément indisponibles."},503);}
  }
  if(path==="/api/photos"&&request.method==="GET"){
   const listed=await env.PHOTOS.list({limit:1000});
   return json({photos:listed.objects.map(obj=>({key:obj.key,name:obj.customMetadata?.originalName||obj.key.split("/").pop(),uploaded:obj.uploaded,url:`/media/${encodeURIComponent(obj.key)}`}))});
  }
  if(path==="/api/upload"&&request.method==="POST"){
   if(!authorized(request,env))return json({error:"Accès administrateur refusé."},401);
   const form=await request.formData(),entries=form.getAll("photos").filter(v=>v&&typeof v.arrayBuffer==="function");
   if(!entries.length)return json({error:"Aucune photo sélectionnée."},400);
   const uploaded=[];
   for(const file of entries){if(!file.type?.startsWith("image/"))continue;const key=`${Date.now()}-${crypto.randomUUID()}-${safeName(file.name)}`;await env.PHOTOS.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:file.type},customMetadata:{originalName:file.name}});uploaded.push(key);}
   return json({uploaded});
  }
  if(path.startsWith("/api/delete/")&&request.method==="DELETE"){if(!authorized(request,env))return json({error:"Accès administrateur refusé."},401);await env.PHOTOS.delete(decodeURIComponent(path.slice("/api/delete/".length)));return json({deleted:true});}
  if(path.startsWith("/media/")&&request.method==="GET"){
   const object=await env.PHOTOS.get(decodeURIComponent(path.slice("/media/".length)));
   if(!object)return new Response("Photo introuvable",{status:404});
   const headers=new Headers();object.writeHttpMetadata(headers);headers.set("etag",object.httpEtag);headers.set("cache-control","public, max-age=86400");return new Response(object.body,{headers});
  }
  if(request.method==="GET"&&(path==="/"||path==="/index.html")){try{await counterRequest(env,"/increment","POST");}catch{/* Analytics must never prevent the site from loading. */}}
  return env.ASSETS.fetch(request);
 }
};
export class VisitorCounter {
 constructor(state){this.state=state;}
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==="/increment"&&request.method==="POST"){
   const today=new Date().toISOString().slice(0,10);
   const result=await this.state.storage.transaction(async txn=>{
    const total=(await txn.get("total"))||0,storedDay=await txn.get("day"),todayCount=storedDay===today?((await txn.get("today"))||0):0;
    const nextTotal=total+1,nextToday=todayCount+1;
    await txn.put({total:nextTotal,day:today,today:nextToday});return {total:nextTotal,today:nextToday,date:today};
   });
   return json(result);
  }
  if(url.pathname==="/stats"&&request.method==="GET"){
   const today=new Date().toISOString().slice(0,10),data=await this.state.storage.get(["total","day","today"]);
   return json({totalVisits:data.total||0,todayVisits:data.day===today?(data.today||0):0,date:today});
  }
  return new Response("Not found",{status:404});
 }
}