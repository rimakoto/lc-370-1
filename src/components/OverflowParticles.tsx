import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CUP_BOTTOM_RADIUS, CUP_TOP_RADIUS, CUP_HEIGHT, CUP_WALL_THICKNESS } from './GlassCup'
import { useWaterStore } from '../store/waterStore'

const MAX_SPLASH_PARTICLES = 400
const MAX_STREAM_PARTICLES = 250
const MAX_DROP_PARTICLES = 150
const GRAVITY = -12
const FLOOR_Y = -1.01

enum ParticleType {
  SPLASH = 0,
  STREAM = 1,
  DROP = 2,
}

interface ParticleData {
  position: THREE.Vector3
  velocity: THREE.Vector3
  life: number
  maxLife: number
  active: boolean
  type: ParticleType
  size: number
  cupLocalAngle: number
  trailing: boolean
}

interface OverflowParticlesProps {
  cupGroupRef: React.RefObject<THREE.Group>
}

function getCupRadiusAtHeight(y: number): number {
  const clampedY = Math.max(0, Math.min(CUP_HEIGHT, y))
  const t = clampedY / CUP_HEIGHT
  return CUP_BOTTOM_RADIUS + (CUP_TOP_RADIUS - CUP_BOTTOM_RADIUS) * Math.pow(t, 1.2)
}

function makeParticles(count: number): ParticleData[] {
  const arr: ParticleData[] = []
  for (let i = 0; i < count; i++) {
    arr.push({
      position: new THREE.Vector3(0, -100, 0),
      velocity: new THREE.Vector3(),
      life: 0,
      maxLife: 0,
      active: false,
      type: ParticleType.SPLASH,
      size: 0.04,
      cupLocalAngle: 0,
      trailing: false,
    })
  }
  return arr
}

function initBuffer(count: number, yOffset = -100): Float32Array {
  const buffer = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    buffer[i * 3 + 1] = yOffset
  }
  return buffer
}

