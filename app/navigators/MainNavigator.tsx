import React from "react";

import { BottomTabScreenProps, createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useColors, typography } from "app/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { GroupHomeScreen, HomeScreen, InsightsScreen, ProfileScreen } from "app/screens";
import { CompositeScreenProps, useLocale } from "@react-navigation/native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { AppStackParamList, AppStackScreenProps } from "./AppNavigator";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ScheduleModal } from "app/components/ScheduleModal";
import { useScheduleStore } from "app/store";

export type MainNavigatorParamList = {
  Home: undefined;
  GroupHome: undefined;
  ScheduleLoad: undefined;
  Insights: undefined;
  Profile: undefined;
};

export type MainTabScreenProps<T extends keyof MainNavigatorParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainNavigatorParamList, T>,
  AppStackScreenProps<keyof AppStackParamList>
>;

const Tab = createBottomTabNavigator<MainNavigatorParamList>();
const barPadding = 6;

function TabHighlight({ index, count }: { index: number; count: number }) {
  const colors = useColors();
  const { direction } = useLocale();
  const position = useSharedValue(index);

  React.useEffect(() => {
    position.value = withSpring(index, {
      duration: 400,
      dampingRatio: 1,
      overshootClamping: true,
      reduceMotion: ReduceMotion.System,
    });
  }, [index, position]);

  // Translate in tab widths so resizing keeps the highlight aligned mid-flight.
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: `${position.value * (direction === "rtl" ? -100 : 100)}%` as const }],
  }));

  return (
    <View style={styles.track} pointerEvents="none">
      <Animated.View
        style={[styles.item, { width: `${100 / count}%`, backgroundColor: colors.palette.primary50 }, slide]}
      />
    </View>
  );
}

// Placeholder — never actually rendered since we intercept the tab press
function ScheduleLoadPlaceholder() {
  return <View />;
}

const icons = {
  Home: ["home-outline", "home"],
  GroupHome: ["people-outline", "people"],
  Insights: ["stats-chart-outline", "stats-chart"],
  Profile: ["person-outline", "person"],
} as const;

export function MainNavigator() {
  const colors = useColors();
  const { bottom, left, right } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isScheduling = useScheduleStore((s) => s.isScheduling);
  const openScheduler = useScheduleStore((s) => s.openScheduler);
  const availableWidth = width - left - right;
  const compact = availableWidth < 375;
  const active = colors.dark ? colors.tint : colors.palette.primary900;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Tab.Navigator
        screenOptions={({ route, navigation }) => ({
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarStyle: [
            styles.bar,
            {
              width: availableWidth - (compact ? 16 : 28),
              marginBottom: Math.max(bottom, 10),
              backgroundColor: colors.palette.neutral100,
              borderColor: colors.separator,
              shadowColor: colors.hero,
            },
          ],
          tabBarActiveTintColor: active,
          tabBarInactiveTintColor: colors.textDim,
          tabBarBackground: () => {
            const { routes } = navigation.getState();
            return <TabHighlight index={routes.findIndex((tab) => tab.key === route.key)} count={routes.length} />;
          },
          tabBarLabelPosition: "below-icon",
          tabBarLabelStyle: [styles.label, compact && styles.small],
          tabBarItemStyle: styles.item,
          tabBarIcon: ({ focused, color }) =>
            route.name === "ScheduleLoad" ? null : (
              <Ionicons name={icons[route.name][focused ? 1 : 0]} color={color} size={23} />
            ),
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen
          name="GroupHome"
          component={GroupHomeScreen}
          options={{ title: "Group", tabBarAccessibilityLabel: "Your Group" }}
        />
        <Tab.Screen
          name="ScheduleLoad"
          component={ScheduleLoadPlaceholder}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              openScheduler();
            },
          }}
          options={{
            tabBarButton: ({ onPress }) => (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Schedule a load"
                style={styles.schedule}
                onPress={onPress}
                activeOpacity={0.7}
              >
                <View style={[styles.add, { backgroundColor: colors.action }]}>
                  <Ionicons name="add" color={colors.onAction} size={27} />
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  maxFontSizeMultiplier={1.2}
                  style={[styles.label, compact && styles.small, { color: active }]}
                >
                  Schedule
                </Text>
              </TouchableOpacity>
            ),
          }}
        />
        <Tab.Screen name="Insights" component={InsightsScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
      {isScheduling && <ScheduleModal />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignSelf: "center",
    maxWidth: 540,
    height: 70,
    marginTop: 6,
    paddingHorizontal: barPadding,
    paddingTop: barPadding,
    paddingBottom: barPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: 32,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  track: {
    flex: 1,
    flexDirection: "row",
    margin: barPadding,
  },
  item: {
    borderRadius: 26,
    overflow: "hidden",
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: typography.primary.semiBold,
    marginBottom: 1,
  },
  small: { fontSize: 10 },
  schedule: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 1,
    paddingBottom: 5,
  },
  add: {
    width: 44,
    height: 31,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
});
