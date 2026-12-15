import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useData } from '../../state/DataProvider';
import { isOn } from '../../state/modules';
import { Icon, IconName } from '../../components/Icon';
import { FONT } from '../../components/ui';

export default function TabsLayout() {
  const { data, theme: t } = useData();
  // Android draws under the system navigation bar: keep the tabs above it.
  const { bottom } = useSafeAreaInsets();
  const m = data.settings.modules;
  const tab = (title: string, icon: IconName, visible = true) => ({
    title,
    href: visible ? undefined : null,
    tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={String(color)} />,
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.border, height: 64 + bottom, paddingTop: 6, paddingBottom: 8 + bottom },
        tabBarLabelStyle: { fontFamily: FONT.medium, fontSize: 11 },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab('היום', 'today')} />
      <Tabs.Screen name="tasks" options={tab('משימות', 'tasks')} />
      <Tabs.Screen name="study" options={tab(isOn(m, 'study') ? 'לימודים' : 'מבחנים', 'study', isOn(m, 'study') || isOn(m, 'exams'))} />
      <Tabs.Screen name="money" options={tab('כסף', 'money', isOn(m, 'money') || isOn(m, 'work'))} />
      <Tabs.Screen name="settings" options={tab('הגדרות', 'settings')} />
    </Tabs>
  );
}
