import * as T from 'three'

// Three's sphere test admits many long, low objects behind a narrow lens.
// Keep the original sphere test, then reject only boxes wholly outside a
// clipping plane. Each pass (including reflection and shadow) has its own frustum.
const worldBox=new T.Box3()
function hitBox(frustum){
  if(!frustum.intersectsObject(this))return false
  const box=this.isInstancedMesh?this:this.geometry
  if(!box.boundingBox)box.computeBoundingBox()
  worldBox.copy(box.boundingBox).applyMatrix4(this.matrixWorld).expandByScalar(.05)
  return frustum.intersectsBox(worldBox)
}
export function boundSolids(root){
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.frustumCulled||mesh.morphTargetInfluences)return
    const geo=mesh.geometry
    if((geo.index?.count??geo.attributes.position.count)*mesh.count<3000)return
    if(geo.attributes.contour||mesh.material.isMeshBasicMaterial||
       (mesh.material.isShaderMaterial&&!mesh.isInstancedMesh))return
    mesh.intersectsFrustum=hitBox
  })
}

// Flowers have no shadow or reflection pass. Keep a permanent copy of the
// instance records in planting order. A cell crossing a frustum plane is
// the only time the GPU's compact instance list needs to change.
export function boundFlowers(mesh){
  const matrices=mesh.instanceMatrix,colors=mesh.instanceColor
  const original=matrices.array.slice(),tints=colors.array.slice()
  const grid=new Map(),cells=[]
  const cellSize=8
  const p=new T.Vector3()
  for(let i=0;i<mesh.count;i++){
    p.fromArray(original,16*i+12)
    const key=Math.floor(p.x/cellSize)+','+Math.floor(p.z/cellSize)
    if(!grid.has(key))grid.set(key,{box:new T.Box3(),visible:true})
    const cell=grid.get(key)
    cell.box.expandByPoint(p)
    cells.push(cell)
  }
  // Heads are < 0.17 m in radius. The grass shader adds up to 0.13 m
  // lateral sway and sinks distant heads by up to 2.35 m.
  for(const cell of grid.values()){
    cell.box.expandByScalar(.5)
    cell.box.min.y-=2.35
  }
  mesh.computeBoundingSphere()
  matrices.setUsage(T.DynamicDrawUsage)
  colors.setUsage(T.DynamicDrawUsage)
  mesh.intersectsFrustum=function(frustum){
    if(!frustum.intersectsObject(this))return false
    let changed=false
    for(const cell of grid.values()){
      const visible=frustum.intersectsBox(worldBox.copy(cell.box).applyMatrix4(this.matrixWorld))
      if(visible!==cell.visible){changed=true;cell.visible=visible}
    }
    if(changed){
      let count=0
      for(let i=0;i<cells.length;i++){
        if(!cells[i].visible)continue
        for(let j=0;j<16;j++)matrices.array[16*count+j]=original[16*i+j]
        for(let j=0;j<3;j++)colors.array[3*count+j]=tints[3*i+j]
        count++
      }
      this.count=count
      if(count){
        for(const attr of [matrices,colors]){
          attr.clearUpdateRanges()
          attr.addUpdateRange(0,count*attr.itemSize)
          attr.needsUpdate=true
        }
      }
    }
    return this.count>0
  }
}
