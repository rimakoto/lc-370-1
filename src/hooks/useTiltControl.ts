import { useEffect, useCallback } from 'react'
import { useWaterStore } from '../store/waterStore'

const MAX_TILT = 1.4
const SENSITIVITY = 0.005

export function useTiltControl(canvasRef: React.RefObject<HTMLDivElement | null>) {
  const setTilt = useWaterStore((s) => s.setTilt)
  const setDragging = useWaterStore((s) => s.setDragging)
  const isDragging = useWaterStore((s) => s.isDragging)
  const isRefilling = useWaterStore((s) => s.isRefilling)

  const handlePointerDown = useCallback(
    (e: PointerEvent) => {
      if (isRefilling) return
      setDragging(true)
      const target = e.currentTarget as HTMLElement
      target.setPointerCapture(e.pointerId)
    },
    [setDragging, isRefilling]
  )

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!isDragging || isRefilling) return
      const centerX = window.innerWidth / 2
      const centerY = window.innerHeight / 2
      const dx = e.clientX - centerX
      const dy = e.clientY - centerY

      const tiltZ = Math.max(-MAX_TILT, Math.min(MAX_TILT, dx * SENSITIVITY))
      const tiltX = Math.max(-MAX_TILT, Math.min(MAX_TILT, dy * SENSITIVITY))

      setTilt(tiltX, tiltZ)
    },
    [isDragging, isRefilling, setTilt]
  )

  const handlePointerUp = useCallback(() => {
    setDragging(false)
  }, [setDragging])

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    el.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      el.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [canvasRef, handlePointerDown, handlePointerMove, handlePointerUp])
}
