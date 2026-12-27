import { Appearance, useColorScheme } from "react-native"
import { loadString, saveString } from "../utils/storage"

const palette = {
  neutral100: "#FFFFFF",
  neutral200: "#F4F7FB",
  neutral300: "#DBE3ED",
  neutral400: "#B6ACA6",
  neutral500: "#978F8A",
  neutral600: "#52647B",
  neutral700: "#3C3836",
  neutral800: "#172C43",
  neutral900: "#000000",

  primary50: "#e4f2fa",
  primary100: "#bddef5",
  primary200: "#96caee",
  primary300: "#70b5e7",
  primary400: "#55a5e2",
  primary500: "#3f97de",
  primary600: "#216AAF",
  primary700: "#2e78bf",
  primary800: "#2767ad",
  primary900: "#1b4a8d",

  secondary100: "#DCDDE9",
  secondary200: "#BCC0D6",
  secondary300: "#9196B9",
  secondary400: "#626894",
  secondary500: "#41476E",

  accent100: "#d1d4dd",
  accent200: "#b4b8c5",
  accent300: "#969cad",
  accent400: "#626F83",
  accent500: "#58647B",
  accent600: "#5d6479",
  accent700: "#4c5162",
  accent800: "#3b3f4d",

  angry100: "#F2D6CD",
  angry500: "#C03403",

  overlay20: "rgba(25, 16, 21, 0.2)",
  overlay50: "rgba(25, 16, 21, 0.5)",
}

const night: typeof palette = {
  ...palette,
  neutral100: "#182839",
  neutral200: "#0D1928",
  neutral300: "#30445C",
  neutral400: "#50637B",
  neutral500: "#8599B1",
  neutral600: "#B4C5D8",
  neutral700: "#D1DAE8",
  neutral800: "#EDF5FF",
  neutral900: "#FFFFFF",
  primary50: "#173755",
  primary100: "#1B456C",
  primary200: "#265780",
  primary300: "#4386BE",
  primary400: "#66A6DC",
  primary500: "#80C1FF",
  primary600: "#91C9FF",
  primary700: "#A4D5FF",
  primary800: "#C1E3FF",
  primary900: "#E3F3FF",
  secondary100: "#26384E",
  secondary200: "#384862",
  secondary300: "#465B79",
  secondary400: "#9EAED5",
  secondary500: "#B8CBF1",
  accent100: "#2B3D52",
  accent200: "#42596F",
  accent300: "#7994AE",
  accent400: "#AABCD1",
  accent500: "#B6C7D9",
  accent600: "#C9D6E5",
  accent700: "#DDE8F7",
  accent800: "#F2F7FF",
  angry100: "#502632",
  angry500: "#FF9D99",
}

function makeColors(palette: typeof night, dark: boolean) {
  return {
    dark,
    palette,
    transparent: "transparent",
    text: palette.neutral800,
    textDim: palette.neutral600,
    background: palette.neutral200,
    border: palette.neutral400,
    separator: palette.neutral300,
    tint: palette.primary700,
    error: palette.angry500,
    errorBackground: palette.angry100,
    action: dark ? "#256DB2" : "#1F65AA",
    onAction: "#FFFFFF",
    hero: dark ? "#163E64" : "#154A7C",
    panel: dark ? "rgba(24,40,57,0.96)" : "rgba(255,255,255,0.96)",
  }
}
const lightColors = makeColors(palette, false)
const darkColors = makeColors(night, true)
export function useColors() {
  return useColorScheme() === "dark" ? darkColors : lightColors
}

// Create each set of styles once per palette, outside the render path.
export function themedStyles<T>(make: (colors: typeof lightColors) => T) {
  const light = make(lightColors)
  const dark = make(darkColors)
  return function useStyles() {
    return useColors().dark ? dark : light
  }
}

export type AppearanceMode = "system" | "light" | "dark"
export function appearanceMode(): AppearanceMode {
  const current = loadString("appearance")
  return current === "light" || current === "dark" ? current : "system"
}
export function setAppearance(mode: AppearanceMode) {
  saveString("appearance", mode)
  Appearance.setColorScheme(mode === "system" ? "unspecified" : mode)
}
const initial = appearanceMode()
if (initial !== "system") Appearance.setColorScheme(initial)
