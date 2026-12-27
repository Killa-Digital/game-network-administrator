import { create } from 'zustand'

export interface PlayerMeta {
  region?: string | null
  level?: number | null
  clan?: string | null
  avatar_url?: string | null
  username?: string | null
}

interface CartState {
  playerId: string
  nickname: string
  zoneId: string
  targetPayload: Record<string, string>
  playerMeta: PlayerMeta | null
  productCode: string
  price: number
  twoStepConfirmed: boolean
  setPlayer: (
    playerId: string,
    nickname: string,
    zoneId?: string,
    targetPayload?: Record<string, string>,
    playerMeta?: PlayerMeta | null
  ) => void
  setProduct: (code: string, price: number) => void
  setTwoStepConfirmed: (val: boolean) => void
  clearCart: () => void
}

export const useCartStore = create<CartState>((set) => ({
  playerId: '',
  nickname: '',
  zoneId: '',
  targetPayload: {},
  playerMeta: null,
  productCode: '',
  price: 0,
  twoStepConfirmed: false,
  setPlayer: (playerId, nickname, zoneId = '', targetPayload, playerMeta = null) =>
    set({
      playerId,
      nickname,
      zoneId,
      targetPayload: targetPayload ?? {
        player_id: playerId,
        ...(zoneId ? { zone_id: zoneId } : {}),
      },
      playerMeta,
    }),
  setProduct: (code, price) => set({ productCode: code, price, twoStepConfirmed: false }),
  setTwoStepConfirmed: (val) => set({ twoStepConfirmed: val }),
  clearCart: () =>
    set({
      playerId: '',
      nickname: '',
      zoneId: '',
      targetPayload: {},
      playerMeta: null,
      productCode: '',
      price: 0,
      twoStepConfirmed: false,
    }),
}))
