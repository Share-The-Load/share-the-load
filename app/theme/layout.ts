import { useWindowDimensions } from "react-native"

// Keep a single column when larger text would crowd a tablet or split-screen window.
export function useWideLayout() {
  const { width, fontScale } = useWindowDimensions()
  return width >= 760 * Math.max(fontScale, 1)
}
