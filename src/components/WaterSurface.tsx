import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CUP_BOTTOM_RADIUS,
  CUP_TOP_RADIUS,
  CUP_HEIGHT,
  CUP_WALL_THICKNESS,
} from './GlassCup'

interface WaterSurfaceProps {
  waterAmount: number
  cupGroupRef: React.RefObject<THREE.Group>
}

const WAVE_COUNT = 5
const BASE_WATER_COLOR = new THREE.Color('#4fc3f7')
const DEEP_WATER_COLOR = new THREE.Color('#0288d1')

const waterVertexShader = `
  uniform float uTime;
  uniform float uWaveAmplitude;
  uniform float uSloshX;
  uniform float uSloshZ;
  uniform float uTiltMag;
  
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  varying vec2 vUv;
  
  void main() {
    vUv = uv;
    vec3 pos = position;
    
    float dist = length(pos.xz);
    float normalizedDist = dist / 0.85;
    
    float wave = 0.0;
    for (int i = 0; i < ${WAVE_COUNT}; i++) {
      float fi = float(i);
      float angle = fi * 1.2566 + uTime * (0.5 + fi * 0.3);
      float dirX = cos(angle);
      float dirZ = sin(angle);
      float freq = 3.0 + fi * 2.0;
      float phase = uTime * (1.5 + fi * 0.7);
      float amp = uWaveAmplitude * (1.0 - fi * 0.15);
      wave += sin(pos.x * dirX * freq + pos.z * dirZ * freq + phase) * amp;
    }
    
    float slosh = uSloshX * pos.x + uSloshZ * pos.z;
    slosh *= (1.0 + uTiltMag * 2.0);
    
    float edgeDamp = 1.0 - smoothstep(0.6, 0.95, normalizedDist);
    wave *= mix(0.8, 1.2, edgeDamp);
    slosh *= (1.0 - smoothstep(0.85, 0.98, normalizedDist) * 0.5);
    
    pos.y += wave + slosh;
    vHeight = pos.y;
    
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    
    vNormal = normalize(normalMatrix * normal);
    
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const waterFragmentShader = `
  uniform vec3 uWaterColor;
  uniform vec3 uDeepColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uFresnelPower;
  
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  varying vec2 vUv;
  
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 normal = normalize(vNormal);
    
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), uFresnelPower);
    
    float heightFactor = smoothstep(-0.05, 0.08, vHeight);
    vec3 color = mix(uDeepColor, uWaterColor, heightFactor);
    
    float highlight = pow(max(dot(reflect(-viewDir, normal), vec3(0.0, 1.0, 0.0)), 0.0), 32.0);
    color += highlight * 0.6;
    
    color += fresnel * vec3(0.3, 0.6, 0.9) * 0.4;
    
    float ripple = sin(vUv.x * 30.0 + uTime * 3.0) * sin(vUv.y * 25.0 + uTime * 2.5);
    color += ripple * 0.02;
    
    float alpha = uOpacity + fresnel * 0.3;
    alpha = min(alpha, 0.92);
    
    gl_FragColor = vec4(color, alpha);
  }
`

const volumeVertexShader = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  
  void main() {
    vec3 pos = position;
    vHeight = pos.y;
    
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const volumeFragmentShader = `
  uniform vec3 uWaterColor;
  uniform vec3 uDeepColor;
  uniform float uOpacity;
  
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vHeight;
  
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 normal = normalize(vNormal);
    
    float depthFactor = smoothstep(0.0, 1.5, vHeight);
    vec3 color = mix(uDeepColor * 0.7, uWaterColor * 0.85, depthFactor);
    
    float rim = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.5);
    color += rim * vec3(0.2, 0.5, 0.8) * 0.35;
    
    float alpha = mix(uOpacity * 0.45, uOpacity * 0.8, rim);
    
    gl_FragColor = vec4(color, alpha);
  }
