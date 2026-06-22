import { useRef, useState, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import CupScene from '@/components/CupScene'
import { useTiltControl } from '@/hooks/useTiltControl'
import { useWaterStore } from '@/store/waterStore'

function Scene() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[5, 8, 3]}
        intensity={1.3}
        color="#fff5e6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-4, 6, -2]}
        intensity={0.5}
        color="#b3d9ff"
      />
      <pointLight position={[0, 0.5, 0]} intensity={0.4} color="#4fc3f7" distance={3} decay={2} />
      <spotLight
        position={[2, 5, 2]}
        angle={0.4}
        penumbra={0.8}
        intensity={0.8}
        color="#ffffff"
        castShadow
      />
      <Environment preset="city" environmentIntensity={0.2} />
      <CupScene />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.01, 0]} receiveShadow>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial color="#0d1117" roughness={0.85} metalness={0.15} />
      </mesh>
      <mesh position={[0, -1.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.6, 64]} />
        <meshBasicMaterial color="#4fc3f7" transparent opacity={0.04} side={2} />
      </mesh>
    </>
  )
}

function UIOverlay() {
  const waterAmount = useWaterStore((s) => s.waterAmount)
  const isOverflowing = useWaterStore((s) => s.isOverflowing)
  const refill = useWaterStore((s) => s.refill)
  const isRefilling = useWaterStore((s) => s.isRefilling)
  const isDragging = useWaterStore((s) => s.isDragging)

  const [showButton, setShowButton] = useState(false)
  const [displayPercent, setDisplayPercent] = useState(100)

  useEffect(() => {
    if (waterAmount <= 0.01 && !isRefilling) {
      const t = setTimeout(() => setShowButton(true), 300)
      return () => clearTimeout(t)
    } else {
      setShowButton(false)
    }
  }, [waterAmount, isRefilling])

  useEffect(() => {
    const target = Math.round(waterAmount / 0.4 * 100)
    setDisplayPercent((prev) => {
      const diff = target - prev
      if (Math.abs(diff) < 1) return target
      return prev + Math.sign(diff) * Math.ceil(Math.abs(diff) * 0.2)
    })
  }, [waterAmount])

  const handleRefill = () => {
    setShowButton(false)
    refill()
  }

  const tiltMag = useWaterStore((s) => {
    const tx = s.tiltX
    const tz = s.tiltZ
    return Math.sqrt(tx * tx + tz * tz)
  })
  const tiltIndicator = Math.min(1, tiltMag / 1.35)

  return (
    <div className="absolute inset-0 pointer-events-none select-none">
      <div className="absolute top-6 left-6 flex flex-col gap-1">
        <h1 className="text-white/70 text-lg font-light tracking-[0.3em]">
          WATER SIMULATION
        </h1>
        <p className="text-white/30 text-[11px] font-light tracking-[0.2em]">
          3D GLASS CUP · INTERACTIVE
        </p>
      </div>

      <div className="absolute top-6 right-6">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-sm transition-all duration-500 ${
          isDragging
            ? 'border-cyan-400/40 bg-cyan-400/10'
            : 'border-white/10 bg-white/5'
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
            isOverflowing
              ? 'bg-cyan-400 animate-pulse'
              : isDragging
                ? 'bg-amber-400'
                : 'bg-emerald-400'
          }`} />
          <span className="text-white/50 text-[10px] font-light tracking-widest">
            {isOverflowing ? 'OVERFLOW' : isDragging ? 'TILTING' : 'STABLE'}
          </span>
        </div>
      </div>

      <div className="absolute bottom-8 left-8">
        <p className="text-white/40 text-sm font-light tracking-wider">
          {isDragging ? '松开回正' : '拖拽倾斜杯子'}
        </p>
        <p className="text-white/20 text-xs font-light mt-1 tracking-[0.2em]">
          {isDragging ? 'RELEASE TO RESET' : 'DRAG TO TILT'}
        </p>
      </div>

      <div className="absolute bottom-8 right-8 flex flex-col items-end gap-3">
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-white/50 text-[10px] font-light tracking-[0.15em] mb-1">
              WATER LEVEL
            </p>
            <p className={`text-2xl font-light tabular-nums transition-colors duration-300 ${
              isOverflowing ? 'text-cyan-400' : 'text-white/70'
            }`}>
              {displayPercent}
              <span className="text-sm text-white/30 ml-0.5">%</span>
            </p>
          </div>

          <div className="relative">
            <div className="absolute -left-2 top-0 h-full flex flex-col justify-between text-[9px] text-white/20 font-light">
              <span>100</span>
              <span>0</span>
            </div>
            <div className="w-1.5 h-24 bg-white/10 rounded-full overflow-hidden relative">
              <div
                className="absolute bottom-0 w-full rounded-full transition-all duration-200 ease-out"
                style={{
                  height: `${displayPercent}%`,
                  background: isOverflowing
                    ? 'linear-gradient(to top, #0288d1, #4fc3f7, #81d4fa)'
                    : 'linear-gradient(to top, #0277bd, #4fc3f7, #81d4fa)',
                  boxShadow: isOverflowing
                    ? '0 0 12px rgba(79, 195, 247, 0.5)'
                    : tiltIndicator > 0.3
                      ? `0 0 ${4 + tiltIndicator * 10}px rgba(79, 195, 247, ${0.15 + tiltIndicator * 0.25})`
                      : 'none',
                }}
              />
              {tiltIndicator > 0.05 && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 w-3 h-px rounded-full bg-white/40 transition-opacity duration-150"
                  style={{
                    bottom: `${Math.max(0, displayPercent - tiltIndicator * 50)}%`,
                    opacity: Math.min(1, tiltIndicator * 2),
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="w-40">
          <p className="text-white/25 text-[9px] font-light tracking-[0.15em] mb-1.5 text-right">
            TILT ANGLE
          </p>
          <div className="h-0.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${tiltIndicator * 100}%`,
                background: tiltIndicator > 0.33
                  ? 'linear-gradient(to right, #fbbf24, #f97316, #ef4444)'
                  : 'linear-gradient(to right, #10b981, #fbbf24)',
              }}
            />
          </div>
        </div>
      </div>

      {showButton && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-auto">
          <div className="relative animate-[fadeIn_0.6s_ease-out]">
            <div className="absolute inset-0 rounded-full bg-cyan-400/20 blur-xl scale-110" />
            <button
              onClick={handleRefill}
              disabled={isRefilling}
              className="group relative px-10 py-4 rounded-full
                bg-white/8 border border-white/25 backdrop-blur-md
                text-white/80 text-base font-light tracking-[0.25em]
                hover:bg-white/15 hover:border-cyan-400/40 hover:text-white
                active:scale-95
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-500
                refill-pulse"
            >
              <span className="relative z-10 flex items-center gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="transition-transform duration-500 group-hover:rotate-180"
                >
                  <path d="M12 2v6" />
                  <path d="M12 22v-6" />
                  <path d="m4.93 4.93 4.24 4.24" />
                  <path d="m14.83 14.83 4.24 4.24" />
                  <path d="M2 12h6" />
                  <path d="M16 12h6" />
                  <path d="m4.93 19.07 4.24-4.24" />
                  <path d="m14.83 9.17 4.24-4.24" />
                </svg>
                重新斟满
              </span>
              <div className="absolute inset-0 rounded-full bg-gradient-to-r from-cyan-500/0 via-cyan-400/15 to-blue-500/0 opacity-0 group-hover:opacity-100 transition-all duration-700" />
            </button>
          </div>
        </div>
      )}

      {isRefilling && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-cyan-400/60 text-sm font-light tracking-[0.3em] animate-pulse">
            FILLING...
          </div>
        </div>
      )}
    </div>
  )
}

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null)
  useTiltControl(containerRef)

  useEffect(() => {
    const id = setTimeout(() => {
      window.dispatchEvent(new Event('resize'))
    }, 50)
    return () => clearTimeout(id)
  }, [])

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative"
      style={{
        touchAction: 'none',
        background: 'linear-gradient(to bottom, #0f1624, #0a0e17 50%, #05070b)',
        width: '100vw',
        height: '100vh',
        minWidth: '100vw',
        minHeight: '100vh',
        overflow: 'hidden',
      }}
    >
      <Canvas
        camera={{
          position: [0, 1.6, 4.2],
          fov: 45,
          near: 0.1,
          far: 100,
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        dpr={[1, 2]}
        style={{ background: 'transparent' }}
        shadows
      >
        <fog attach="fog" args={['#0a0e17', 8, 20]} />
        <Scene />
      </Canvas>
      <UIOverlay />
    </div>
  )
}
