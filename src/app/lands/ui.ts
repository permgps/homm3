// The view state of the screen of the regions: which card is open. Nothing of it is saved.
import { create } from "zustand";

export const useLandsUI = create<{ regionId: number | null }>(() => ({ regionId: null }));

export const openRegion = (regionId: number): void => useLandsUI.setState({ regionId });
export const closeRegion = (): void => {
  if (useLandsUI.getState().regionId !== null) useLandsUI.setState({ regionId: null });
};