export default function OverflowParticles({ cupGroupRef }: OverflowParticlesProps) {
  const splashPointsRef = useRef<THREE.Points>(null)
  const streamPointsRef = useRef<THREE.Points>(null)
  const dropPointsRef = useRef<THREE.Points>(null)
  const isOverflowing = useWaterStore((s) => s.isOverflowing)

  const splashParticles = useMemo(() => makeParticles(MAX_SPLASH_PARTICLES), [])
  const streamParticles = useMemo(() => makeParticles(MAX_STREAM_PARTICLES), [])
  const dropParticles = useMemo(() => makeParticles(MAX_DROP_PARTICLES), [])

  const splashBuffer = useMemo(() => initBuffer(MAX_SPLASH_PARTICLES), [])
  const streamBuffer = useMemo(() => initBuffer(MAX_STREAM_PARTICLES), [])
  const dropBuffer = useMemo(() => initBuffer(MAX_DROP_PARTICLES), [])

  const splashGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(splashBuffer, 3))
    return geo
  }, [splashBuffer])

  const streamGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(streamBuffer, 3))
    return geo
  }, [streamBuffer])

  const dropGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(dropBuffer, 3))
    return geo
  }, [dropBuffer])

  const splashSpawnIdx = useRef(0)
  const streamSpawnIdx = useRef(0)
  const dropSpawnIdx = useRef(0)

  const cupGroupOffsetY = -CUP_HEIGHT * 0.4

  const worldFromLocal = (localPos: THREE.Vector3, quat: THREE.Quaternion, offsetY: number): THREE.Vector3 => {
    const result = localPos.clone()
    result.y += offsetY
    result.applyQuaternion(quat)
    return result
  }

  const dirWorldFromLocal = (localDir: THREE.Vector3, quat: THREE.Quaternion): THREE.Vector3 => {
    return localDir.clone().applyQuaternion(quat)
  }

  const spawnSplashParticle = (
    angle: number,
    overflowIntensity: number,
    cupQuat: THREE.Quaternion,
    cupPosOffset: number
  ) => {
    const idx = splashSpawnIdx.current
    splashSpawnIdx.current = (splashSpawnIdx.current + 1) % MAX_SPLASH_PARTICLES
    const p = splashParticles[idx]

    const rimR = CUP_TOP_RADIUS - CUP_WALL_THICKNESS * 0.3
    const jitter = (Math.random() - 0.5) * 0.06
    const baseR = rimR + jitter

    const localPos = new THREE.Vector3(
      Math.cos(angle) * baseR,
      CUP_HEIGHT + (Math.random() - 0.5) * 0.02,
      Math.sin(angle) * baseR
    )
    p.position.copy(worldFromLocal(localPos, cupQuat, cupPosOffset))

    const localOutward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
    const localTangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle))

    const outwardSpeed = (0.15 + Math.random() * 0.45) * (0.6 + overflowIntensity * 0.7)
    const verticalSpeed = (0.1 + Math.random() * 0.35) * (0.5 + overflowIntensity * 0.8)
    const tanSpeed = (Math.random() - 0.5) * 0.12

    const localVel = new THREE.Vector3(
      localOutward.x * outwardSpeed + localTangent.x * tanSpeed,
      verticalSpeed,
      localOutward.z * outwardSpeed + localTangent.z * tanSpeed
    )
    p.velocity.copy(dirWorldFromLocal(localVel, cupQuat))

    p.life = 0
    p.maxLife = 0.8 + Math.random() * 1.2
    p.active = true
    p.type = ParticleType.SPLASH
    p.size = 0.02 + Math.random() * 0.045
    p.cupLocalAngle = angle
  }

  const spawnStreamParticle = (
    angle: number,
    overflowIntensity: number,
    cupQuat: THREE.Quaternion,
    cupPosOffset: number
  ) => {
    const idx = streamSpawnIdx.current
    streamSpawnIdx.current = (streamSpawnIdx.current + 1) % MAX_STREAM_PARTICLES
    const p = streamParticles[idx]

    const rimR = CUP_TOP_RADIUS - CUP_WALL_THICKNESS * 0.5
    const angleJitter = (Math.random() - 0.5) * 0.15
    const a = angle + angleJitter

    const localPos = new THREE.Vector3(
      Math.cos(a) * rimR,
      CUP_HEIGHT - 0.005,
      Math.sin(a) * rimR
    )
    p.position.copy(worldFromLocal(localPos, cupQuat, cupPosOffset))
    p.cupLocalAngle = a

    const localOutward = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const slideSpeed = 0.08 + Math.random() * 0.18 * overflowIntensity
    const localVel = new THREE.Vector3(
      localOutward.x * slideSpeed,
      -0.03 - Math.random() * 0.04,
      localOutward.z * slideSpeed
    )
    p.velocity.copy(dirWorldFromLocal(localVel, cupQuat))

    p.life = 0
    p.maxLife = 2.5 + Math.random() * 2.0
    p.active = true
    p.type = ParticleType.STREAM
    p.size = 0.03 + Math.random() * 0.05
    p.trailing = Math.random() < 0.7
  }

  const spawnDropParticle = (
    fromWorldPos: THREE.Vector3,
    angle: number
  ) => {
    const idx = dropSpawnIdx.current
    dropSpawnIdx.current = (dropSpawnIdx.current + 1) % MAX_DROP_PARTICLES
    const p = dropParticles[idx]

    p.position.copy(fromWorldPos)
    p.position.x += (Math.random() - 0.5) * 0.02
    p.position.z += (Math.random() - 0.5) * 0.02

    const spread = 0.04 + Math.random() * 0.06
    const a = angle + (Math.random() - 0.5) * 0.4
    p.velocity.set(
      Math.cos(a) * spread,
      -0.1 - Math.random() * 0.15,
      Math.sin(a) * spread
    )

    p.life = 0
    p.maxLife = 1.8 + Math.random() * 1.5
    p.active = true
    p.type = ParticleType.DROP
    p.size = 0.025 + Math.random() * 0.045
    p.cupLocalAngle = angle
  }

  const updateParticleList = (
    particles: ParticleData[],
    posAttr: THREE.BufferAttribute,
    sizes: Float32Array,
    delta: number,
    cupWorldQuat: THREE.Quaternion,
    invCupQuat: THREE.Quaternion,
    cupPosOffset: number
  ) => {
    const tmpLocal = new THREE.Vector3()
    const tmpWorld = new THREE.Vector3()
    const tmpLocalVel = new THREE.Vector3()

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      if (!p.active) continue

      p.life += delta
      if (p.life >= p.maxLife) {
        p.active = false
        posAttr.setXYZ(i, 0, -100, 0)
        continue
      }

      p.velocity.y += GRAVITY * delta

      if (p.type === ParticleType.STREAM) {
        tmpWorld.copy(p.position)
        tmpLocal.y = -cupPosOffset
        tmpLocal.copy(tmpWorld).add(new THREE.Vector3(0, -cupPosOffset, 0)).applyQuaternion(invCupQuat)

        if (tmpLocal.y > -0.1 && tmpLocal.y < CUP_HEIGHT + 0.1) {
          const cupR = getCupRadiusAtHeight(tmpLocal.y)
          const distFromAxis = Math.sqrt(tmpLocal.x * tmpLocal.x + tmpLocal.z * tmpLocal.z)
          const targetR = cupR + 0.008

          if (distFromAxis > 0.001 && distFromAxis < targetR + 0.2) {
            const radialDir = new THREE.Vector2(tmpLocal.x, tmpLocal.z)
            radialDir.normalize()

            let localTargetR: number
            if (distFromAxis < targetR + 0.02) {
              localTargetR = targetR * (0.97 + Math.random() * 0.03)
            } else {
              localTargetR = targetR + 0.015
            }

            const newLocalX = radialDir.x * localTargetR
            const newLocalZ = radialDir.y * localTargetR
            p.cupLocalAngle = Math.atan2(radialDir.y, radialDir.x)

            tmpLocalVel.copy(p.velocity).applyQuaternion(invCupQuat)

            const radialVel = tmpLocalVel.x * radialDir.x + tmpLocalVel.z * radialDir.y
            const tanDir = new THREE.Vector2(-radialDir.y, radialDir.x)
            const tanVel = tmpLocalVel.x * tanDir.x + tmpLocalVel.z * tanDir.y

            const newRadialVel = Math.max(0, radialVel * 0.05) * 0.2
            const dampedTan = tanVel * (1 - 3.0 * delta)
            const slideDown = -0.4 - Math.abs(tanVel) * 0.25

            tmpLocalVel.x = newRadialVel * radialDir.x + dampedTan * tanDir.x
            tmpLocalVel.z = newRadialVel * radialDir.y + dampedTan * tanDir.y
            tmpLocalVel.y = Math.max(tmpLocalVel.y * 0.65, slideDown)
            tmpLocalVel.y += -0.2 * delta

            p.velocity.copy(tmpLocalVel.applyQuaternion(cupWorldQuat))

            const targetLocal = new THREE.Vector3(newLocalX, tmpLocal.y, newLocalZ)
            const targetWorld = worldFromLocal(targetLocal, cupWorldQuat, cupPosOffset)
            p.position.lerp(targetWorld, Math.min(1, delta * 10))

            if (p.trailing && tmpLocal.y < CUP_HEIGHT * 0.45 && distFromAxis > targetR + 0.04 && Math.random() < 0.06 * delta * 60) {
              const dropSpawnWorld = p.position.clone()
              spawnDropParticle(dropSpawnWorld, p.cupLocalAngle)
            }
          }
        }
      }

      p.position.addScaledVector(p.velocity, delta)

      if (p.position.y < FLOOR_Y + 0.005) {
        if (p.type !== ParticleType.SPLASH && Math.random() < 0.35) {
          for (let k = 0; k < 2; k++) {
            spawnSplashParticle(
              p.cupLocalAngle + (Math.random() - 0.5),
              0.15,
              cupWorldQuat,
              cupPosOffset
            )
          }
        }
        p.active = false
        posAttr.setXYZ(i, 0, -100, 0)
        continue
      }

      posAttr.setXYZ(i, p.position.x, p.position.y, p.position.z)

      const lifeRatio = p.life / p.maxLife
      const fade = 1 - Math.max(0, (lifeRatio - 0.7) / 0.3)
      if (p.type === ParticleType.SPLASH) {
        sizes[i] = p.size * fade
      } else if (p.type === ParticleType.STREAM) {
        sizes[i] = p.size * (0.5 + 0.5 * fade) * (1 + (1 - lifeRatio) * 0.5)
      } else {
        const stretch = 1 + Math.min(1.5, Math.abs(p.velocity.y) * 0.3)
        sizes[i] = p.size * fade * stretch
      }
    }

    posAttr.needsUpdate = true
  }

  const splashSizes = useMemo(() => new Float32Array(MAX_SPLASH_PARTICLES), [])
  const streamSizes = useMemo(() => new Float32Array(MAX_STREAM_PARTICLES), [])
  const dropSizes = useMemo(() => new Float32Array(MAX_DROP_PARTICLES), [])

  useFrame((_, delta) => {
    if (!cupGroupRef.current) return
    const clampedDelta = Math.min(delta, 0.05)

    const { tiltX, tiltZ } = useWaterStore.getState()
    const tiltMag = Math.sqrt(tiltX * tiltX + tiltZ * tiltZ)
    const overflowIntensity = Math.min(1, Math.max(0, (tiltMag - 0.45) / (1.3 - 0.45)))
    const overflowAngle = Math.atan2(tiltZ, tiltX)

    const cupWorldQuat = new THREE.Quaternion()
    cupGroupRef.current.getWorldQuaternion(cupWorldQuat)
    const invCupQuat = cupWorldQuat.clone().invert()

    if (isOverflowing && overflowIntensity > 0) {
      const baseSpawns = Math.ceil(4 * clampedDelta * 60)
      const streamSpawns = Math.ceil(3 * clampedDelta * 60)

      for (let i = 0; i < baseSpawns; i++) {
        const jitter = (Math.random() - 0.5) * 0.25 * overflowIntensity
        spawnSplashParticle(overflowAngle + jitter, overflowIntensity, cupWorldQuat, cupGroupOffsetY)
      }

      for (let i = 0; i < streamSpawns; i++) {
        const jitter = (Math.random() - 0.5) * 0.35
        spawnStreamParticle(overflowAngle + jitter, overflowIntensity, cupWorldQuat, cupGroupOffsetY)
      }
    }

    if (splashPointsRef.current && streamPointsRef.current && dropPointsRef.current) {
      const splashPosAttr = splashGeometry.getAttribute('position') as THREE.BufferAttribute
      const streamPosAttr = streamGeometry.getAttribute('position') as THREE.BufferAttribute
      const dropPosAttr = dropGeometry.getAttribute('position') as THREE.BufferAttribute

      updateParticleList(splashParticles, splashPosAttr, splashSizes, clampedDelta, cupWorldQuat, invCupQuat, cupGroupOffsetY)
      updateParticleList(streamParticles, streamPosAttr, streamSizes, clampedDelta, cupWorldQuat, invCupQuat, cupGroupOffsetY)
      updateParticleList(dropParticles, dropPosAttr, dropSizes, clampedDelta, cupWorldQuat, invCupQuat, cupGroupOffsetY)
    }
  })

  return (
    <group>
      <points ref={splashPointsRef} geometry={splashGeometry}>
        <pointsMaterial
          size={0.04}
          color="#81d4fa"
          transparent
          opacity={0.75}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points ref={streamPointsRef} geometry={streamGeometry}>
        <pointsMaterial
          size={0.05}
          color="#4fc3f7"
          transparent
          opacity={0.82}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>
      <points ref={dropPointsRef} geometry={dropGeometry}>
        <pointsMaterial
          size={0.045}
          color="#29b6f6"
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </group>
  )
}
