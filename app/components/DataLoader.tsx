import React, { useEffect, useRef, useState, useCallback } from "react"
import { SafeAreaView } from "react-native-safe-area-context"
import { useNavigation } from "@react-navigation/native"
import { AppState, View, ViewStyle } from "react-native"
import { Button } from "./Button"
import { Text } from "./Text"
import { FullScreenLoader } from "./FullScreenLoader"
import { themedStyles, spacing } from "../theme"

interface DataLoaderProps<T> {
  queryFn: () => Promise<T>
  children: (data: T, refetch: () => void, refreshing: boolean) => React.ReactNode
  loadingMessage?: string
  refreshOnReturn?: boolean
  revision?: number
}

export function DataLoader<T>({
  queryFn,
  children,
  loadingMessage,
  refreshOnReturn,
  revision,
}: DataLoaderProps<T>) {
  const { $errorTitle } = useStyles()

  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<"loading" | "refreshing" | "idle">("loading")
  const latestRequest = useRef(0)
  const navigation = useNavigation()
  const lastRevision = useRef(revision)

  const fetch = useCallback(
    async (isRefetch = false) => {
      const request = ++latestRequest.current
      setStatus(isRefetch ? "refreshing" : "loading")
      setError(null)
      try {
        const result = await queryFn()
        if (request === latestRequest.current) setData(result)
      } catch (e) {
        if (request === latestRequest.current) {
          setError(e instanceof Error ? e.message : "Please try again.")
        }
      } finally {
        if (request === latestRequest.current) setStatus("idle")
      }
    },
    [queryFn],
  )

  useEffect(() => {
    fetch()
    return () => {
      latestRequest.current++
    }
  }, [fetch])

  useEffect(() => {
    if (revision !== lastRevision.current) {
      lastRevision.current = revision
      fetch(true)
    }
  }, [revision, fetch])

  useEffect(() => {
    if (!refreshOnReturn) return
    const focus = navigation.addListener("focus", () => fetch(true))
    const state = AppState.addEventListener("change", (s) => {
      if (s === "active" && navigation.isFocused()) fetch(true)
    })
    return () => {
      focus()
      state.remove()
    }
  }, [fetch, refreshOnReturn, navigation])

  if (status === "loading" || (status === "refreshing" && !data)) {
    return <FullScreenLoader message={loadingMessage} />
  }

  if (data == null) {
    return (
      <View style={$errorContainer}>
        <Text
          accessibilityRole="alert"
          preset="subheading"
          text={error || "No data available"}
          style={$errorTitle}
        />
        <Button preset="primary" text="Try again" onPress={() => fetch()} />
      </View>
    )
  }

  return (
    <>
      {error && (
        <SafeAreaView edges={["top"]}>
          <Button text="Showing saved data · Tap to retry" onPress={() => fetch(true)} />
        </SafeAreaView>
      )}
      {children(data, () => fetch(true), status === "refreshing")}
    </>
  )
}

const $errorContainer: ViewStyle = {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  padding: spacing.lg,
}

const useStyles = themedStyles((colors) => {
  const $errorTitle = {
    color: colors.error,
    marginBottom: spacing.sm,
  } as const
  return { $errorTitle }
})
