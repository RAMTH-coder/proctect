import {build} from 'esbuild'
import {readFileSync as read, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const js = await build({absWorkingDir:process.cwd(),entryPoints:['tour.js'],bundle:true,minify:true,write:false,target:'es2020',legalComments:'inline'})
const text = f=>read(f,'utf8')
const markup=text('page.html').replace('/*styles*/',()=>text('style.css'))
  .replace(/asset:([\w-]+\.(ttf|webp|svg))/g,(_,name,ext)=>'data:'+({ttf:'font/ttf',webp:'image/webp',svg:'image/svg+xml'}[ext])+';base64,'+read('../assets/'+name).toString('base64'))
  .replace('/*bundle*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
const licenses=['../assets/Manrope-OFL.txt','../assets/Noto-Sans-Thai-OFL.txt','node_modules/three/LICENSE','node_modules/lenis/LICENSE'].map(text)
writeFileSync('index.html',markup+'\n<!--\n'+licenses.join('\n')+'\n-->')
