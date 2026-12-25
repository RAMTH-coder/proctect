import * as T from 'three'

const tau=2*Math.PI
function canvas(w,h,draw) {
  const el=document.createElement('canvas')
  el.width=w; el.height=h
  draw(el.getContext('2d'),w,h)
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z); parent.add(g);return g
}
function mesh(p,geo,m,x,y,z){
  const o=new T.Mesh(geo,m)
  o.position.set(x,y,z);p.add(o);return o
}
function finish(color,metalness=.2,roughness=.42,options={}){
  return new T.MeshStandardMaterial({color,metalness,roughness,...options})
}
// Separate corner and edge radii keep the cross-section thin, even with broad corners.
function slab(p,w,h,d,r,m,x=0,y=0,z=0,edge=.15){
  const a=w/2,b=h/2
  const s=new T.Shape()
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b)
  s.absarc(a-r,-b+r,r,-tau/4,0)
  s.absarc(a-r,b-r,r,0,tau/4)
  s.absarc(-a+r,b-r,r,tau/4,tau/2)
  s.absarc(-a+r,-b+r,r,tau/2,tau*.75)
  edge=Math.min(edge,d*.48)
  const geo=new T.ExtrudeGeometry(s,{depth:d-2*edge,bevelThickness:edge,bevelSize:edge,bevelSegments:5,curveSegments:10,bevelEnabled:edge>0})
  geo.translate(0,0,-d/2+edge)
  const uv=geo.attributes.uv, pos=geo.attributes.position
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/w+.5,pos.getY(i)/h+.5)
  return mesh(p,geo,m,x,y,z)
}
function disc(p,r,d,m,x,y,z){
  const o=mesh(p,new T.CylinderGeometry(r,r,d,64),m,x,y,z)
  o.rotation.x=Math.PI/2
  return o
}
function label(p,w,h,map,x,y,z){
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z)
}
function environment(){
  const t=canvas(1024,512,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    ;['#eee9df','#848485','#18191d','#68605b','#141418'].forEach((v,i)=>grad.addColorStop(i/4,v))
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    for(const [x,y,a,b,col] of [[30,60,240,130,'#fff'],[340,180,30,170,'#f7efdf'],[570,120,260,70,'#fafafa'],[910,140,44,220,'#ffffff'],[450,0,70,400,'#050507']]){
      c.fillStyle=col;c.fillRect(x,y,a,b)
    }
  })
  t.mapping=T.EquirectangularReflectionMapping
  return t
}
const finishes=[0x373537,0xb59c82,0x263852]
export function createViewer(el){
  const renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true,powerPreference:'low-power'})
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,1600)
  camera.position.z=600
  scene.environment=environment()
  scene.environmentIntensity=1.15
  for(const [x,y,z,c,i] of [[-3,4,3,0xfff7f1,2],[4,0,1,0xffcf98,1],[-3,-1,-1,0xd4e4ff,2.1],[1,3,-3,0xffd5aa,3.2]]){
    const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)
  }
  const grain=canvas(1024,640,(c,w,h)=>{
    const a=c.createImageData(w,h)
    for(let i=0;i<a.data.length;i+=4){a.data[i]=a.data[i+1]=a.data[i+2]=Math.random()*255;a.data[i+3]=255}
    c.putImageData(a,0,0)
  })
  grain.colorSpace=T.NoColorSpace
  // A broad brushed highlight with fine polymer texture, registered to each part.
  const sheen=canvas(1024,640,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,h)
    for(const [at,color] of [[0,'#fafafa'],[.24,'#d6d6d6'],[.54,'#999999'],[.85,'#656565'],[1,'#969696']])grad.addColorStop(at,color)
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    const pixels=c.getImageData(0,0,w,h)
    for(let i=0;i<pixels.data.length;i+=4){
      const v=(Math.random()-.5)*46
      for(let j=0;j<3;j++)pixels.data[i+j]+=v
    }
    c.putImageData(pixels,0,0)
  })
  const graphite=finish(finishes[0],.18,.48,{map:sheen,bumpMap:grain,bumpScale:.18})
  const satin=finish(0x5f5b57,.83,.26)
  const dark=finish(0x171719,.34,.43),rubber=finish(0x0c0c0e,.04,.74)
  const gold=finish(0xe5b789,.86,.26),steel=finish(0xd5cabb,.82,.3)
  const root=group(scene),pivot=group(root),product=group(pivot)
  const base=group(product),tray=group(product),hinge=group(product,0,28,4.4)
  const lid=group(hinge,0,-28,0)
  // Millimetre concept. One ISO ID-1 card travels on the long axis.
  slab(base,92,58,1.6,8,graphite,0,0,-4.5,.54)
  slab(base,92.4,58.4,.26,8,satin,0,0,-3.62,.09)
  for(const y of [-28.2,28.2])slab(base,81,1.9,1.75,.85,dark,-1,y,-2.72)
  slab(base,3,54,1.74,1,dark,-43.6,0,-2.72)
  slab(base,92,58,.84,8,dark,0,0,-1.49)
  const card=group(base,0,0,-2.72)
  const cardFace=canvas(1024,646,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h)
    g.addColorStop(0,'#161e2c');g.addColorStop(.7,'#465164');g.addColorStop(1,'#222837')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.strokeStyle='#c9d3f43d';c.lineWidth=1.2
    for(let i=0;i<32;i++){c.beginPath();c.arc(950,710,170+i*8,0,tau);c.stroke()}
    c.fillStyle='#f1eee5';c.font='bold 36px sans-serif';c.fillText('DEBIT',838,83)
    c.strokeStyle='#eee';c.lineWidth=5
    for(let i=0;i<4;i++){c.beginPath();c.arc(905,286,20+i*13,-.65,.65);c.stroke()}
  })
  slab(card,85.6,53.98,.76,3.18,finish(0xffffff,.25,.32,{map:cardFace}),0,0,0,.09)
  slab(card,13,10,.09,1.6,gold,26,3,.416,.025)
  for(let i=-1;i<=1;i++)slab(card,12.3,.105,.03,.04,satin,26,3+i*2.35,.47,0)
  slab(card,4.5,6.8,.08,1,gold,26,3,.506,.03)
  const lever=group(base,-12,-29.28,-2.6)
  slab(lever,26,2.5,.62,1.2,rubber).rotation.x=Math.PI/2
  const press=group(lever,0,-.51,0)
  slab(press,14,2.18,1.1,1,gold).rotation.x=Math.PI/2
  for(let i=-4;i<=4;i++) slab(press,.2,1.54,.1,.08,satin,i*.94,-.57,0,.03).rotation.x=Math.PI/2

  const insulator=finish(0xf4c48e,.15,.54,{bumpMap:grain,bumpScale:.26,emissive:0x382009})
  const sheet=slab(product,88,54,.8,6,insulator,0,0,-.61)
  slab(tray,92,58,1,8,graphite,0,0,.35,.24)
  slab(tray,89,55,.55,7,satin,0,0,1.01)
  slab(tray,87,53,.65,6,rubber,0,0,1.2)
  for(const y of [-27.9,27.9])slab(tray,80,2,2.6,.9,graphite,0,y,2.15)
  for(const x of [-44.9,44.9])slab(tray,2,46,2.6,.9,graphite,x,0,2.15)
  for(const x of [-38,38])for(const y of [-21,21])disc(tray,8,2.55,graphite,x,y,2.12)
  // Foil packet with crimped edges and a shallow, wrinkled central dome.
  const foilGeometry=new T.PlaneGeometry(51,51,100,100)
  const pos=foilGeometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x)
    const seam=Math.max(Math.abs(x),Math.abs(y))>22
    const ripple=.048*Math.cos(a*21+r*.3+1.3*Math.sin(x*.5))+.058*Math.sin(x*.68+y*.39)
    pos.setZ(i,seam?.075*Math.sin(x*3)*Math.sin(y*3):1.24/(1+Math.exp((r-18)*1.25))+ripple*Math.min(1,r/15))
  }
  foilGeometry.computeVertexNormals()
  const foil=mesh(tray,foilGeometry,finish(0xd9d9d6,.75,.45,{side:T.DoubleSide,transparent:true}),0,0,1.85)
  for(const x of [-35,35])slab(tray,10,46,.6,4,dark,x,0,1.7)
  const coat=slab(lid,87,53,.44,6,insulator,0,0,-.68)
  slab(lid,92.4,58.4,.38,8,satin,0,0,-.29)
  slab(lid,91.2,57.2,2.25,7.8,graphite,0,0,1,.98)
  const logo=canvas(768,160,(c,w,h)=>{
    c.textAlign='center';c.font='800 117px Manrope, sans-serif'
    c.fillStyle='#070608';c.fillText('proctect.',w/2,113)
    c.fillStyle='#bcb5ad';c.fillText('proctect.',w/2,111)
  })
  label(lid,19,4,logo,0,0,2.15)
  for(const x of [-26,26])disc(hinge,1.05,13,satin,x,.25,-.26).rotation.z=Math.PI/2

  const phone=group(pivot,-23,0,-9.6)
  slab(phone,145,69,8.25,11,steel,0,0,0,.84)
  slab(phone,144,68,.52,10.7,finish(0xc9c2b8,.22,.48),0,0,4.01,.24)
  slab(phone,144,68,.42,10.7,dark,0,0,-4.02)
  const island=group(phone,-51.4,-13.7,4.25)
  slab(island,35.4,35.4,2.5,8.9,finish(0xb6ada0,.45,.29),0,0,1.15,.86)
  const glass=finish(0x0c0f18,.8,.21,{envMapIntensity:.17})
  const optics=canvas(160,160,c=>{
    const g=c.createRadialGradient(80,80,0,80,80,79)
    ;['#060717','#131c32','#020412','#13141f','#06070c','#19191d','#050507'].forEach((v,i)=>g.addColorStop(i/6,v))
    c.fillStyle=g;c.fillRect(0,0,160,160)
    for(const [r,start,end,col] of [[27,3.8,5.7,'#739adb'],[19,1,2.6,'#504a85'],[61,3.6,5,'#43404a']]){
      c.beginPath();c.arc(80,80,r,start,end);c.strokeStyle=col;c.lineWidth=3;c.stroke()
    }
  })
  for(const [x,y] of [[-8.8,-8.6],[8.8,-8.6],[0,8.5]]){
    for(const [r,z,m] of [[7.96,2.7,satin],[7.78,3.18,steel],[7.36,3.55,rubber],[6.68,3.64,glass],[3.4,3.73,dark],[2.65,3.78,glass],[1.4,3.83,finish(0x142041,.7,.12)]]){
      disc(island,r,r>7?.62:.1,m,x,y,z)
    }
    mesh(island,new T.CircleGeometry(6.93,64),new T.MeshBasicMaterial({map:optics}),x,y,3.91)
  }
  disc(island,3.1,.25,steel,-12,8.6,2.56)
  disc(island,2.65,.25,finish(0xffeed0),-12,8.6,2.73)
  disc(island,3.05,.25,dark,12,8.6,2.6)
  disc(island,.58,.25,rubber,9.7,14,2.6)
  for(const x of [-52,52])slab(phone,1,6,.18,.45,satin,x,-35.33,0).rotation.x=Math.PI/2
  slab(phone,18,3,.75,1.4,steel,-22,-35.45,0).rotation.x=Math.PI/2

  const contact=canvas(768,512,(c,w,h)=>{
    c.shadowColor='#000c';c.shadowBlur=23;c.shadowOffsetY=5
    c.fillStyle='#000';c.beginPath();c.roundRect(52,48,w-104,h-96,56);c.fill()
  })
  const occlusion=label(phone,104,69,contact,23,0,4.31)
  const cameraShadow=label(phone,41,41,contact,-51.4,-13.7,4.31)
  cameraShadow.material.opacity=.55
  for(const [name,part] of Object.entries({product,phone,base,card,press,tray,foil,hinge,lid,coat,sheet,island})) part.name=name
  const ray=new T.Raycaster()
  const exitOffset=new T.Vector3(),orientation=new T.Quaternion()
  return {
    product,
    hit(x,y){
      ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera)
      return ray.intersectObject(product,true).length>0
    },
    resize(w,h){
      renderer.setPixelRatio(Math.min(devicePixelRatio, w<800?1.8:1.5))
      renderer.setSize(w,h,false)
      Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
      camera.updateProjectionMatrix()
    },
    render(p){
      const scale=p.width/100
      root.scale.setScalar(scale)
      root.position.set(p.x,p.y,0)
      root.rotation.set(p.rx,p.ry,p.rz,'ZXY')
      pivot.rotation.set(p.tiltX,p.tiltY,0)
      graphite.color.setHex(finishes[p.color])
      phone.visible=p.phone<239
      // Slide in from the side behind the holder, never across the copy below.
      orientation.copy(root.quaternion).multiply(pivot.quaternion).invert()
      exitOffset.set(p.phoneSide*p.phone*1.65,-Math.min(p.phone*.34,7),-p.phone).applyQuaternion(orientation)
      phone.position.set(-23,0,-9.6).add(exitOffset)
      occlusion.material.opacity=.8*Math.max(0,1-p.phone/12)
      phone.rotation.y=p.phone*.002
      product.position.x=p.center
      phone.position.x+=p.center
      const gap=p.gap
      base.position.z=-gap*2
      sheet.position.z=-.61-gap
      hinge.position.z=4.4+gap*2
      hinge.rotation.x=-p.open
      coat.position.z=-.68-gap
      foil.material.opacity=Math.max(0,1-gap/6)
      foil.visible=gap<6
      card.position.x=p.card*30
      press.position.x=p.card*5.4
      renderer.render(scene,camera)
    }
  }
}
