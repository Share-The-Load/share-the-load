import React, { FC, useCallback, useState } from "react";
import { TextStyle, TouchableOpacity, View, ViewStyle, Image, ScrollView, Alert } from "react-native";
import { AppStackScreenProps } from "app/navigators";
import {
  AvatarSelect,
  Button,
  DataLoader,
  Icon,
  ListItem,
  Screen,
  Text,
  TextField,
} from "app/components";
import { useColors, themedStyles, spacing } from "app/theme";
import { useAuthStore } from "app/store";
import { api } from "app/services/api";
import type { User } from "app/services/api/api.types";
import { Titles } from "app/constants/titles";

import { LaundryPreferences } from "app/components/LaundryPreferences";
import { confirmAction } from "app/utils/feedback";
import { AVATARS, getAvatarImage } from "app/constants/images";
import Modal from "react-native-modal";

function getProfileTitle(loads: number) {
  if (loads < 1) return "No Load Joe";
  const title = Titles.find((t) => loads < t.loads)?.title;
  return title || Titles[Titles.length - 1].title;
}

interface ProfileScreenProps extends AppStackScreenProps<"Profile"> {}

export const ProfileScreen: FC<ProfileScreenProps> = function ProfileScreen() {
  const colors = useColors();

  const { $titleStyle, $subheaderStyle } = useStyles();

  const { logout, distributeAuthToken } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [isLoadTimePicker, setIsLoadTimePicker] = useState(false);
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [avatar, setAvatar] = useState(1);

  const emailError = isSubmitted ? registerEmailValidationError() : "";
  const passwordError = isSubmitted ? registerPasswordValidationError() : "";

  function registerEmailValidationError() {
    if (email?.length === 0) return "can't be blank";
    if (email?.length < 6) return "must be at least 6 characters";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "must be a valid email address";
    return "";
  }

  function registerPasswordValidationError() {
    if (newPassword.length > 0 && newPassword.length < 6) return "must be at least 6 characters";
    return "";
  }

  const fetchProfile = useCallback(async (): Promise<User> => {
    distributeAuthToken();
    const response = await api.getProfile();
    if (response.kind === "ok") {
      return response.profile;
    }
    throw new Error("Failed to load profile");
  }, []);

  return (
    <DataLoader
      refreshOnReturn={!isEditing && !isLoadTimePicker}
      queryFn={fetchProfile}
      loadingMessage="Loading profile..."
    >
      {(profile, refetch) => {
        function callUpdateLoadTime(loadTime: number) {
          if (loadTime === profile.load_time) return;
          if (loadTime == null) return;
          api
            .updateLoadTime(loadTime)
            .then((result) => {
              if (result.kind === "ok") {
                confirmAction();
                refetch();
              } else Alert.alert("Couldn’t save load time");
            })
            .catch(() => Alert.alert("Couldn’t save changes", "Please try again."));
        }

        function callEditProfile() {
          setIsSubmitted(true);
          if (registerEmailValidationError()) return;
          if (registerPasswordValidationError()) return;
          api
            .editProfile(email, newPassword, avatar)
            .then((result) => {
              if (result.kind !== "ok")
                return Alert.alert("Couldn’t update profile", "Check your email and try again.");
              confirmAction();
              setNewPassword("");
              setIsEditing(false);
              refetch();
            })
            .catch(() => Alert.alert("Couldn’t save changes", "Please try again."));
        }

        function callDeleteAccount() {
          Alert.alert("Delete Account", "Are you sure you want to delete your account?", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              onPress: () => {
                api
                  .deleteAccount()
                  .then((result) => {
                    if (result.kind !== "ok")
                      return Alert.alert("Couldn’t delete your account", "Please try again.");
                    Alert.alert("Success", "Your account has been deleted.");
                    logout();
                  })
                  .catch(() => {
                    Alert.alert("Error", "An error occurred. Please try again later");
                  });
              },
            },
          ]);
        }

        return (
          <Screen preset="scroll" safeAreaEdges={["top"]} contentContainerStyle={$container}>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              <Image
                style={{
                  alignSelf: "flex-start",
                  marginEnd: spacing.md,
                  width: 100,
                  height: 100,
                  borderRadius: 6,
                }}
                source={getAvatarImage(profile.avatar)}
              />
              <View style={{ flex: 1 }}>
                <Text style={$titleStyle} text={profile.username} />
                <Text style={$subheaderStyle} text={profile.email} />
                <Text style={$subheaderStyle} text={`${profile.loads} loads shared`} />
                <Text style={$subheaderStyle} text={getProfileTitle(profile.loads)} />
                <Text style={$subheaderStyle} text={`Sharing Loads for ${profile.memberSince}`} />
              </View>
            </View>
            <Button
              preset="small"
              text="Edit Profile"
              onPress={() => {
                setEmail(profile.email || "");
                setAvatar(profile.avatar || 1);
                setIsSubmitted(false);
                setIsEditing(true);
              }}
            />
            <Text preset="subheading" style={{ marginTop: spacing.md }} text="Preferences" />
            <ListItem
              text="Load Time"
              RightComponent={
                <Button
                  preset="small"
                  text={`${profile.load_time} minutes`}
                  style={{
                    alignSelf: "center",
                    backgroundColor: colors.palette.accent100,
                    borderRadius: 10,
                    minWidth: 120,
                    height: 40,
                    justifyContent: "center",
                  }}
                  textStyle={{ color: colors.palette.accent800, fontSize: 18 }}
                  onPress={() => setIsLoadTimePicker(true)}
                />
              }
            />
            <Modal
              isVisible={isLoadTimePicker}
              onBackdropPress={() => setIsLoadTimePicker(false)}
              style={{ justifyContent: "flex-end", margin: 0 }}
            >
              <View
                style={{
                  backgroundColor: colors.palette.neutral100,
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  padding: spacing.lg,
                }}
              >
                <Text preset="subheading" text="Load Time" style={{ marginBottom: spacing.md }} />
                {[30, 60, 90, 120, 150, 180].map((minutes) => {
                  const isSelected = profile.load_time === minutes;
                  return (
                    <TouchableOpacity
                      key={minutes}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingVertical: spacing.sm,
                        paddingHorizontal: spacing.md,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.separator,
                      }}
                      onPress={() => {
                        callUpdateLoadTime(minutes);
                        setIsLoadTimePicker(false);
                      }}
                    >
                      <Text
                        text={`${minutes} minutes`}
                        style={{
                          fontSize: 18,
                          color: isSelected ? colors.palette.primary600 : colors.text,
                          fontWeight: isSelected ? "bold" : "normal",
                        }}
                      />
                      {isSelected && <Icon icon="check" size={20} color={colors.palette.primary600} />}
                    </TouchableOpacity>
                  );
                })}
                <Button
                  preset="default"
                  text="Cancel"
                  style={{ marginTop: spacing.md }}
                  onPress={() => setIsLoadTimePicker(false)}
                />
              </View>
            </Modal>
            <LaundryPreferences profile={profile} refetch={refetch} />
            <View style={$buttonContainer}>
              <Button preset="default" text="Log Out" onPress={logout} />
              <Button
                style={{ marginVertical: spacing.sm }}
                preset="filled"
                text="Delete Account"
                onPress={callDeleteAccount}
              />
            </View>
            <Modal
              isVisible={isEditing}
              backdropColor={colors.palette.neutral100}
              backdropOpacity={1}
              scrollHorizontal={true}
              coverScreen={true}
            >
              <ScrollView style={{ marginTop: spacing.xxxl }}>
                <Text preset="subheading" style={{ marginBottom: 20 }} text="Edit Profile" />

                <TextField
                  value={profile.username}
                  editable={false}
                  containerStyle={{ marginBottom: spacing.md }}
                />
                <TextField
                  value={email}
                  onChangeText={setEmail}
                  containerStyle={{ marginBottom: spacing.md }}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  keyboardType="email-address"
                  label="Email"
                  placeholder="Enter your email"
                  helper={emailError}
                  status={emailError ? "error" : undefined}
                />
                <Text preset="formLabel" style={{ marginBottom: 20 }} text="Avatar" />
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "center",
                    alignContent: "flex-start",
                    flexWrap: "wrap",
                  }}
                >
                  {AVATARS.map((group, index) => (
                    <AvatarSelect
                      key={group}
                      avatar={group}
                      selected={index + 1 === avatar}
                      onPress={() => setAvatar(index + 1)}
                    ></AvatarSelect>
                  ))}
                </View>

                <TextField
                  value={newPassword}
                  onChangeText={setNewPassword}
                  containerStyle={{ marginBottom: spacing.md }}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect={false}
                  keyboardType="default"
                  label="Change Password"
                  secureTextEntry
                  placeholder="Leave blank to keep your password"
                  helper="Must be at least 6 characters"
                  status={passwordError ? "error" : undefined}
                />

                <View style={$buttonContainer}>
                  <Button
                    preset="primary"
                    text="Save"
                    style={{ marginBottom: spacing.sm }}
                    onPress={() => callEditProfile()}
                    disabledStyle={{
                      backgroundColor: colors.palette.neutral400,
                    }}
                    disabled={emailError !== ""}
                  />
                  <Button
                    preset="default"
                    text="Cancel"
                    onPress={() => {
                      setIsEditing(false);
                      setNewPassword("");
                    }}
                  />
                </View>
              </ScrollView>
            </Modal>
          </Screen>
        );
      }}
    </DataLoader>
  );
};

const $container: ViewStyle = {
  paddingTop: spacing.md,
  paddingBottom: spacing.md,
  paddingHorizontal: spacing.lg,
};

const $buttonContainer: ViewStyle = {
  marginVertical: spacing.md,
};

const useStyles = themedStyles((colors) => {
  const $titleStyle: TextStyle = {
    flexGrow: 1,
    color: colors.palette.primary600,
    fontSize: 25,
  };

  const $subheaderStyle: TextStyle = {
    paddingVertical: spacing.xxxs,
    color: colors.textDim,
  };
  return { $titleStyle, $subheaderStyle };
});
