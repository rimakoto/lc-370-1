import { useRef, useImperativeHandle, forwardRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useWaterStore } from '../store/waterStore'
import GlassCup from './GlassCup'
import WaterSurface from './WaterSurface'
import OverflowParticles from './OverflowParticles'
import { CUP_HEIGHT } from './GlassCup'

const OVERFLOW_THRESHOLD = 0.45
const OVERFLOW_RATE = 0.14
const SPRING_STIFFNESS = 18
const SPRING_DAMPING = 6.5
const DRAG_RESPONSE = 8

interface CupSceneHandle {
  getGroup: () => THREE.Group | null
}

export type CupSceneProps = Record<string, never>

const CupScene = forwardRef<CupSceneHandle, CupSceneProps>((_, ref) => {
  const cupGroupRef = useRef<THREE.Group>(null)
  const currentTiltX = useRef(0)
  const currentTiltZ = useRef(0)
  const velTiltX = useRef(0)
  const velTiltZ = useRef(0)

  useImperativeHandle(ref, () => ({
    getGroup: () => cupGroupRef.current,
  }))

  const tiltX = useWaterStore((s) => s.tiltX)
  const tiltZ = useWaterStore((s) => s.tiltZ)
  const isDragging = useWaterStore((s) => s.isDragging)
  const waterAmount = useWaterStore((s) => s.waterAmount)
  const isOverflowing = useWaterStore((s) => s.isOverflowing)
  const decreaseWater = useWaterStore((s) => s.decreaseWater)
  const setOverflowing = useWaterStore((s) => s.setOverflowing)
  const isRefilling = useWaterStore((s) => s.isRefilling)

  useFrame((_, delta) => {
    if (!cupGroupRef.current) return

    const clampedDelta = Math.min(delta, 0.05)
    const targetX = isRefilling ? 0 : tiltX
    const targetZ = isRefilling ? 0 : tiltZ

    if (isDragging && !isRefilling) {
      const lerpFactor = DRAG_RESPONSE * clampedDelta
      currentTiltX.current += (targetX - currentTiltX.current) * lerpFactor
      currentTiltZ.current += (targetZ - currentTiltZ.current) * lerpFactor
      velTiltX.current = (targetX - currentTiltX.current) * 2
      velTiltZ.current = (targetZ - currentTiltZ.current) * 2
    } else {
      const ax = -SPRING_STIFFNESS * currentTiltX.current - SPRING_DAMPING * velTiltX.current
      const az = -SPRING_STIFFNESS * currentTiltZ.current - SPRING_DAMPING * velTiltZ.current

      velTiltX.current += ax * clampedDelta
      velTiltZ.current += az * clampedDelta

      currentTiltX.current += velTiltX.current * clampedDelta
      currentTiltZ.current += velTiltZ.current * clampedDelta

      if (
        Math.abs(currentTiltX.current) < 0.0005 &&
        Math.abs(velTiltX.current) < 0.0005
      ) {
        currentTiltX.current = 0
        velTiltX.current = 0
      }
      if (
        Math.abs(currentTiltZ.current) < 0.0005 &&
        Math.abs(velTiltZ.current) < 0.0005
      ) {
        currentTiltZ.current = 0
        velTiltZ.current = 0
      }
    }

    const euler = new THREE.Euler(currentTiltX.current, 0, currentTiltZ.current, 'XYZ')
    cupGroupRef.current.setRotationFromEuler(euler)

    const tiltMag = Math.sqrt(
      currentTiltX.current * currentTiltX.current + currentTiltZ.current * currentTiltZ.current
    )

    const isOverThreshold = tiltMag > OVERFLOW_THRESHOLD && waterAmount > 0.01

    if (isOverThreshold) {
      const overflowIntensity = Math.min(
        1,
        (tiltMag - OVERFLOW_THRESHOLD) / (1.35 - OVERFLOW_THRESHOLD)
      )
      const angularSpeed = Math.sqrt(
        velTiltX.current * velTiltX.current + velTiltZ.current * velTiltZ.current
      )
      const dynamicBoost = 1 + Math.min(1.2, angularSpeed * 0.8)
      decreaseWater(OVERFLOW_RATE * overflowIntensity * dynamicBoost * clampedDelta)
      if (!isOverflowing) setOverflowing(true)
    } else {
      if (isOverflowing) setOverflowing(false)
    }
  })

  return (
    <group>
      <group ref={cupGroupRef} position={[0, -CUP_HEIGHT * 0.4, 0]}>
        <GlassCup />
        <WaterSurface waterAmount={waterAmount} cupGroupRef={cupGroupRef} />
      </group>
      <OverflowParticles cupGroupRef={cupGroupRef} />
    </group>
  )
})

CupScene.displayName = 'CupScene'

export default CupScene
