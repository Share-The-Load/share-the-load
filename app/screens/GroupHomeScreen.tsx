import React, { FC, useCallback, useState } from "react";
import { View, ViewStyle, Image, TextStyle, Alert, Platform, ScrollView, Share } from "react-native";
import { AppStackScreenProps } from "app/navigators";
import Config from "app/config";
import {
  AvatarSelect,
  Button,
  Card,
  DataLoader,
  Icon,
  Screen,
  Text,
  TextField,
  Toggle,
} from "app/components";
import { useAuthStore } from "app/store";
import { api } from "app/services/api";
import { useColors, themedStyles, spacing } from "app/theme";
import { GROUPS, getAvatarImage, getGroupImage } from "app/constants/images";
import { Titles } from "app/constants/titles";
import Modal from "react-native-modal";
import type { Group } from "app/services/api/api.types";

const MAX_GROUP_NAME_LENGTH = 25;

function getMemberTitle(loads: number) {
  if (loads < 1) return "No Load Joe";
  const title = Titles.find((t) => loads < t.loads)?.title;
  return title || Titles[Titles.length - 1].title;
}

interface GroupHomeScreenProps extends AppStackScreenProps<"GroupHome"> {}

export const GroupHomeScreen: FC<GroupHomeScreenProps> = function GroupHomeScreen() {
  const colors = useColors();

  const {
    $headerCard,
    $sloganText,
    $statsCard,
    $statNumber,
    $statLabel,
    $statDivider,
    $sectionLabel,
    $membersDivider,
    $ownerBadge,
    $ownerBadgeText,
    $modalSection,
    $disabledButton,
  } = useStyles();

  const { userGroupId, userId, setUserGroupId, distributeAuthToken } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [usePasscode, setUsePasscode] = useState(false);
  const [slogan, setSlogan] = useState("");
  const [avatar, setAvatar] = useState(1);

  const groupNameError = createGroupNameValidation();

  function createGroupNameValidation() {
    if (groupName.length === 0) return "can't be blank";
    if (groupName.length < 6) return "must be at least 6 characters";
    if (groupName.length > MAX_GROUP_NAME_LENGTH)
      return `can't be more than ${MAX_GROUP_NAME_LENGTH} characters`;
    return "";
  }

  const fetchGroupDetails = useCallback(async (): Promise<Group> => {
    distributeAuthToken();
    const response = await api.getGroupDetails(userGroupId);
    if (response.kind === "ok" && response.group) {
      return response.group;
    }
    throw new Error("Failed to load group details");
  }, [userGroupId]);

  return (
    <DataLoader
      refreshOnReturn={!isEditing}
      queryFn={fetchGroupDetails}
      loadingMessage="Loading group..."
    >
      {(yourGroup, refetch) => {
        function removeMemberFunction(memberId: number | undefined) {
          Alert.alert("Remove member?", "They will lose access to this group’s schedule.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Remove",
              style: "destructive",
              onPress: async () => {
                const result = await api.removeMember(memberId);
                if (result.kind === "ok") refetch();
                else Alert.alert("Couldn’t remove member", "Please try again.");
              },
            },
          ]);
        }

        function leaveGroupFunction() {
          const owner = yourGroup.owner_id === userId;
          const message =
            yourGroup.members.length === 1
              ? "This will delete the empty group."
              : owner
                ? "Ownership will transfer to another member."
                : "You will lose access to this schedule.";
          Alert.alert("Leave group?", message, [
            { text: "Cancel", style: "cancel" },
            {
              text: "Leave",
              style: "destructive",
              onPress: async () => {
                const result = await api.leaveGroup();
                if (result.kind === "ok") setUserGroupId(undefined);
                else Alert.alert("Couldn’t leave group", "Please try again.");
              },
            },
          ]);
        }

        function fetchNewSloganFunction() {
          api
            .fetchNewSlogan()
            .then((response) => {
              if (response.kind === "ok" && response.slogan) {
                setSlogan(response.slogan);
              }
            })
            .catch(() => Alert.alert("Couldn’t load a slogan", "Please try again."));
        }

        async function submitEditGroup() {
          const result = await api.editGroup(groupName, slogan, avatar, passcode);
          if (result.kind !== "ok") return Alert.alert("Couldn’t save changes", "Please try again.");
          setPasscode("");
          setIsEditing(false);
          refetch();
        }

        function disablePasscode() {
          Alert.alert("Disable Passcode", "Are you sure you want to disable the passcode?", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Disable",
              onPress: () => {
                api.removeGroupPasscode().then((result) => {
                  if (result.kind !== "ok") return Alert.alert("Couldn’t remove the passcode");
                  setPasscode("");
                  setUsePasscode(false);
                  refetch();
                });
              },
            },
          ]);
        }

        async function shareInviteLink() {
          try {
            distributeAuthToken();
            const response = await api.getInviteCode(yourGroup.group_id);
            if (response.kind === "ok") {
              const url = `${Config.API_URL}/invite/${response.inviteCode}`;
              await Share.share(
                Platform.OS === "ios"
                  ? {
                      url,
                      title: `Join "${yourGroup.name}" on Share The Load!`,
                      message: `Join my group "${yourGroup.name}" on Share The Load!`,
                    }
                  : {
                      message: `Join my group "${yourGroup.name}" on Share The Load! ${url}`,
                    },
                {
                  subject: `Join "${yourGroup.name}" on Share The Load!`,
                },
              );
            } else {
              Alert.alert("Error", "Could not generate invite link");
            }
          } catch {
            Alert.alert("Couldn’t share the invite", "Please try again.");
          }
        }

        return (
          <Screen preset="scroll" safeAreaEdges={["top"]} contentContainerStyle={$container}>
            {/* Header Banner */}
            <View style={$headerCard}>
              <Image source={getGroupImage(yourGroup.avatar_id)} style={$bannerImage} />
              <View style={$headerOverlay}>
                <View style={$headerRow}>
                  <Text preset="heading" style={$headerTitle} text={yourGroup.name} />
                  {yourGroup.owner_id === userId && (
                    <Icon
                      icon="settings"
                      color={colors.palette.neutral500}
                      accessibilityLabel="Edit group"
                      onPress={() => {
                        setGroupName(yourGroup.name);
                        setSlogan(yourGroup.slogan);
                        setAvatar(yourGroup.avatar_id);
                        setUsePasscode(false);
                        setIsEditing(true);
                      }}
                    />
                  )}
                </View>
                <Text style={$sloganText} text={yourGroup.slogan} />
              </View>
            </View>

            {/* Stats */}
            <View style={$statsCard}>
              <View style={$statItem}>
                <Text style={$statNumber} text={`${yourGroup.totalLoads}`} />
                <Text style={$statLabel} text="Total Loads" />
              </View>
              <View style={$statDivider} />
              <View style={$statItem}>
                <Text style={$statNumber} text={`${yourGroup.members.length}`} />
                <Text style={$statLabel} text="Members" />
              </View>
            </View>

            {/* Share Invite Link */}
            <Button
              preset="default"
              text="Share Invite Link"
              style={$shareButton}
              onPress={shareInviteLink}
            />

            {/* Members */}
            <Text preset="formLabel" text="MEMBERS" style={$sectionLabel} />
            <View style={$membersDivider} />

            {yourGroup.members.map((member) => (
              <Card
                key={member.user_id}
                heading={member.username}
                content={getMemberTitle(member.loads)}
                footer={`${member.loads} loads shared`}
                style={$memberCard}
                LeftComponent={<Image source={getAvatarImage(member.avatar_id)} style={$memberAvatar} />}
                RightComponent={
                  <View style={$memberAction}>
                    {member.isOwner ? (
                      <View style={$ownerBadge}>
                        <Text style={$ownerBadgeText} text="Owner" />
                      </View>
                    ) : (
                      yourGroup.owner_id === userId && (
                        <Icon
                          icon="user_minus"
                          size={26}
                          color={colors.palette.angry500}
                          onPress={() => removeMemberFunction(member.user_id)}
                        />
                      )
                    )}
                  </View>
                }
              />
            ))}

            <View style={$buttonContainer}>
              <Button
                preset="secondary"
                style={$button}
                text="Leave Group"
                onPress={leaveGroupFunction}
              />
            </View>
            <Modal
              isVisible={isEditing}
              backdropColor={colors.palette.neutral200}
              backdropOpacity={1}
              scrollHorizontal={true}
              coverScreen={true}
            >
              <ScrollView style={$modalScroll}>
                <Text preset="heading" style={$modalTitle} text="Edit Group" />

                <View style={$modalSection}>
                  <TextField
                    value={groupName}
                    onChangeText={setGroupName}
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect={false}
                    keyboardType="default"
                    label="Group Name"
                    placeholder="Super Cleaners"
                    helper={groupNameError}
                    status={groupNameError ? "error" : undefined}
                    containerStyle={$modalField}
                  />
                  <TextField
                    value={slogan}
                    onChangeText={setSlogan}
                    editable={false}
                    label="Group Slogan"
                    containerStyle={$modalField}
                    RightAccessory={() => (
                      <Button
                        style={$changeSloganButton}
                        text="Change"
                        preset="small"
                        onPress={fetchNewSloganFunction}
                      />
                    )}
                  />
                </View>

                <View style={$modalSection}>
                  <Text preset="formLabel" style={$avatarLabel} text="Group Avatar" />
                  <View style={$avatarGrid}>
                    {GROUPS.map((group, index) => (
                      <AvatarSelect
                        key={group}
                        avatar={group}
                        selected={index + 1 === avatar}
                        onPress={() => setAvatar(index + 1)}
                      />
                    ))}
                  </View>
                </View>

                <View style={$modalSection}>
                  {yourGroup.hasPasscode ? (
                    <>
                      <Toggle
                        value={true}
                        onValueChange={disablePasscode}
                        variant="switch"
                        label="Use a passcode?"
                        labelPosition="left"
                        containerStyle={$modalField}
                      />
                      <TextField
                        value={passcode}
                        onChangeText={setPasscode}
                        containerStyle={$modalField}
                        autoCapitalize="none"
                        autoComplete="off"
                        autoCorrect={false}
                        keyboardType="default"
                        label="Change Passcode"
                        secureTextEntry
                        placeholder="Enter a passcode"
                      />
                    </>
                  ) : (
                    <>
                      <Toggle
                        value={usePasscode}
                        onValueChange={() => {
                          setPasscode("");
                          setUsePasscode(!usePasscode);
                        }}
                        variant="switch"
                        label="Add a passcode?"
                        labelPosition="left"
                        containerStyle={$modalField}
                      />
                      {usePasscode && (
                        <TextField
                          value={passcode}
                          onChangeText={setPasscode}
                          containerStyle={$modalField}
                          autoCapitalize="none"
                          autoComplete="off"
                          autoCorrect={false}
                          keyboardType="default"
                          label="Passcode"
                          secureTextEntry
                          placeholder="Enter a passcode"
                          helper={passcode ? "" : "Passcode is required"}
                          status={passcode === "" ? "error" : undefined}
                        />
                      )}
                    </>
                  )}
                </View>

                <View style={$modalButtons}>
                  <Button
                    preset="primary"
                    text="Save"
                    style={$button}
                    onPress={() => {
                      submitEditGroup();
                    }}
                    disabledStyle={$disabledButton}
                    disabled={!!groupNameError || (usePasscode && !passcode)}
                  />
                  <Button
                    preset="default"
                    text="Cancel"
                    onPress={() => {
                      setIsEditing(false);
                      setPasscode("");
                      setUsePasscode(false);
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
  paddingBottom: spacing.xxl,
  paddingHorizontal: spacing.lg,
};

const $bannerImage: any = {
  width: "100%",
  height: 110,
};

const $headerOverlay: ViewStyle = {
  padding: spacing.md,
};

const $headerRow: ViewStyle = {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: spacing.xxs,
};

const $headerTitle: TextStyle = {
  flex: 1,
  marginRight: spacing.sm,
};

const $statItem: ViewStyle = {
  flex: 1,
  alignItems: "center",
};

const $shareButton: ViewStyle = {
  marginBottom: spacing.lg,
};

const $memberCard: ViewStyle = {
  alignContent: "center",
  justifyContent: "center",
  alignItems: "center",
  marginVertical: spacing.xxs,
};

const $memberAvatar: any = {
  width: 56,
  height: 56,
  borderRadius: 10,
  marginEnd: spacing.xs,
};

const $memberAction: ViewStyle = {
  justifyContent: "center",
  alignItems: "center",
  alignSelf: "center",
};

const $button: ViewStyle = {
  marginBottom: spacing.xs,
};

const $buttonContainer: ViewStyle = {
  marginVertical: spacing.md,
};

const $modalScroll: ViewStyle = {
  marginTop: spacing.xxxl,
};

const $modalTitle: TextStyle = {
  marginBottom: spacing.lg,
};

const $modalField: ViewStyle = {
  marginBottom: spacing.md,
};

const $changeSloganButton: ViewStyle = {
  alignSelf: "center",
};

const $avatarLabel: TextStyle = {
  marginBottom: spacing.md,
};

const $avatarGrid: ViewStyle = {
  flexDirection: "row",
  justifyContent: "center",
  alignContent: "flex-start",
  flexWrap: "wrap",
};

const $modalButtons: ViewStyle = {
  marginVertical: spacing.md,
};

const useStyles = themedStyles((colors) => {
  const $headerCard: ViewStyle = {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colors.palette.neutral100,
    marginBottom: spacing.md,
    shadowColor: colors.palette.neutral900,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  };

  const $sloganText: TextStyle = {
    color: colors.textDim,
    fontStyle: "italic",
    fontSize: 15,
  };

  const $statsCard: ViewStyle = {
    flexDirection: "row",
    backgroundColor: colors.palette.neutral100,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
    alignItems: "center",
    shadowColor: colors.palette.neutral900,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  };

  const $statNumber: TextStyle = {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700",
    color: colors.palette.primary700,
  };

  const $statLabel: TextStyle = {
    fontSize: 13,
    color: colors.textDim,
    marginTop: spacing.xxxs,
  };

  const $statDivider: ViewStyle = {
    width: 1,
    height: 36,
    backgroundColor: colors.separator,
  };

  const $sectionLabel: TextStyle = {
    color: colors.textDim,
    fontSize: 13,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  };

  const $membersDivider: ViewStyle = {
    height: 1,
    backgroundColor: colors.separator,
    marginBottom: spacing.sm,
  };

  const $ownerBadge: ViewStyle = {
    backgroundColor: colors.palette.primary50,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxxs,
    borderRadius: 12,
  };

  const $ownerBadgeText: TextStyle = {
    color: colors.palette.primary700,
    fontSize: 12,
    fontWeight: "600",
  };

  const $modalSection: ViewStyle = {
    backgroundColor: colors.palette.neutral100,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: colors.palette.neutral900,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  };

  const $disabledButton: ViewStyle = {
    backgroundColor: colors.palette.neutral400,
  };
  return {
    $headerCard,
    $sloganText,
    $statsCard,
    $statNumber,
    $statLabel,
    $statDivider,
    $sectionLabel,
    $membersDivider,
    $ownerBadge,
    $ownerBadgeText,
    $modalSection,
    $disabledButton,
  };
});
