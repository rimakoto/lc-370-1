import { forwardRef, memo, useMemo } from 'react'
import * as THREE from 'three'
import type { Group } from 'three'

export const CUP_BOTTOM_RADIUS = 0.6
export const CUP_TOP_RADIUS = 0.85
export const CUP_HEIGHT = 2.5
export const CUP_WALL_THICKNESS = 0.05

const PROFILE_STEPS = 20
const LATHE_SEGMENTS = 64

const GlassCup = memo(
  forwardRef<Group>((_, ref) => {
    const outerGeometry = useMemo(() => {
      const points: THREE.Vector2[] = []
      for (let i = 0; i <= PROFILE_STEPS; i++) {
        const t = i / PROFILE_STEPS
        const y = t * CUP_HEIGHT
        const r = CUP_BOTTOM_RADIUS + (CUP_TOP_RADIUS - CUP_BOTTOM_RADIUS) * Math.pow(t, 1.2)
        points.push(new THREE.Vector2(r, y))
      }
      return new THREE.LatheGeometry(points, LATHE_SEGMENTS)
    }, [])

    const innerGeometry = useMemo(() => {
      const innerBottom = CUP_BOTTOM_RADIUS - CUP_WALL_THICKNESS
      const innerTop = CUP_TOP_RADIUS - CUP_WALL_THICKNESS
      const points: THREE.Vector2[] = []
      for (let i = PROFILE_STEPS; i >= 0; i--) {
        const t = i / PROFILE_STEPS
        const y = CUP_WALL_THICKNESS + t * (CUP_HEIGHT - CUP_WALL_THICKNESS)
        const r = innerBottom + (innerTop - innerBottom) * Math.pow(t, 1.2)
        points.push(new THREE.Vector2(r, y))
      }
      return new THREE.LatheGeometry(points, LATHE_SEGMENTS)
    }, [])

    const bottomGeometry = useMemo(
      () => new THREE.CircleGeometry(CUP_BOTTOM_RADIUS, LATHE_SEGMENTS),
      []
    )

    const innerFloorGeometry = useMemo(
      () => new THREE.CircleGeometry(CUP_BOTTOM_RADIUS - CUP_WALL_THICKNESS, LATHE_SEGMENTS),
      []
    )

    const rimGeometry = useMemo(
      () => new THREE.TorusGeometry(
        CUP_TOP_RADIUS - CUP_WALL_THICKNESS / 2,
        CUP_WALL_THICKNESS / 2,
        16,
        LATHE_SEGMENTS
      ),
      []
    )

    const glassMaterial = useMemo(
      () =>
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#e8f4fc'),
          transmission: 0.92,
          roughness: 0.03,
          metalness: 0.0,
          ior: 1.5,
          thickness: 0.08,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          envMapIntensity: 1.2,
          clearcoat: 0.8,
          clearcoatRoughness: 0.05,
          attenuationColor: new THREE.Color('#c5e8ff'),
          attenuationDistance: 3.0,
        }),
      []
    )

    return (
      <group ref={ref}>
        <mesh geometry={outerGeometry} material={glassMaterial} />
        <mesh geometry={innerGeometry} material={glassMaterial} />
        <mesh
          geometry={bottomGeometry}
          material={glassMaterial}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <mesh
          geometry={innerFloorGeometry}
          material={glassMaterial}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, CUP_WALL_THICKNESS, 0]}
        />
        <mesh
          geometry={rimGeometry}
          material={glassMaterial}
          position={[0, CUP_HEIGHT, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </group>
    )
  })
)

GlassCup.displayName = 'GlassCup'

export default GlassCup
