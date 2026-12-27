import * as Haptics from "expo-haptics"
export function confirmAction() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
