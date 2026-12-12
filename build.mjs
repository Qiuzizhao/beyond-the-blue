import {build} from 'esbuild'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const pages=process.argv.includes('--pages')
const out=pages?'dist':'.'
const withScore=existsSync('soundtrack.m4a')
if(pages&&!withScore)throw new Error('GitHub Pages 发布需要 soundtrack.m4a，请先恢复电影配乐。')
const bundle=await build({
  entryPoints:['main.js'],bundle:true,format:'iife',minify:true,write:false,
  loader:{'.webp':'dataurl','.bin':'binary','.mp3':'binary'},
  define:{__FILM_SCORE__:withScore?JSON.stringify('data:audio/mp4;base64,'+readFileSync('soundtrack.m4a','base64')):'null'},
  target:'es2020',legalComments:'inline'
})
const license=readFileSync('node_modules/three/LICENSE','utf8')
let template=readFileSync('shell.html','utf8')
if(!withScore)template=template.replace('音乐　《老人と海》　ヨルシカ','海风 · 浪声 · 铁道').replaceAll('电影配乐','声音')
const html=template.replace('</head>','<!--\n'+license+'\n-->\n</head>').replace('/*BUNDLE*/',()=>bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'index.html'),html)
writeFileSync(join(out,'Beyond-the-Blue-Sunset.html'),html.replace('<body>','<body data-sunset>'))
console.log(out, (Buffer.byteLength(html)/1048576).toFixed(2), 'MiB',withScore?'film score':'soundscape')
