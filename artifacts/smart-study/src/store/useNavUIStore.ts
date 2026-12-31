import { create } from 'zustand';

interface NavUIState {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
}

export const useNavUIStore = create<NavUIState>((set) => ({
  collapsed: false,
  setCollapsed: (collapsed) =>
    set((state) => (state.collapsed === collapsed ? state : { collapsed })),
}));
