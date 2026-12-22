import * as THREE from 'three'
import distribution from 'vanta/dist/vanta.birds.min.js'
// Vanta's UMD package exports an ES module namespace under esbuild.
const birds=distribution.default??distribution

export function flock(el){
 const small=matchMedia('(max-width: 760px), (pointer: coarse)').matches
 const effect=birds({el,THREE,backgroundAlpha:0,backgroundColor:0xd6f1e6,
  color1:0x007663,color2:0xe96527,colorMode:'lerp',quantity:small?2:3,
  birdSize:small?2.6:3.4,wingSpan:24,speedLimit:2.4,separation:36,
  mouseControls:false,touchControls:false,gyroControls:false,
  scale:Math.max(1,devicePixelRatio),scaleMobile:Math.max(1.5,devicePixelRatio)})
 const renderer=effect.renderer
 return ()=>{
  try{effect.destroy()}finally{renderer?.dispose();renderer?.forceContextLoss()}
 }
}
