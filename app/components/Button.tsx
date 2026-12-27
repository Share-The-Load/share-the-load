import React, { ComponentType } from "react"
import {
  Platform,
  Pressable,
  PressableProps,
  PressableStateCallbackType,
  StyleProp,
  TextStyle,
  ViewStyle,
} from "react-native"
import { themedStyles, spacing, typography } from "../theme"
import { Text, TextProps } from "./Text"

type Presets = "default" | "filled" | "reversed" | "primary" | "secondary" | "small" | "clear"

export interface ButtonAccessoryProps {
  style: StyleProp<any>
  pressableState: PressableStateCallbackType
  disabled?: boolean
}

export interface ButtonProps extends PressableProps {
  text?: TextProps["text"]
  style?: StyleProp<ViewStyle>
  pressedStyle?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  pressedTextStyle?: StyleProp<TextStyle>
  disabledTextStyle?: StyleProp<TextStyle>
  preset?: Presets
  RightAccessory?: ComponentType<ButtonAccessoryProps>
  LeftAccessory?: ComponentType<ButtonAccessoryProps>
  children?: React.ReactNode
  disabled?: boolean
  disabledStyle?: StyleProp<ViewStyle>
}

export function Button(props: ButtonProps) {
  const { $viewPresets, $textPresets, $pressedViewPresets } = useStyles()

  const {
    text,
    preset = "default",
    style: $viewStyleOverride,
    pressedStyle: $pressedViewStyleOverride,
    textStyle: $textStyleOverride,
    pressedTextStyle: $pressedTextStyleOverride,
    disabledTextStyle: $disabledTextStyleOverride,
    children,
    RightAccessory,
    LeftAccessory,
    disabled,
    disabledStyle: $disabledViewStyleOverride,
    ...rest
  } = props

  function $viewStyle({ pressed }: PressableStateCallbackType) {
    return [
      $viewPresets[preset],
      $viewStyleOverride,
      !!pressed && [$pressedViewPresets[preset], $pressedViewStyleOverride],
      !!disabled && $disabledViewStyleOverride,
    ]
  }
  function $textStyle({ pressed }: PressableStateCallbackType) {
    return [
      $textPresets[preset],
      $textStyleOverride,
      !!pressed && [$pressedTextPresets[preset], $pressedTextStyleOverride],
      !!disabled && $disabledTextStyleOverride,
    ]
  }

  return (
    <Pressable
      // Android Fabric can keep the previous text color after switching presets.
      key={Platform.OS === "android" ? preset : undefined}
      style={$viewStyle}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      {...rest}
      disabled={disabled}
    >
      {(state) => (
        <>
          {!!LeftAccessory && (
            <LeftAccessory style={$leftAccessoryStyle} pressableState={state} disabled={disabled} />
          )}

          <Text text={text} style={$textStyle(state)}>
            {children}
          </Text>

          {!!RightAccessory && (
            <RightAccessory style={$rightAccessoryStyle} pressableState={state} disabled={disabled} />
          )}
        </>
      )}
    </Pressable>
  )
}

const $baseViewStyle: ViewStyle = {
  minHeight: 56,
  borderRadius: 14,
  justifyContent: "center",
  alignItems: "center",
  flexDirection: "row",
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.sm,
  overflow: "hidden",
}

const $baseTextStyle: TextStyle = {
  fontSize: 16,
  lineHeight: 20,
  fontFamily: typography.primary.medium,
  textAlign: "center",
  flexShrink: 1,
  flexGrow: 0,
  zIndex: 2,
}

const $rightAccessoryStyle: ViewStyle = { marginStart: spacing.xs, zIndex: 1 }
const $leftAccessoryStyle: ViewStyle = { marginEnd: spacing.xs, zIndex: 1 }

const $pressedTextPresets: Record<Presets, StyleProp<TextStyle>> = {
  default: { opacity: 0.9 },
  filled: { opacity: 0.9 },
  reversed: { opacity: 0.9 },
  primary: { opacity: 0.9 },
  secondary: { opacity: 0.9 },
  small: { opacity: 0.9 },
  clear: { opacity: 0.9 },
}

const useStyles = themedStyles((colors) => {
  const $viewPresets = {
    default: [
      $baseViewStyle,
      { borderWidth: 1, borderColor: colors.palette.neutral400, backgroundColor: colors.palette.neutral100 },
    ] as StyleProp<ViewStyle>,
    filled: [$baseViewStyle, { backgroundColor: colors.palette.neutral300 }] as StyleProp<ViewStyle>,
    reversed: [$baseViewStyle, { backgroundColor: colors.palette.neutral800 }] as StyleProp<ViewStyle>,
    primary: [$baseViewStyle, { backgroundColor: colors.action }] as StyleProp<ViewStyle>,
    secondary: [$baseViewStyle, { backgroundColor: colors.palette.primary50 }] as StyleProp<ViewStyle>,
    small: {
      minHeight: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      flexDirection: "row",
      paddingVertical: 10,
      paddingHorizontal: spacing.xs,
      overflow: "hidden",
      backgroundColor: colors.palette.primary50,
    } as StyleProp<ViewStyle>,
    clear: {
      minHeight: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      flexDirection: "row",
      paddingVertical: 10,
      paddingHorizontal: spacing.xs,
      overflow: "hidden",
      backgroundColor: "transparent",
    } as StyleProp<ViewStyle>,
  }

  const $textPresets: Record<Presets, StyleProp<TextStyle>> = {
    default: $baseTextStyle,
    filled: $baseTextStyle,
    reversed: [$baseTextStyle, { color: colors.palette.neutral100 }],
    primary: [$baseTextStyle, { color: colors.onAction }],
    secondary: [$baseTextStyle, { color: colors.tint }],
    small: [
      {
        fontSize: 16,
        lineHeight: 20,
        fontFamily: typography.primary.medium,
        textAlign: "center",
        flexShrink: 1,
        flexGrow: 0,
        zIndex: 2,
        color: colors.tint,
      },
    ],
    clear: [
      {
        fontSize: 16,
        lineHeight: 20,
        fontFamily: typography.primary.medium,
        textAlign: "center",
        flexShrink: 1,
        flexGrow: 0,
        zIndex: 2,
        color: colors.palette.accent500,
      },
    ],
  }

  const $pressedViewPresets: Record<Presets, StyleProp<ViewStyle>> = {
    default: { backgroundColor: colors.palette.neutral200 },
    filled: { backgroundColor: colors.palette.neutral400 },
    reversed: { backgroundColor: colors.palette.neutral700 },
    primary: { opacity: 0.85 },
    secondary: { backgroundColor: colors.palette.neutral400 },
    small: { backgroundColor: colors.palette.neutral400 },
    clear: { backgroundColor: "transparent" },
  }
  return { $viewPresets, $textPresets, $pressedViewPresets }
})
