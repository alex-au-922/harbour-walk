import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { visitorPack } from './visitorPack.ts'
import { crowdFile } from '../src/city/visitorFormat.ts'

type Chunk={name:string,bytes:Buffer,files:[string,number][]}
const cap=6*1024*1024
// A scene is an allow-list of public model and material files. It cannot
// contain room state, cookies, messages, local files or private music URLs.
export async function shorePacks(waterfront=true,root=resolve('public')):Promise<Plugin> {
  const chunks:Chunk[]=[]
  const read=(key:string)=>readFileSync(resolve(root,'.'+key))
  let size=0,files:[string,number][]=[],parts:Buffer[]=[]
  const flush=()=>{
    if(!size)return
    const bytes=Buffer.concat(parts)
    const key=createHash('sha256').update(bytes).digest('hex').slice(0,24)
    chunks.push({name:'assets/shore-'+key+'.bin',bytes,files})
    files=[];parts=[];size=0
  }
  const add=(key:string,data=read(key))=>{
    if(data.length>23*1024*1024)throw new Error('Split the source mesh '+key)
    if(size+data.length>cap)flush()
    files.push([key,data.length]);parts.push(data);size+=data.length
  }
  // Generated from this build's avatar code, hair profiles and presets.
  // The full-city build keeps its existing loose-file loading path.
  const visitors=await visitorPack()
  if(!waterfront){
    chunks.push({name:crowdFile.slice(1),bytes:visitors,files:[]})
  }else{
    const layers='/city/bay/layers.bin'
    const rows=JSON.parse(gunzipSync(read(layers)).toString('utf8'))
    if(rows.some((row:any[])=>row[5]||row[7]))
      throw Error('Pack geometry-only surveys with tools/city/mesh_only.py first')
    for(const path of ['blocks','elevation','horizon','bay/shore','bay/trees','bay/paths','bay/fronts','bay/walls'])
      add('/city/'+path+'.bin')
    add(layers,gzipSync(JSON.stringify(rows)))
    flush()
    for(const name of readdirSync(root).filter(x=>/^(?:granite|oak|palm|leaf|complexion|wardrobe|cloth|weave|strand|cast|iris|flora-[a-z0-9-]+)\.webp$/.test(x)).sort())
      add('/'+name)
    flush()
    for(const key of [...new Set<string>(rows.map((r:any[])=>r[0]))].sort()){
      if(!/^[\w-]+\/[\w-]+$/.test(key))throw Error('Unexpected mesh key')
      const path='/city/detail/'+key+'.bin',mesh=read(path)
      if(mesh.length!==mesh.readUInt32LE(0)+4||gunzipSync(mesh.subarray(4)).readUInt16LE(6)!==0)
        throw Error('Unexpected photographic material in '+key)
      add(path,mesh)
    }
    flush()
    add(crowdFile,visitors)
    flush()
  }
  return {
    name:'harbour-waterfront-packs',
    config(){if(waterfront)return {define:{__SHORE_CHUNKS__:JSON.stringify(chunks.map(({name,files})=>['/'+name,files]))}}},
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const chunk=chunks.find(c=>'/'+c.name===req.url)
        if(!chunk)return next()
        res.setHeader('Content-Type','application/octet-stream')
        res.setHeader('Cache-Control','private, no-store')
        res.setHeader('Content-Length',chunk.bytes.length)
        res.end(chunk.bytes)
      })
    },
    generateBundle(){
      for(const chunk of chunks)this.emitFile({type:'asset',fileName:chunk.name,source:chunk.bytes})
      if(!waterfront)return
      // Standalone icon and public path index for attribution / revalidation.
      for(const fileName of ['star.svg','city/bay/paths.bin','harbour-lights.mp3'])
        this.emitFile({type:'asset',fileName,source:read('/'+fileName)})
    },
  }
}
