import { create } from 'zustand'

interface WaterState {
  waterAmount: number
  targetWaterAmount: number
  tiltX: number
  tiltZ: number
  isDragging: boolean
  isOverflowing: boolean
  isRefilling: boolean
  setTilt: (x: number, z: number) => void
  setDragging: (dragging: boolean) => void
  decreaseWater: (amount: number) => void
  refill: () => void
  updateWaterAmount: (delta: number) => void
  setOverflowing: (overflowing: boolean) => void
  setRefilling: (refilling: boolean) => void
}

const INITIAL_WATER = 0.4

export const useWaterStore = create<WaterState>((set, get) => ({
  waterAmount: INITIAL_WATER,
  targetWaterAmount: INITIAL_WATER,
  tiltX: 0,
  tiltZ: 0,
  isDragging: false,
  isOverflowing: false,
  isRefilling: false,
  setTilt: (x, z) => set({ tiltX: x, tiltZ: z }),
  setDragging: (dragging) => set({ isDragging: dragging }),
  decreaseWater: (amount) =>
    set((state) => ({
      waterAmount: Math.max(0, state.waterAmount - amount),
      targetWaterAmount: Math.max(0, state.targetWaterAmount - amount),
    })),
  refill: () => {
    set({
      targetWaterAmount: INITIAL_WATER,
      tiltX: 0,
      tiltZ: 0,
      isOverflowing: false,
      isRefilling: true,
    })
    const startAmount = get().waterAmount
    const startTime = performance.now()
    const duration = 900
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

    const animate = () => {
      const now = performance.now()
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / duration)
      const easedT = easeOutCubic(t)
      const current = startAmount + (INITIAL_WATER - startAmount) * easedT

      set({ waterAmount: current })

      if (t < 1) {
        requestAnimationFrame(animate)
      } else {
        set({ waterAmount: INITIAL_WATER, isRefilling: false })
      }
    }
    requestAnimationFrame(animate)
  },
  updateWaterAmount: (delta) => {
    // future use for smooth animations
    void delta
  },
  setOverflowing: (overflowing) => set({ isOverflowing: overflowing }),
  setRefilling: (refilling) => set({ isRefilling: refilling }),
}))
