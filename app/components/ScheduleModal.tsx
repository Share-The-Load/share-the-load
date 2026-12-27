import React, { useEffect, useRef, useState } from "react"
import { Alert, Image, ImageStyle, ScrollView, TextStyle, View, ViewStyle } from "react-native"
import { confirmAction } from "app/utils/feedback"
import { removeReminder } from "app/services/reminders"
import Modal from "react-native-modal"
import { Button, Icon, ImageSelect, Text, Toggle } from "app/components"
import { useColors, themedStyles, spacing, useWideLayout } from "app/theme"
import { useScheduleStore } from "app/store"
import { formatDate } from "app/utils/formatDate"
import { api, type ScheduleSlot } from "app/services/api"
import { getLoadImage } from "app/constants/images"

export function ScheduleModal() {
  const colors = useColors()
  const wide = useWideLayout()

  const { $modalLoadsList, $modalEmptyText, $modalLoadItem } = useStyles()

  const { isScheduling, closeScheduler, editing, refresh: refreshHome } = useScheduleStore()
  const [isUrgent, setIsUrgent] = useState(false)
  const nextId = useRef(0)
  const [loads, setLoads] = useState<{ type: string; id: number }[]>(
    editing ? [{ type: editing.load_type, id: editing.load_id }] : [],
  )
  const [manual, setManual] = useState(!!editing)
  const [selected, setSelected] = useState<ScheduleSlot>()
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)

  function addLoad(type: string) {
    const id = nextId.current++
    setSelected(undefined)
    setLoads((prev) => [...prev, { type, id }])
  }

  function reset() {
    closeScheduler()
    setLoads([])
    setIsUrgent(false)
    setManual(false)
    setSelected(undefined)
  }

  async function scheduleLoad() {
    if (saving || !loads.length || (manual && !selected)) return
    setSaving(true)
    try {
      if (editing && selected) {
        const status = await api.reschedule(editing.load_id, editing.start_time, selected.start_time)
        if (status === "success") {
          removeReminder(editing.load_id)
          confirmAction()
          Alert.alert("Reservation moved", formatDate(selected.start_time, "EEE, MMM d 'at' h:mm a"), [
            { text: "Done", onPress: reset },
          ])
        } else {
          setSelected(undefined)
          setRefresh((value) => value + 1)
          Alert.alert(
            status === "unavailable" ? "That time is no longer available" : "Couldn’t confirm the change",
            "Check your schedule and choose another time.",
          )
        }
        refreshHome()
        return
      }
      const result = await api.schedule(loads, isUrgent, manual ? selected?.start_time : undefined)
      if (result.kind !== "ok") {
        Alert.alert("Couldn’t confirm your booking", "Check your schedule before trying again.")
        return
      }
      if (result.status === "partial") {
        if (manual) {
          setSelected(undefined)
          setRefresh((value) => value + 1)
          Alert.alert("That time is no longer available", "Please choose another start time.")
          return
        }
        const failed = result.failedLoads ?? []
        // Automatic scheduling fills requests in order until the calendar is full.
        setLoads(loads.slice(loads.length - failed.length))
        Alert.alert(
          "No space for these loads",
          failed.join(", ") + ". Try fewer loads or adjust your hours in Profile.",
        )
      } else {
        confirmAction()
        const details = result.bookings
          ?.map((b) => b.load_type + " · " + formatDate(b.start_time, "EEE, MMM d 'at' h:mm a"))
          .join("\n")
        Alert.alert(
          loads.length === 1 ? "Load scheduled" : "Loads scheduled",
          details || "Your schedule has been updated.",
          [{ text: "Done", onPress: reset }],
        )
      }
      refreshHome()
    } catch {
      Alert.alert("Couldn’t confirm your booking", "Check your schedule before trying again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      isVisible={isScheduling}
      onBackButtonPress={() => {
        if (!saving) reset()
      }}
      backdropColor={wide ? "#081D32" : colors.palette.neutral100}
      backdropOpacity={wide ? 0.56 : 1}
      scrollHorizontal={true}
      coverScreen={true}
    >
      <ScrollView
        style={[$modalScrollView, wide && {
          flexGrow: 0,
          borderRadius: 24,
          backgroundColor: colors.palette.neutral100,
        }]}
        contentContainerStyle={wide ? { padding: spacing.lg } : undefined}
        pointerEvents={saving ? "none" : "auto"}
      >
        <Text
          preset="subheading"
          style={$modalTitle}
          text={editing ? "Move reservation" : "Schedule laundry"}
        />

        {editing ? (
          <Text text={editing.load_type + " · " + formatDate(editing.start_time, "EEE, MMM d 'at' h:mm a")} />
        ) : (
          <>
            <Text preset="default" style={$modalSectionLabel} text="Tap to add a load" />

            <View style={$loadTypeGrid}>
              <ImageSelect label="Whites" onPress={() => addLoad("Whites")} />
              <ImageSelect label="Darks" onPress={() => addLoad("Darks")} />
              <ImageSelect label="Colors" onPress={() => addLoad("Colors")} />
              <ImageSelect label="Delicates" onPress={() => addLoad("Delicates")} />
              <ImageSelect label="Towels" onPress={() => addLoad("Towels")} />
              <ImageSelect label="Bedding" onPress={() => addLoad("Bedding")} />
              <ImageSelect label="Other" onPress={() => addLoad("Other")} />
            </View>

            <Text preset="default" style={$modalSectionLabel} text="Loads:" />

            <View style={$modalLoadsList}>
              {!loads.length && <Text preset="formHelper" text="No loads selected" style={$modalEmptyText} />}

              {loads.map((load) => (
                <View key={load?.id} style={$modalLoadItem}>
                  <Image source={getLoadImage(load?.type)} style={$modalLoadItemImage} />
                  <Text text={load?.type || ""} style={$modalLoadItemText} />
                  <Icon
                    icon="trash"
                    size={20}
                    color={colors.palette.angry500}
                    accessibilityLabel={`Remove ${load.type}`}
                    onPress={() => {
                      setSelected(undefined)
                      setLoads(loads.filter((l) => l.id !== load.id))
                    }}
                  />
                </View>
              ))}
            </View>

            <View style={$modeRow}>
              <Button
                text="Automatic"
                preset={manual ? "default" : "primary"}
                style={{ flex: 1 }}
                accessibilityState={{ selected: !manual }}
                onPress={() => {
                  setManual(false)
                  setSelected(undefined)
                }}
              />
              <Button
                text="Choose time"
                preset={manual ? "primary" : "default"}
                style={{ flex: 1 }}
                accessibilityState={{ selected: manual }}
                onPress={() => setManual(true)}
              />
            </View>
          </>
        )}
        {manual ? (
          loads.length ? (
            <SlotPicker
              key={`${loads.length}-${refresh}`}
              loadId={editing?.load_id}
              count={loads.length}
              selected={selected}
              onSelect={setSelected}
            />
          ) : (
            <Text text="Add a load to see available times." style={$button} />
          )
        ) : (
          <>
            <Text
              preset="formHelper"
              text={`We’ll find the first opening within your Profile hours, starting ${isUrgent ? "today" : "tomorrow"}.`}
            />
            <Toggle
              value={isUrgent}
              onValueChange={setIsUrgent}
              variant="switch"
              label="Include today"
              labelPosition="left"
              containerStyle={{ marginVertical: spacing.md }}
            />
          </>
        )}

        <View>
          <Button
            preset="primary"
            text={saving ? "Saving…" : editing ? "Move reservation" : "Schedule"}
            style={$button}
            disabled={saving || !loads.length || (manual && !selected)}
            onPress={scheduleLoad}
            disabledStyle={{ backgroundColor: colors.palette.neutral400 }}
          />
          <Button preset="default" text="Cancel" onPress={reset} disabled={saving} />
        </View>
      </ScrollView>
    </Modal>
  )
}

const $modalScrollView: ViewStyle = {
  width: "100%",
  maxWidth: 760,
  alignSelf: "center",
  marginVertical: 50,
  paddingHorizontal: spacing.xs,
}

const $modalTitle: TextStyle = {
  marginBottom: spacing.lg,
}

const $modalSectionLabel: TextStyle = {
  marginBottom: spacing.sm,
}

const $loadTypeGrid: ViewStyle = {
  flexDirection: "row",
  justifyContent: "center",
  alignContent: "flex-start",
  flexWrap: "wrap",
  marginBottom: spacing.md,
}

const $modalLoadItemImage: ImageStyle = {
  width: 30,
  height: 30,
  borderRadius: 15,
  marginEnd: spacing.sm,
}

const $modalLoadItemText: TextStyle = {
  flex: 1,
}

const $button: ViewStyle = {
  marginBottom: spacing.xs,
}

interface SlotPickerProps {
  loadId?: number
  count: number
  selected?: ScheduleSlot
  onSelect: (slot?: ScheduleSlot) => void
}

function SlotPicker({ loadId, count, selected, onSelect }: SlotPickerProps) {
  const [slots, setSlots] = useState<ScheduleSlot[] | null>()
  const [day, setDay] = useState("")
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setSlots(undefined)
    api
      .getScheduleSlots(count, loadId)
      .then((result) => {
        if (active) setSlots(result)
      })
      .catch(() => {
        if (active) setSlots(null)
      })
    return () => {
      active = false
    }
  }, [count, retry, loadId])

  if (slots === undefined) return <Text text="Checking availability…" style={$button} />
  if (slots === null) {
    return (
      <Button text="Couldn’t load times. Try again" style={$button} onPress={() => setRetry(retry + 1)} />
    )
  }
  if (!slots.length) {
    return (
      <Text
        text="No openings fit within your hours over the next six days. Try fewer loads or change your hours in Profile."
        style={$button}
      />
    )
  }

  const byDay = new Map<string, ScheduleSlot[]>()
  for (const slot of slots) {
    const date = formatDate(slot.start_time, "EEE, MMM d")
    if (!byDay.has(date)) byDay.set(date, [])
    byDay.get(date)?.push(slot)
  }
  const dates = Array.from(byDay.keys())
  const currentDay = day || dates[0]
  return (
    <View style={$button}>
      <Text
        preset="formHelper"
        text={
          count > 1
            ? "Choose a start time for all loads, back-to-back."
            : "Choose a start time within your Profile hours."
        }
      />
      <ScrollView horizontal contentContainerStyle={$modeRow}>
        {dates.map((date) => (
          <Button
            key={date}
            text={date}
            preset={date === currentDay ? "primary" : "default"}
            accessibilityState={{ selected: date === currentDay }}
            onPress={() => {
              setDay(date)
              onSelect()
            }}
          />
        ))}
      </ScrollView>
      <View style={$times}>
        {byDay.get(currentDay)?.map((slot) => (
          <Button
            key={slot.start_time}
            text={formatDate(slot.start_time, "h:mm a")}
            preset={selected === slot ? "primary" : "default"}
            accessibilityState={{ selected: selected === slot }}
            onPress={() => onSelect(slot)}
          />
        ))}
      </View>
      {selected && (
        <Text
          weight="bold"
          text={`${currentDay} · ${formatDate(selected.start_time, "h:mm a")} – ${formatDate(selected.end_time, "h:mm a")}`}
        />
      )}
    </View>
  )
}

const $modeRow: ViewStyle = {
  flexDirection: "row",
  gap: spacing.xs,
  paddingVertical: spacing.sm,
}

const $times: ViewStyle = {
  flexDirection: "row",
  flexWrap: "wrap",
  gap: spacing.xs,
  marginBottom: spacing.sm,
}

const useStyles = themedStyles((colors) => {
  const $modalLoadsList: ViewStyle = {
    backgroundColor: colors.palette.neutral200,
    borderRadius: 16,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  }

  const $modalEmptyText: TextStyle = {
    color: colors.palette.accent400,
    fontStyle: "italic",
    textAlign: "center",
    paddingVertical: spacing.xs,
  }

  const $modalLoadItem: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.palette.neutral100,
    borderRadius: 12,
    padding: spacing.xs,
    marginBottom: spacing.xs,
  }
  return { $modalLoadsList, $modalEmptyText, $modalLoadItem }
})
