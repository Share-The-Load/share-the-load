import React, { useState } from "react"
import { Alert, Linking, Platform, Pressable, ScrollView, Switch, View } from "react-native"
import Modal from "react-native-modal"
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker"
import { format } from "date-fns"
import { Button, Text } from "app/components"
import { api, type Preference, type User } from "app/services/api"
import { useColors, useWideLayout, appearanceMode, setAppearance } from "app/theme"
import { reminderOptions, saveReminders } from "app/services/reminders"
import { minutesBetween, reminderLabels, type ReminderOptions } from "app/utils/laundry"
import { confirmAction } from "app/utils/feedback"
import { useScheduleStore } from "app/store"

const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const daySets = { "All days": week, Weekdays: week.slice(0, 5), Weekends: week.slice(5) }
function dateFor(time: string) {
  const [hours, minutes] = time.split(":").map(Number)
  return new Date(2024, 0, 15, hours, minutes)
}

export function LaundryPreferences({ profile, refetch }: { profile: User; refetch: () => void }) {
  const wide = useWideLayout()
  const colors = useColors()
  const [editing, setEditing] = useState<Preference>()
  return (
    <>
      <View key={wide ? "columns" : "stack"} style={wide ? { flexDirection: "row", gap: 28 } : undefined}>
        <View style={{ flex: wide ? 1 : undefined }}>
          <Text preset="subheading" text="Weekly hours" style={{ marginTop: 20 }} />
          <Text
            size="sm"
            style={{ color: colors.textDim, marginVertical: 8 }}
            text="Choose a day to edit or copy its hours. Times follow your phone’s time zone."
          />
          {week.map((day) => {
            const pref = profile.preferences.find((p) => p.day === day)
            if (!pref) return null
            const duration = minutesBetween(pref.start_time, pref.end_time)
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                onPress={() => setEditing(pref)}
                style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.separator }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}
                >
                  <Text weight="medium" text={day} />
                  <Text
                    style={{ color: colors.tint, flexShrink: 1 }}
                    text={duration > 0 ? `${pref.startTime} – ${pref.endTime}  ›` : "Off  ›"}
                  />
                </View>
                {duration > 0 && duration < profile.load_time && (
                  <Text size="sm" style={{ color: colors.error }} text="A full load won’t fit. Tap to adjust." />
                )}
              </Pressable>
            )
          })}
          {editing && (
            <HoursEditor
              preference={editing}
              minutes={profile.load_time}
              close={() => setEditing(undefined)}
              saved={refetch}
            />
          )}
        </View>
        <View style={{ flex: wide ? 1 : undefined }}>
          <ReminderSettings id={profile.user_id} />
          <AppearanceSettings />
        </View>
      </View>
    </>
  )
}

