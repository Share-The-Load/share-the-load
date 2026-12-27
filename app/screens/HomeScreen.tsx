import React, { useCallback, useEffect, useState } from "react";
import { Alert, Image, Pressable, RefreshControl, View } from "react-native";
import { Button, Icon, Screen, Text, DataLoader } from "app/components";
import { useAuthStore, useScheduleStore } from "app/store";
import { api, type GroupDay, type Load } from "app/services/api";
import { useColors, spacing, useWideLayout } from "app/theme";
import { getLoadImage } from "app/constants/images";
import { formatDate } from "app/utils/formatDate";
import { roomStatus } from "app/utils/laundry";
import { syncReminders, removeReminder } from "app/services/reminders";
import { confirmAction } from "app/utils/feedback";
import { isSameDay } from "date-fns";

const logo = require("../../assets/images/logo.png");
const clock = (iso: string) => formatDate(iso, "h:mm a");
const range = (load: Load) => clock(load.start_time) + " – " + clock(load.end_time);
const when = (load: Load) => formatDate(load.start_time, "EEE, MMM d") + " · " + range(load);
function duration(ms: number) {
  const minutes = Math.ceil(ms / 60000);
  return [minutes >= 60 && Math.floor(minutes / 60) + "h", minutes % 60 > 0 && (minutes % 60) + "m"]
    .filter(Boolean)
    .join(" ");
}

export function HomeScreen() {
  const groupId = useAuthStore((s) => s.userGroupId);
  const revision = useScheduleStore((s) => s.revision);
  const fetchLoads = useCallback(async (): Promise<GroupDay[]> => {
    const response = await api.getLoadsHome();
    if (response.kind !== "ok" || !response.days) throw new Error("Couldn’t load your schedule");
    return response.days;
  }, [groupId]);
  return (
    <DataLoader
      queryFn={fetchLoads}
      loadingMessage="Loading schedule…"
      refreshOnReturn
      revision={revision}
    >
      {(days, refetch, refreshing) => <Schedule days={days} refreshing={refreshing} refetch={refetch} />}
    </DataLoader>
  );
}