`

export default function WaterSurface({ waterAmount, cupGroupRef }: WaterSurfaceProps) {
  const surfaceMeshRef = useRef<THREE.Mesh>(null)
  const volumeMeshRef = useRef<THREE.Mesh>(null)

  const waterY = CUP_WALL_THICKNESS + waterAmount * (CUP_HEIGHT - CUP_WALL_THICKNESS) * 0.9

  const sloshVelX = useRef(0)
  const sloshVelZ = useRef(0)
  const sloshX = useRef(0)
  const sloshZ = useRef(0)
  const prevTiltX = useRef(0)
  const prevTiltZ = useRef(0)
  const waveEnergy = useRef(0)

  const innerRadiusAtWaterLevel = useMemo(() => {
    const heightRatio = waterY / CUP_HEIGHT
    const outerRadius = CUP_BOTTOM_RADIUS + (CUP_TOP_RADIUS - CUP_BOTTOM_RADIUS) * Math.pow(heightRatio, 1.2)
    return outerRadius - CUP_WALL_THICKNESS
  }, [waterY])

  const surfaceUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWaterColor: { value: BASE_WATER_COLOR.clone() },
      uDeepColor: { value: DEEP_WATER_COLOR.clone() },
      uOpacity: { value: 0.75 },
      uWaveAmplitude: { value: 0.008 },
      uSloshX: { value: 0 },
      uSloshZ: { value: 0 },
      uTiltMag: { value: 0 },
      uFresnelPower: { value: 3.0 },
    }),
    []
  )

  const volumeUniforms = useMemo(
    () => ({
      uWaterColor: { value: BASE_WATER_COLOR.clone() },
      uDeepColor: { value: DEEP_WATER_COLOR.clone() },
      uOpacity: { value: 0.78 },
    }),
    []
  )

  const volumeGeometry = useMemo(() => {
    const topY = waterY
    const bottomY = CUP_WALL_THICKNESS + 0.001
    const segmentsH = 40
    const segmentsV = 8

    const geo = new THREE.BufferGeometry()
    const positions: number[] = []
    const normals: number[] = []
    const uvs: number[] = []
    const indices: number[] = []

    for (let y = 0; y <= segmentsV; y++) {
      const t = y / segmentsV
      const py = bottomY + (topY - bottomY) * t
      const heightRatio = py / CUP_HEIGHT
      const outerR = CUP_BOTTOM_RADIUS + (CUP_TOP_RADIUS - CUP_BOTTOM_RADIUS) * Math.pow(heightRatio, 1.2)
      const r = (outerR - CUP_WALL_THICKNESS) * 0.96

      for (let h = 0; h <= segmentsH; h++) {
        const angle = (h / segmentsH) * Math.PI * 2
        const x = Math.cos(angle) * r
        const z = Math.sin(angle) * r

        positions.push(x, py, z)
        const nx = Math.cos(angle)
        const nz = Math.sin(angle)
        normals.push(nx, 0.02, nz)
        uvs.push(h / segmentsH, t)
      }
    }

    for (let y = 0; y < segmentsV; y++) {
      for (let h = 0; h < segmentsH; h++) {
        const a = y * (segmentsH + 1) + h
        const b = a + 1
        const c = a + segmentsH + 1
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
    }

    const bottomCenterIdx = positions.length / 3
    positions.push(0, bottomY, 0)
    normals.push(0, -1, 0)
    uvs.push(0.5, 0)

    const bottomRingStart = bottomCenterIdx + 1
    for (let h = 0; h <= segmentsH; h++) {
      const angle = (h / segmentsH) * Math.PI * 2
      const rBottom = (CUP_BOTTOM_RADIUS - CUP_WALL_THICKNESS) * 0.96
      positions.push(Math.cos(angle) * rBottom, bottomY, Math.sin(angle) * rBottom)
      normals.push(0, -1, 0)
      uvs.push(h / segmentsH, 0)
    }
    for (let h = 0; h < segmentsH; h++) {
      indices.push(bottomCenterIdx, bottomRingStart + h + 1, bottomRingStart + h)
    }

    for (let h = 0; h < segmentsH; h++) {
      const sideTop = (segmentsV) * (segmentsH + 1) + h
      const topRing = bottomRingStart + (segmentsH + 1) + h
      void topRing
      indices.push(sideTop, sideTop + 1, sideTop + segmentsH + 1)
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()

    return geo
  }, [waterY, innerRadiusAtWaterLevel])

  useFrame((state, delta) => {
    if (!surfaceMeshRef.current || !cupGroupRef.current || !volumeMeshRef.current) return
    const clampedDelta = Math.min(delta, 0.05)

    const t = state.clock.elapsedTime
    surfaceUniforms.uTime.value = t

    const cupWorldQuat = new THREE.Quaternion()
    cupGroupRef.current.getWorldQuaternion(cupWorldQuat)

    const euler = new THREE.Euler().setFromQuaternion(cupWorldQuat, 'XYZ')
    const tiltX = euler.x
    const tiltZ = euler.z
    const tiltMag = Math.sqrt(tiltX * tiltX + tiltZ * tiltZ)

    const tiltAccelX = (prevTiltX.current - tiltX) / clampedDelta
    const tiltAccelZ = (prevTiltZ.current - tiltZ) / clampedDelta
    prevTiltX.current = tiltX
    prevTiltZ.current = tiltZ

    const inputScale = 0.6
    sloshVelX.current += (tiltAccelX * inputScale - sloshX.current * 6.0) * clampedDelta
    sloshVelZ.current += (tiltAccelZ * inputScale - sloshZ.current * 6.0) * clampedDelta
    sloshVelX.current *= (1 - 3.5 * clampedDelta)
    sloshVelZ.current *= (1 - 3.5 * clampedDelta)
    sloshX.current += sloshVelX.current * clampedDelta
    sloshZ.current += sloshVelZ.current * clampedDelta

    const maxSlosh = 0.25 + tiltMag * 0.15
    const sloshMag = Math.sqrt(sloshX.current * sloshX.current + sloshZ.current * sloshZ.current)
    if (sloshMag > maxSlosh) {
      sloshX.current *= maxSlosh / sloshMag
      sloshZ.current *= maxSlosh / sloshMag
    }

    const energyInput = (Math.abs(tiltAccelX) + Math.abs(tiltAccelZ)) * 0.02
    waveEnergy.current += energyInput
    waveEnergy.current += (Math.abs(sloshVelX.current) + Math.abs(sloshVelZ.current)) * 0.1 * clampedDelta
    waveEnergy.current = Math.min(0.06, waveEnergy.current)
    waveEnergy.current *= (1 - 1.8 * clampedDelta)
    waveEnergy.current = Math.max(0.008, waveEnergy.current)

    surfaceUniforms.uWaveAmplitude.value = waveEnergy.current
    surfaceUniforms.uSloshX.value = sloshX.current
    surfaceUniforms.uSloshZ.value = sloshZ.current
    surfaceUniforms.uTiltMag.value = tiltMag

    const inverseQuat = cupWorldQuat.clone().invert()
    surfaceMeshRef.current.quaternion.copy(inverseQuat)
    surfaceMeshRef.current.position.y = waterY
    volumeMeshRef.current.quaternion.copy(inverseQuat)
  })

  if (waterAmount <= 0.01) return null

  return (
    <group>
      <mesh ref={volumeMeshRef} geometry={volumeGeometry}>
        <shaderMaterial
          vertexShader={volumeVertexShader}
          fragmentShader={volumeFragmentShader}
          uniforms={volumeUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={surfaceMeshRef} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[innerRadiusAtWaterLevel * 0.96, 64]} />
        <shaderMaterial
          vertexShader={waterVertexShader}
          fragmentShader={waterFragmentShader}
          uniforms={surfaceUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