function HoursEditor({
  preference,
  minutes,
  close,
  saved,
}: {
  preference: Preference
  minutes: number
  close: () => void
  saved: () => void
}) {
  const colors = useColors()
  const active = preference.start_time < preference.end_time
  const [enabled, setEnabled] = useState(active)
  const [start, setStart] = useState(preference.start_time)
  const [end, setEnd] = useState(active ? preference.end_time : "21:00:00")
  const choices: Record<string, string[]> = { [preference.day]: [preference.day], ...daySets }
  const [choice, setChoice] = useState(preference.day)
  const [busy, setBusy] = useState(false)
  const invalid = enabled && minutesBetween(start, end) < minutes
  async function save() {
    if (invalid || busy) return
    setBusy(true)
    const ok = await api.saveHours(choices[choice], start, end, enabled)
    if (!ok) {
      setBusy(false)
      Alert.alert("Couldn’t save hours", "Check your connection and try again.")
      return
    }
    confirmAction()
    close()
    saved()
  }
  function picker(label: string, time: string, onChange: (value: string) => void) {
    const props = {
      value: dateFor(time),
      mode: "time" as const,
      minuteInterval: 30 as const,
      onChange: (event: { type: string }, date?: Date) => {
        if (date && event.type === "set") onChange(format(date, "HH:mm:ss"))
      },
    }
    return (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text text={label} />
        {Platform.OS === "ios" ? (
          <DateTimePicker {...props} display="compact" />
        ) : (
          <Button text={format(props.value, "h:mm a")} onPress={() => DateTimePickerAndroid.open(props)} />
        )}
      </View>
    )
  }
  return (
    <Modal isVisible onBackdropPress={() => !busy && close()} onBackButtonPress={() => !busy && close()}>
      <ScrollView
        style={{ width: "100%", maxWidth: 580, alignSelf: "center", flexGrow: 0, borderRadius: 24, backgroundColor: colors.palette.neutral100 }}
        contentContainerStyle={{ padding: 20, gap: 14 }}
      >
        <Text preset="subheading" text={"Laundry hours · " + preference.day} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text text="Available for laundry" />
          <Switch accessibilityLabel="Available for laundry" value={enabled} onValueChange={setEnabled} />
        </View>
        {enabled && (
          <>
            {picker("Start", start, setStart)}
            {picker("End", end, setEnd)}
          </>
        )}
        {invalid && (
          <Text
            style={{ color: colors.error }}
            text={`Choose at least ${minutes} minutes within the same day.`}
          />
        )}
        <Text weight="medium" text="Apply to" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Object.keys(choices).map((option) => (
            <Button
              key={option}
              preset={choice === option ? "primary" : "default"}
              text={option}
              accessibilityState={{ selected: choice === option }}
              onPress={() => setChoice(option)}
              style={{ minHeight: 44 }}
            />
          ))}
        </View>
        <Text
          size="sm"
          style={{ color: colors.textDim }}
          text="Existing reservations will stay where they are."
        />
        <Button
          text={busy ? "Saving…" : "Save · " + choice}
          preset="primary"
          disabled={invalid || busy}
          disabledStyle={{ opacity: 0.45 }}
          onPress={save}
        />
        <Button preset="clear" text="Cancel" disabled={busy} onPress={close} />
      </ScrollView>
    </Modal>
  )
}

function ReminderSettings({ id }: { id: number }) {
  const colors = useColors()
  const [settings, setSettings] = useState(() => reminderOptions(id))
  const [busy, setBusy] = useState(false)
  const refresh = useScheduleStore((s) => s.refresh)
  async function toggle(key: keyof ReminderOptions) {
    setBusy(true)
    const next = { ...settings, [key]: !settings[key] }
    try {
      if (await saveReminders(id, next)) {
        setSettings(next)
        refresh()
        confirmAction()
      } else {
        Alert.alert(
          "Notifications are off",
          "Allow notifications in device settings, then turn your reminders on.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open settings", onPress: () => Linking.openSettings() },
          ],
        )
      }
    } catch {
      setSettings(reminderOptions(id))
      Alert.alert("Couldn’t sync reminders", "Try refreshing your schedule.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={{ marginTop: 24, gap: 12 }}>
      <Text preset="subheading" text="Reminders" />
      <Text
        size="sm"
        style={{ color: colors.textDim }}
        text="Get alerts for your reservations on this phone."
      />
      {(Object.keys(reminderLabels) as (keyof ReminderOptions)[]).map((key) => (
        <View
          key={key}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
        >
          <Text style={{ flexShrink: 1 }} text={reminderLabels[key]} />
          <Switch
            disabled={busy}
            value={settings[key]}
            accessibilityLabel={reminderLabels[key]}
            onValueChange={() => toggle(key)}
          />
        </View>
      ))}
    </View>
  )
}

function AppearanceSettings() {
  const [choice, setChoice] = useState(appearanceMode)
  return (
    <View style={{ marginTop: 24, gap: 10 }}>
      <Text preset="subheading" text="Appearance" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["system", "light", "dark"] as const).map((mode) => (
          <Button
            key={mode}
            text={mode[0].toUpperCase() + mode.slice(1)}
            style={{ flexGrow: 1, minHeight: 44 }}
            accessibilityState={{ selected: choice === mode }}
            preset={choice === mode ? "primary" : "default"}
            onPress={() => {
              setChoice(mode)
              setAppearance(mode)
            }}
          />
        ))}
      </View>
    </View>
  )
}
