import { Platform } from "react-native";
import { DraftBackground, NewWorkspaceBackground } from "./client/draft-background";
import type { PluginClientContext } from "@getpaseo/plugin/client";
import { makeSidebarItem } from "./client/sidebar";
import { makeLumaItem } from "./client/luma-button";

import { messages } from "./client/messages";
import { AppearanceSettings } from "./client/settings";

export default function contribute(client: PluginClientContext) {
  client.addSettingsScreen({
    id: "appearance",
    title: messages.message("appearance"),
    icon: "SlidersHorizontal",
    Component: AppearanceSettings,
  });
  const openAppearance = () => client.openSettings("appearance");
  if (Platform.OS === "web") {
    client.addSidebarFooterItem({
      id: "luma",
      title: "Luma",
      Component: makeSidebarItem(openAppearance),
    });
    client.addComposerItem({ id: "draft-background", Component: DraftBackground });
    client.addNewWorkspaceItem({ id: "workspace-background", Component: NewWorkspaceBackground });
  }
  return client.addComposerPillItem({
    id: "luma",
    title: messages.message("buttonTitle"),
    Component: makeLumaItem(openAppearance),
  });
}
