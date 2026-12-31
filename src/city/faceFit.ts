// This one-use module worker dies on success, cancellation or error. Only
// seven slider positions leave the worker. No frame is posted to the page.
import {FaceLandmarker} from '@mediapipe/tasks-vision'
import factoryURL from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import binaryURL from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'
import modelURL from '../models/face_landmarker.task?url'
import type {Body} from '../avatar.ts'
import {fitPhoto,type FitResult} from './photoSculpt.ts'

async function measure(image:Blob,body:Body):Promise<FitResult>{
  let bitmap:ImageBitmap|undefined,detector:FaceLandmarker|undefined
  try{
    try{
      bitmap=await createImageBitmap(image,{imageOrientation:'from-image'})
      if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>54_000_000)return {error:'decode'}
      if(Math.min(bitmap.width,bitmap.height)<128)return {error:'small'}
    }catch{return {error:'decode'}}
    const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height))
    const w=Math.round(bitmap.width*scale),h=Math.round(bitmap.height*scale)
    const view=new OffscreenCanvas(w,h)
    const context=view.getContext('2d',{willReadFrequently:true})
    if(!context)return {error:'load'}
    context.drawImage(bitmap,0,0,w,h)
    bitmap.close()
    bitmap=undefined
    // ES module workers cannot importScripts. Register the unmodified
    // upstream ES module factory, then pass the same-origin binary URL.
    const {default:factory}=await import(/* @vite-ignore */ factoryURL)
    // The ESM loader's fallback debug callback is block-scoped in
    // 0.10.34. Keep diagnostics inside this worker. The CPU delegate
    // announces successful startup on stderr on every invocation.
    function printErr(message:string){
      if(!message.startsWith('INFO: Created TensorFlow Lite XNNPACK'))console.warn(message)
    }
    Object.assign(self,{
      ModuleFactory:(settings:object)=>factory(Object.assign(settings,{printErr})),
      custom_dbg:()=>{},
    })
    detector=await FaceLandmarker.createFromOptions({wasmLoaderPath:'',wasmBinaryPath:binaryURL},{
      baseOptions:{modelAssetPath:modelURL,delegate:'CPU'},
      runningMode:'IMAGE',numFaces:2,
      outputFacialTransformationMatrixes:true,
      outputFaceBlendshapes:false,
    })
    bitmap=view.transferToImageBitmap()
    const output=detector.detect(bitmap)
    if(!output.faceLandmarks.length)return {error:'empty'}
    if(output.faceLandmarks.length>1)return {error:'two'}
    return fitPhoto(output.faceLandmarks[0],w,h,body,output.facialTransformationMatrixes[0]?.data)
  }finally{
    bitmap?.close()
    detector?.close()
  }
}
self.onmessage=async(event:MessageEvent<{image:Blob,body:Body}>)=>{
  const {image,body}=event.data
  let result:FitResult
  try{result=await measure(image,body)}
  catch{result={error:'load'}}
  self.postMessage(result)
}
