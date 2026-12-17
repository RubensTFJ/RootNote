import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type NativeSyntheticEvent, type NativeTouchEvent, type PointerEvent } from 'react-native';

import { colors } from '@/constants/theme';

type Props = {
  first: ReactNode;
  second: ReactNode;
  axis: 'horizontal' | 'vertical';
  storageKey?: string;
  secondCollapsed?: boolean;
  secondExpanded?: boolean;
  collapsedSecondSize?: number;
};
const clamp = (value: number, axis: Props['axis']) => Math.min(axis === 'vertical' ? 0.65 : 0.75, Math.max(0.25, value));

export function ResizableSplitView({ first, second, axis, storageKey = 'default', secondCollapsed = false, secondExpanded = false, collapsedSecondSize = 64 }: Props) {
  const [ratio, setRatio] = useState(0.5);
  const [dragging, setDragging] = useState(false);
  const size = useRef(1);
  const ratioRef = useRef(0.5);
  const draggingRef = useRef(false);
  const startRatio = useRef(0.5);
  const startCoordinate = useRef(0);
  const preferenceKey = `rootnote:split:${Platform.OS}:${storageKey}`;
  const legacyPreferenceKey = `rootnote:split:${Platform.OS}:${storageKey}`;

  useEffect(() => {
    AsyncStorage.getItem(preferenceKey).then(async (current) => {
      const stored = current ?? await AsyncStorage.getItem(legacyPreferenceKey);
      if (current === null && stored !== null) await AsyncStorage.setItem(preferenceKey, stored);
      const value = Number(stored);
      if (value >= 0.25 && value <= 0.75) {
        const safe = clamp(value, axis);
        ratioRef.current = safe;
        setRatio(safe);
      }
    }).catch(() => undefined);
  }, [axis, legacyPreferenceKey, preferenceKey]);

  const update = useCallback((next: number) => {
    const safe = clamp(next, axis);
    ratioRef.current = safe;
    setRatio(safe);
    return safe;
  }, [axis]);

  const commit = useCallback((next: number) => {
    const safe = update(next);
    AsyncStorage.setItem(preferenceKey, String(safe)).catch(() => undefined);
  }, [preferenceKey, update]);

  const beginResize = useCallback((coordinate: number) => {
    startRatio.current = ratioRef.current;
    startCoordinate.current = coordinate;
    draggingRef.current = true;
    setDragging(true);
  }, []);
  const resizeTo = useCallback((coordinate: number) => {
    const delta = coordinate - startCoordinate.current;
    update(startRatio.current + delta / size.current);
  }, [update]);
  const finishResize = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    commit(ratioRef.current);
  }, [commit]);

  const touchCoordinate = (event: NativeSyntheticEvent<NativeTouchEvent>) => axis === 'horizontal' ? event.nativeEvent.pageX : event.nativeEvent.pageY;
  const startResize = (event: NativeSyntheticEvent<NativeTouchEvent>) => beginResize(touchCoordinate(event));
  const resize = (event: NativeSyntheticEvent<NativeTouchEvent>) => resizeTo(touchCoordinate(event));

  const onLayout = (event: LayoutChangeEvent) => {
    size.current = axis === 'horizontal' ? event.nativeEvent.layout.width : event.nativeEvent.layout.height;
  };
  const keyboardProps = Platform.OS === 'web' ? {
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const decreasing = event.key === (axis === 'horizontal' ? 'ArrowLeft' : 'ArrowUp');
      const increasing = event.key === (axis === 'horizontal' ? 'ArrowRight' : 'ArrowDown');
      if (decreasing || increasing) { event.preventDefault(); commit(ratioRef.current + (increasing ? 0.05 : -0.05)); }
      if (event.key === 'Home') { event.preventDefault(); commit(0.25); }
      if (event.key === 'End') { event.preventDefault(); commit(0.75); }
    },
  } : {};
  const pointerCoordinate = (event: PointerEvent) => axis === 'horizontal' ? event.nativeEvent.pageX : event.nativeEvent.pageY;
  const pointerProps = Platform.OS === 'web' ? {
    onPointerDown: (event: PointerEvent) => {
      if (event.nativeEvent.button !== 0) return;
      event.preventDefault();
      beginResize(pointerCoordinate(event));
      const target = event.currentTarget as unknown as { setPointerCapture?: (pointerId: number) => void };
      target.setPointerCapture?.(event.nativeEvent.pointerId);
    },
    onPointerMove: (event: PointerEvent) => {
      if (!draggingRef.current) return;
      event.preventDefault();
      resizeTo(pointerCoordinate(event));
    },
    onPointerUp: (event: PointerEvent) => {
      const target = event.currentTarget as unknown as { releasePointerCapture?: (pointerId: number) => void };
      target.releasePointerCapture?.(event.nativeEvent.pointerId);
      finishResize();
    },
    onPointerCancel: finishResize,
  } : {};
  const responderProps = Platform.OS !== 'web' ? {
    onStartShouldSetResponder: () => true,
    onStartShouldSetResponderCapture: () => true,
    onMoveShouldSetResponder: () => true,
    onMoveShouldSetResponderCapture: () => true,
    onResponderGrant: startResize,
    onResponderMove: resize,
    onResponderRelease: finishResize,
    onResponderTerminate: finishResize,
    onResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  } : {};

  const collapsed = axis === 'vertical' && secondCollapsed;
  const effectiveRatio = axis === 'vertical' && secondExpanded ? 0.25 : ratio;

  return (
    <View onLayout={onLayout} style={[styles.container, axis === 'vertical' && styles.vertical]}>
      <View testID="split-pane-first" style={[styles.pane, { flex: collapsed ? 1 : effectiveRatio }]}>{first}</View>
      {!collapsed && (
        <View
          testID="split-pane-divider"
          {...responderProps}
          {...pointerProps}
          {...keyboardProps}
          focusable={Platform.OS === 'web'}
          accessibilityRole="adjustable"
          accessibilityLabel="Resize task and notes panes"
          accessibilityValue={{ min: 25, max: 75, now: Math.round(effectiveRatio * 100), text: `${Math.round(effectiveRatio * 100)} percent` }}
          accessibilityActions={[{ name: 'increment', label: 'Increase first pane' }, { name: 'decrement', label: 'Decrease first pane' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'increment') commit(ratioRef.current + 0.05);
            if (event.nativeEvent.actionName === 'decrement') commit(ratioRef.current - 0.05);
          }}
          style={[styles.divider, axis === 'vertical' && styles.dividerVertical, dragging && styles.dividerActive]}>
          <View style={[styles.grip, axis === 'vertical' && styles.gripVertical]} />
        </View>
      )}
      <View
        testID="split-pane-second"
        style={[
          styles.pane,
          collapsed
            ? { flexBasis: collapsedSecondSize, flexGrow: 0, flexShrink: 0, height: collapsedSecondSize }
            : { flex: 1 - effectiveRatio },
        ]}>
        {second}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0, flexDirection: 'row' },
  vertical: { flexDirection: 'column' }, pane: { minWidth: 0, minHeight: 0, overflow: 'hidden' },
  divider: { width: 11, backgroundColor: colors.sidebar, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  dividerVertical: { width: '100%', height: 11, borderLeftWidth: 0, borderRightWidth: 0, borderTopWidth: 1, borderBottomWidth: 1 },
  dividerActive: { backgroundColor: colors.surfaceMuted },
  grip: { width: 2, height: 36, borderRadius: 2, backgroundColor: colors.inkMuted },
  gripVertical: { width: 38, height: 3 },
});
