import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { type ComponentType, type ReactNode, useSyncExternalStore } from "react";

// Optional mobile sidebar slot shared by participating plugins. Keep the row's
// RPC and navigation bound to its own installation even inside Mira.
type Theme = PluginSidebarViewProps["theme"];
type Row = { tabletFooter?: boolean; id: string; theme: Theme; render: (canOpen: () => boolean) => ReactNode };
type Entry = { id: string; Component: ComponentType<{tablet?:boolean; theme: Theme; canOpen: () => boolean; dismiss: () => void}> };
type Slot = { rows: Set<Entry>; wrappers: Set<ComponentType<Row>>; listeners: Set<() => void>; version: number };
const key = Symbol.for("june-oh.mira.phone-pins.v1");
const slot: Slot = (globalThis as typeof globalThis & { [key]?: Slot })[key] ??=
  { rows: new Set(), wrappers: new Set(), listeners: new Set(), version: 0 };
function notify() {
  slot.version++;
  for (const listener of slot.listeners) listener();
}
function subscribe(listener: () => void) {
  slot.listeners.add(listener);
  return () => { slot.listeners.delete(listener); };
}
function useSlot() {
  useSyncExternalStore(subscribe, () => slot.version);
  return slot;
}
import { defineSettings } from "@getpaseo/plugin";
import { useSettings } from "@getpaseo/plugin/client";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useLayoutEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { z } from "zod";
import { useLabels } from "./i18n";
import { RowGesture } from "./rowGesture";

const pins = defineSettings({
  id: "mobile-pins", scope: "device", version: 1,
  schema: z.object({ ids: z.array(z.string()).default([]) }),
});

export function enableMobilePins() {
  const Wrapper = (row: Row) => <Swipe {...row} />;
  slot.wrappers.add(Wrapper);
  notify();
  return () => { slot.wrappers.delete(Wrapper); notify(); };
}

const visible = new Set<string>();
let mountedLists = 0;
function Swipe({ id, theme, render, tabletFooter, copy = false }: Row & { copy?: boolean }) {
  const settings = useSettings(pins);
  const { t } = useLabels();
  const toast = useToast();
  const [gesture] = useState(() => new RowGesture());
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (copy || tabletFooter) return;
    visible.add(id);
    notify();
    return () => { visible.delete(id); notify(); };
  }, [id, copy, tabletFooter]);
  const ids = settings.status === "ready" ? settings.values.ids : [];
  const pinned = ids.includes(id);
  useSlot();
  if (tabletFooter && pinned && mountedLists) return null;
  const label = t(pinned ? "unpin" : "pin");
  const limit = 80;
  const opened = width === limit;
  const c = theme.colors;
  async function toggle() {
    if (settings.status !== "ready" || settings.saving) return;
    const next = pinned ? ids.filter(x => x !== id) : [...ids, id];
    if (!await settings.save({ids: next}, settings.revision)) {
      toast.error(t("actionFailed"));
      await settings.reload();
      return;
    }
    gesture.canPress = true;
    setWidth(0);
  }
  return <View testID={copy ? "mira-pinned-plugin" : "mira-plugin-row"} style={{overflow:"hidden", borderRadius:8}}>
    {width > 0 && <Pressable testID="mira-plugin-pin" accessibilityRole="button" accessibilityLabel={label}
      disabled={!opened || settings.status !== "ready" || settings.saving} onPress={() => void toggle()}
      style={{position:"absolute", left:0, top:0, bottom:0, width:limit, backgroundColor:c.surface2, alignItems:"center", justifyContent:"center"}}>
      <Icon name={pinned ? "PinOff" : "Pin"} size={16} color={c.accent}/>
      <Text numberOfLines={1} style={{fontSize:12, color:c.foreground}}>{label}</Text>
    </Pressable>}
    <View style={{ marginLeft:width, paddingRight:pinned && !width ? 20 : 0 }}
      onTouchStart={({nativeEvent:e}) => {
        if (!opened) gesture.start(e.touches[0]?.pageX ?? e.pageX,e.touches[0]?.pageY ?? e.pageY,e.touches.length);
      }}
      onTouchMove={({nativeEvent:e}) => {
        if (opened) return;
        gesture.move(e.touches[0]?.pageX ?? e.pageX,e.touches[0]?.pageY ?? e.pageY,e.touches.length,limit);
        setWidth(Math.min(gesture.distance,limit-1));
      }}
      onTouchCancel={() => { gesture.cancel(); setWidth(0); }}
      onTouchEnd={() => { if (!opened) setWidth(gesture.finish() ? limit : 0); }}>
      {render(() => gesture.canPress && !opened)}
      {pinned && !width && <View pointerEvents="none" style={{position:"absolute",right:4,top:0,bottom:0,justifyContent:"center"}}>
        <Icon name="Pin" size={14} color={c.accent}/>
      </View>}
      {opened && <Pressable accessibilityRole="button" accessibilityLabel={t("cancel")} onPress={() => { gesture.canPress = true; setWidth(0); }}
        style={{position:"absolute",top:0,left:0,right:0,bottom:0}}/>}
    </View>
  </View>;
}

export function MobilePins({theme,dismiss,layout}: PluginSidebarViewProps) {
  const settings = useSettings(pins);
  useLayoutEffect(() => {
    mountedLists++; notify();
    return () => { mountedLists--; notify(); };
  }, []);
  const rows = new Map([...useSlot().rows].map(row => [row.id, row.Component]));
  if (settings.status !== "ready") return null;
  return <>{settings.values.ids.map(id => {
    const Component = rows.get(id);
    if (!Component || visible.has(id)) return null;
    return <View key={id} style={{paddingHorizontal:8}}>
      <Swipe id={id} theme={theme} copy render={canOpen => <Component tablet={!layout.compact} theme={theme} canOpen={canOpen} dismiss={dismiss}/>}/>
    </View>;
  })}</>;
}
