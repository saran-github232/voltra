import {build} from 'esbuild'
await build({
 entryPoints:['effects/motion.js','effects/birds.js'],
 bundle:true,format:'esm',target:'es2022',minify:true,legalComments:'inline',
 external:['/birds.js'],outdir:'public'
})
