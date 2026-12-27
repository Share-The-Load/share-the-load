import App from "./app/app"
import React from "react"
import * as SplashScreen from "expo-splash-screen"

SplashScreen.preventAutoHideAsync()

function ShareTheLoadApp() {
  return <App />
}

export default ShareTheLoadApp
