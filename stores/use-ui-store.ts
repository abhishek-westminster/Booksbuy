import { create } from "zustand"

type UiState = {
  cartOpen: boolean
  filterOpen: boolean
  mobileMenuOpen: boolean
  quickViewBookId: string | null
  openCart: () => void
  closeCart: () => void
  setCartOpen: (open: boolean) => void
  openFilters: () => void
  closeFilters: () => void
  openMobileMenu: () => void
  closeMobileMenu: () => void
  setQuickViewBookId: (id: string | null) => void
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  filterOpen: false,
  mobileMenuOpen: false,
  quickViewBookId: null,
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  setCartOpen: (open) => set({ cartOpen: open }),
  openFilters: () => set({ filterOpen: true }),
  closeFilters: () => set({ filterOpen: false }),
  openMobileMenu: () => set({ mobileMenuOpen: true }),
  closeMobileMenu: () => set({ mobileMenuOpen: false }),
  setQuickViewBookId: (id) => set({ quickViewBookId: id }),
}))
