import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {boundFlowers,boundSolids} from '../visibility.js'

function volume(x,y,z,half){
 const box=new T.Box3(new T.Vector3(x-half,y-half,z-half),new T.Vector3(x+half,y+half,z+half))
 const volume=new T.Frustum()
 for(const axis of [0,1,2]){
   const n=new T.Vector3().setComponent(axis,1)
   volume.planes[axis*2].set(n,-box.min.getComponent(axis))
   volume.planes[axis*2+1].set(n.negate(),box.max.getComponent(axis))
 }
 return volume
}

test('flowers keep original order, colours and full sway as visible cells change',()=>{
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),5)
 for(const [i,x] of [0,72,1,55,71].entries()){
   mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,2,0))
   mesh.setColorAt(i,new T.Color(i,0,0))
 }
 boundFlowers(mesh)
 const visible=(x,y,half)=>{
   const hit=mesh.intersectsFrustum(volume(x,y,0,half))
   return hit?mesh.count:0
 }
 assert.equal(visible(30,2,.5),0)
 const positions=()=>Array.from({length:mesh.count},(_,i)=>[mesh.instanceMatrix.array[16*i+12],mesh.instanceColor.getX(i)])
 assert.equal(visible(.13,-.35,.01),2)
 assert.deepEqual(positions(),[[0,0],[1,2]])
 const version=mesh.instanceMatrix.version
 visible(1,2,1)
 assert.equal(mesh.instanceMatrix.version,version)
 mesh.position.x=2304;mesh.updateMatrixWorld()
 visible(2376,2,1)
 assert.deepEqual(positions(),[[72,1],[71,4]])
 visible(2304,2,100)
 assert.deepEqual(positions(),[[0,0],[72,1],[1,2],[55,3],[71,4]])
})

test('box test rejects empty parts of a bounding sphere and respects parent motion',()=>{
 const root=new T.Group()
 const solid=new T.Mesh(new T.BoxGeometry(100,1,1,20,20,20),new T.MeshLambertMaterial())
 root.add(solid)
 boundSolids(root)
 assert.equal(solid.intersectsFrustum(volume(0,20,0,2)),false)
 root.rotation.z=Math.PI/2
 root.updateMatrixWorld()
 assert.equal(solid.intersectsFrustum(volume(0,20,0,2)),true)
})
