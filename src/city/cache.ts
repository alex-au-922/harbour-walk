// Only the static waterfront is cached. The authenticated HTML/room socket
// is always opened normally. No service worker can intercept an owner login.
type Bundle=[string,[string,number][]]
declare const __SHORE_CHUNKS__:Bundle[]
const chunks:Bundle[]=typeof __SHORE_CHUNKS__==='undefined'?[]:__SHORE_CHUNKS__
const version='harbour-walk.waterfront.v1'
const files=new Map<string,Blob>()
let saved=0,total=0,reused=0,available=false
let loading:AbortController|undefined
export function cacheInfo(){return {saved,total,reused,available,files:files.size}}
export function megabytes(bytes:number){return (bytes/1e6).toFixed(1)+' MB'}

export async function clearWaterfront(){
  // Only remove this game's cache. The current visit retains references to
  // its compressed blobs and the count of bytes reused on entry.
  if(typeof caches!=='undefined')await caches.delete(version)
  saved=0
}

async function matches(data:Blob,name:string,size:number){
  if(data.size!==size)return false
  if(!globalThis.crypto?.subtle)return true
  const sum=await crypto.subtle.digest('SHA-256',await data.arrayBuffer())
  const id=Array.from(new Uint8Array(sum,0,12),n=>n.toString(16).padStart(2,'0')).join('')
  return name==='/assets/shore-'+id+'.bin'
}

export async function preload(progress:(done:number,total:number,reused:number)=>void,
                              manifest:Bundle[]=chunks) {
  loading?.abort()
  const job=new AbortController()
  loading=job
  const {signal}=job
  let cache:Cache|undefined
  saved=total=reused=0
  files.clear()
  try{cache=await caches.open(version)}catch{/* Private browsing may deny storage. */}
  signal.throwIfAborted()
  available=!!cache
  let loaded=0
  const sizes=manifest.map(([,items])=>items.reduce((sum,[,n])=>sum+n,0))
  total=sizes.reduce((a,b)=>a+b,0)
  progress(0,total,0)
  const names=new Set(manifest.map(([name])=>name))
  let current=0
  async function load(){
    while(current<manifest.length){
      signal.throwIfAborted()
      const i=current++,[name,items]=manifest[i]
      let blob:Blob|undefined
      if(cache){
        try{
          const cached=await cache.match(name)
          if(cached){
            const data=await cached.blob()
            if(await matches(data,name,sizes[i]))blob=data
            else if(!signal.aborted)await cache.delete(name)
          }
        }catch{/* The origin might have evicted an entry. */}
      }
      const hit=!!blob
      let persisted=hit
      if(!blob){
        for(let retry=0;retry<2&&!blob;retry++){
          signal.throwIfAborted()
          try{
            const response=await fetch(name,{cache:'no-store',redirect:'error',credentials:'same-origin',signal})
            if(!response.ok)throw Error('Unable to read '+name)
            const data=await response.blob()
            if(!await matches(data,name,sizes[i]))throw Error('Incomplete scene data')
            blob=data
          }catch(error){if(retry)throw error}
        }
        if(!blob)throw Error('Missing waterfront pack')
        if(cache&&!signal.aborted){
          try{
            await cache.put(name,new Response(blob))
            persisted=true
          }catch{/* Low disk space. The active visit can still use the data. */}
        }
      }
      // Cache reads and writes can finish after a sibling has failed.
      // Publish counters, files and progress together for this visit only.
      signal.throwIfAborted()
      if(persisted)saved+=blob.size
      if(hit)reused+=blob.size
      // A slice is a range of the compressed data. No image decoding or
      // buffer upload happens for a building hidden on the opposite shore.
      let offset=0
      for(const [key,bytes] of items){
        files.set(key,blob.slice(offset,offset+bytes,key.endsWith('.webp')?'image/webp':'application/octet-stream'))
        offset+=bytes
      }
      loaded+=blob.size
      progress(loaded,total,reused)
    }
  }
  try{await Promise.all([load(),load(),load()])}
  catch(error){job.abort();throw error}
  if(cache&&manifest.length)try{
    for(const request of await cache.keys()){
      if(signal.aborted)break
      if(!names.has(new URL(request.url).pathname))await cache.delete(request)
    }
  }catch{/* A failed cleanup is harmless. */}
  signal.throwIfAborted()
  loading=undefined
}

export async function sceneFile(url:string,options?:RequestInit){
  options?.signal?.throwIfAborted()
  const blob=files.get(url)
  if(blob)return new Response(blob)
  if(!chunks.length)return fetch(url,options)
  throw new Error('File missing from waterfront index: '+url)
}
// CSS backgrounds resolve lazily, so retain a single URL for the life of
// this page. Like the other in-memory assets it survives a disk cache clear.
export function wardrobeImage(){
  const file=files.get('/wardrobe.webp')
  if(file)return URL.createObjectURL(file)
  if(!chunks.length)return '/wardrobe.webp'
  throw new Error('Wardrobe sheet missing from waterfront index')
}
export async function sceneTexture<T>(loader:{loadAsync:(url:string)=>Promise<T>},name:string):Promise<T>{
  const blob=files.get(name)
  if(!blob){
    if(!chunks.length)return loader.loadAsync(name)
    throw new Error('Texture missing from waterfront index: '+name)
  }
  const url=URL.createObjectURL(blob)
  try{return await loader.loadAsync(url)}finally{URL.revokeObjectURL(url)}
}

