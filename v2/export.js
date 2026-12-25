// Optional standalone GLB of the concept in metres. Keeps the hinge and slider pivots.
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, Quaternion, Euler} from 'three'
import {createViewer} from './model.js'
export async function exportProduct(){
  const {product}=createViewer(document.createElement('canvas'))
  product.scale.setScalar(.001)
  const animations=[
    new AnimationClip('Card',2,[
      new VectorKeyframeTrack('card.position',[0,.5,1.45,2],[0,0,-2.72,30,0,-2.72,30,0,-2.72,0,0,-2.72]),
      new VectorKeyframeTrack('press.position',[0,.5,1.45,2],[0,-.51,0,5.4,-.51,0,5.4,-.51,0,0,-.51,0])
    ]),
    new AnimationClip('Lid',3,[
      new QuaternionKeyframeTrack('hinge.quaternion',[0,.9,2.1,3],[0,-1.83,-1.83,0].flatMap(x=>new Quaternion().setFromEuler(new Euler(x,0,0)).toArray()))
    ])
  ]
  const bytes=await new GLTFExporter().parseAsync(product,{binary:true,animations,trs:true})
  const link=document.createElement('a')
  link.download='proctect.glb'
  link.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
  link.click()
}
