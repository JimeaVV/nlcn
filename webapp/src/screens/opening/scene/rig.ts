import { PerspectiveCamera, Vector3 } from 'three'
import { smooth } from '../story'
import { framed, type Pose, type V3, walkPose } from './poses'

/** The bowl on the counter: centre of its rim, and metres for one unit of the layer pictures. */
export const BOWL: V3 = [1.66, 5.32, 1.112]
export const UNIT = 0.135

/** The alley is modelled x right, y down the alley, z up; three.js wants y up. */
export const toWorld = (x: number, y: number, z: number, out = new Vector3()) => out.set(x, z, -y)

/** The camera of the walk. Needs no GPU, so the framing at its end is known without the alley. */
export class Rig {
  readonly camera = new PerspectiveCamera(40, 1, 0.03, 160)
  readonly eye = new Vector3()
  /** From the camera to the bowl along the ground, and to its right. */
  readonly ahead = new Vector3()
  readonly right = new Vector3()
  pose: Pose = framed(walkPose(0), 1)
  distance = 1
  private time = 0

  update(path: number, aspect: number, pointer: { x: number; y: number }, dt: number, sway: boolean) {
    this.time += dt
    const pose = (this.pose = framed(walkPose(path), aspect))
    const eye = new Vector3(...pose.p)
    const target = new Vector3(...pose.t)
    const forward = target.clone().sub(eye)
    const distance = (this.distance = forward.length())
    const right = new Vector3(forward.y, -forward.x, 0).normalize()
    // Hands are still once the bowl fills the picture: the layers take over there.
    const free = 1 - smooth(0.6, 0.8, path)
    const reach = Math.min(0.34, distance * 0.05) * free
    const breath = (sway ? distance * 0.4 : 0) * free
    eye.addScaledVector(right, pointer.x * reach + Math.sin(this.time * 0.43) * 0.006 * breath)
    eye.z = Math.max(0.25, eye.z - pointer.y * reach * 0.45 + Math.sin(this.time * 0.61) * 0.004 * breath)
    this.eye.copy(eye)

    const { camera } = this
    toWorld(eye.x, eye.y, eye.z, camera.position)
    camera.up.set(0, 1, 0)
    camera.lookAt(toWorld(target.x, target.y, target.z))
    camera.aspect = aspect
    camera.fov = pose.fov
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = -pose.sx
    camera.projectionMatrix.elements[9] = -pose.sy
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()

    const x = BOWL[0] - eye.x
    const y = BOWL[1] - eye.y
    const length = Math.max(Math.hypot(x, y), 1e-3)
    toWorld(x / length, y / length, 0, this.ahead)
    toWorld(y / length, -x / length, 0, this.right)
  }

  /** The bowl on screen: rim centre in clip space, and half its width there (NDC, x). */
  bowl() {
    const centre = toWorld(...BOWL)
    const edge = centre.clone().addScaledVector(this.right, UNIT).project(this.camera)
    centre.project(this.camera)
    return { x: centre.x, y: centre.y, unit: Math.abs(edge.x - centre.x) }
  }
}