function Schedule({
  days,
  refreshing,
  refetch,
}: {
  days: GroupDay[];
  refreshing: boolean;
  refetch: () => void;
}) {
  const colors = useColors();
  const wide = useWideLayout();
  const userId = useAuthStore((s) => s.userId);
  useEffect(() => {
    if (userId)
      syncReminders(
        userId,
        days.flatMap((day) => day.loads),
      );
  }, [userId, days]);
  const open = useScheduleStore((s) => s.openScheduler);
  const [mine, setMine] = useState(false);
  const [emptyDays, setEmptyDays] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const loaded = Date.now();
    setNow(loaded);
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (!isSameDay(loaded, time)) refetch();
    }, 30000);
    return () => clearInterval(timer);
  }, [days]);
  const { active, freeAt, next, remaining } = roomStatus(
    days.flatMap((d) => d.loads),
    now,
  );
  const own = (l: Load) => l.loadMember.user_id === userId;
  const upcoming = remaining.find((l) => own(l) && Date.parse(l.start_time) > now);
  const rows = days.map((day) =>
    day.loads.filter((l) => Date.parse(l.end_time) > now && (!mine || own(l))),
  );
  const emptyCount = rows.filter((row) => !row.length).length;
  const detail = active
    ? `${own(active) ? "You" : active.loadMember.username} · ${active.load_type} · Free at ${clock(new Date(freeAt).toISOString())}`
    : next
      ? `Open for ${duration(Date.parse(next.start_time) - now)} · Next reservation ${formatDate(next.start_time, "EEE 'at' h:mm a")}`
      : "No reservations in the next six days";
  return (
    <Screen
      preset="scroll"
      safeAreaEdges={["top"]}
      contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: 64, gap: spacing.sm }}
      ScrollViewProps={{
        refreshControl: (
          <RefreshControl refreshing={refreshing} onRefresh={refetch} tintColor={colors.tint} />
        ),
      }}
    >
      <Image
        source={colors.dark ? require("../../assets/images/logo_white.png") : logo}
        resizeMode="contain"
        style={{ height: 64, width: "100%" }}
      />
      <View key={wide ? "columns" : "stack"} style={wide ? { flexDirection: "row", gap: 28 } : { gap: spacing.sm }}>
        <View style={{ gap: spacing.sm, flex: wide ? 1 : undefined }}>
          <View style={{ backgroundColor: colors.hero, padding: 20, borderRadius: 24, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  height: 10,
                  width: 10,
                  borderRadius: 5,
                  backgroundColor: active ? "#FFD28C" : "#7CE5BA",
                }}
              />
              <Text
                size="xs"
                weight="bold"
                style={{ letterSpacing: 1.4, color: "#D4EAFE" }}
                text="LAUNDRY ROOM"
              />
            </View>
            <Text
              size="xl"
              weight="bold"
              style={{ color: "#FFFFFF" }}
              text={active ? "Reserved now" : "Available now"}
            />
            <Text style={{ color: "#E4F2FA" }} text={detail} />
            <Button
              preset="default"
              text="Schedule a load"
              style={{ marginTop: 6, backgroundColor: "#FFFFFF", borderWidth: 0 }}
              textStyle={{ color: "#194E82" }}
              onPress={() => open()}
            />
          </View>
          {upcoming && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Choose a different time"
              onPress={() => open(upcoming)}
              style={{ padding: 16, borderRadius: 16, backgroundColor: colors.palette.primary50, gap: 4 }}
            >
              <Text
                weight="bold"
                text={"Your next load · " + upcoming.load_type}
                style={{ color: colors.palette.primary800 }}
              />
              <Text size="sm" text={when(upcoming)} />
              <Text size="sm" weight="medium" style={{ color: colors.tint }} text="Reschedule →" />
            </Pressable>
          )}
        </View>
        <View style={{ gap: spacing.sm, flex: wide ? 1.3 : undefined }}>
          <Text preset="subheading" text="Schedule" style={{ marginTop: 4 }} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {["Everyone", "My loads"].map((label, i) => (
              <Button
                key={label}
                style={{ flex: 1, minHeight: 44 }}
                preset={mine === !!i ? "primary" : "default"}
                accessibilityState={{ selected: mine === !!i }}
                text={label}
                onPress={() => setMine(!!i)}
              />
            ))}
          </View>
          {emptyCount === days.length && (
            <Text
              style={{ color: colors.textDim }}
              text={mine ? "You have no loads scheduled." : "No loads scheduled yet."}
            />
          )}
          {days.map((day, i) => {
            const loads = rows[i];
            if (!loads.length && !emptyDays) return null;
            return (
              <View key={day.day} style={{ gap: 8 }}>
                <Text
                  weight="medium"
                  style={{ marginTop: 6 }}
                  text={i === 0 ? "Today" : i === 1 ? "Tomorrow" : day.day}
                />
                {!loads.length && (
                  <Text
                    size="sm"
                    style={{ color: colors.textDim }}
                    text={mine ? "No loads for you" : "No reservations"}
                  />
                )}
                {loads.map((load) => (
                  <Reservation
                    key={load.load_id}
                    load={load}
                    mine={own(load)}
                    future={Date.parse(load.start_time) > now}
                    refetch={refetch}
                  />
                ))}
              </View>
            );
          })}
          {emptyCount > 0 && (
            <Button
              preset="clear"
              text={emptyDays ? "Hide empty days" : `Show empty days (${emptyCount})`}
              onPress={() => setEmptyDays(!emptyDays)}
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

function Reservation({
  load,
  mine,
  future,
  refetch,
}: {
  load: Load;
  mine: boolean;
  future: boolean;
  refetch: () => void;
}) {
  const colors = useColors();
  const open = useScheduleStore((s) => s.openScheduler);
  const cancel = () =>
    Alert.alert("Cancel this load?", load.load_type + " · " + when(load), [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel load",
        style: "destructive",
        onPress: async () => {
          const result = await api.deleteLoad(load.load_id);
          if (result.kind === "ok") {
            removeReminder(load.load_id);
            confirmAction();
          } else
            Alert.alert("Couldn’t confirm cancellation", "Check your schedule before trying again.");
          refetch();
        },
      },
    ]);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 16,
        borderWidth: 1,
        backgroundColor: colors.palette.neutral100,
        borderColor: mine ? colors.palette.primary400 : colors.separator,
        padding: 14,
        gap: 12,
      }}
    >
      <Image source={getLoadImage(load.load_type)} style={{ width: 44, height: 44, borderRadius: 14 }} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          weight="medium"
          style={{ color: mine ? colors.tint : colors.text }}
          text={(mine ? "You" : load.loadMember.username) + " · " + load.load_type}
        />
        <Text size="sm" text={range(load)} />
        {mine && future && (
          <Pressable accessibilityRole="button" hitSlop={6} onPress={() => open(load)}>
            <Text
              size="sm"
              weight="medium"
              style={{ color: colors.tint, paddingVertical: 6 }}
              text="Reschedule"
            />
          </Pressable>
        )}
      </View>
      {mine && (
        <Icon
          icon="trash"
          size={22}
          hitSlop={11}
          color={colors.error}
          accessibilityLabel={"Cancel " + load.load_type + " " + when(load)}
          onPress={cancel}
        />
      )}
    </View>
  );
}
