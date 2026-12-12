// A vehicle's place in the world: position, orientation, velocity and speed, in metres and seconds. Every
// controller (the road car today, the jet next) writes one of these each step; the course, the minimap, the
// camera and the race standings only ever read it, so they work the same whatever the vehicle is.
import {T} from '../lib.js'
const up=new T.Vector3(0,1,0)
export function body(){return {pos:new T.Vector3(),quat:new T.Quaternion(),vel:new T.Vector3(),speed:0,yaw:0,pitch:0,roll:0,
  // Filled in by the course: laps completed plus distance round the lap, and the gate it was last nearest.
  progress:0,lap:0,gate:0}}
// Points a body along yaw (radians, 0 = facing -z, as three.js cameras do), with optional pitch and roll.
export function orient(b,yaw,pitch=0,roll=0){b.yaw=yaw;b.pitch=pitch;b.roll=roll;b.quat.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))}
// The direction the body is facing.
export function forward(b,out=new T.Vector3()){return out.set(0,0,-1).applyQuaternion(b.quat)}
export {up}
