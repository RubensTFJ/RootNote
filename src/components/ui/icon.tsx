import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

const icons = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  shared: { ios: 'person.2.fill', android: 'group', web: 'group' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  arrowUp: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
  arrowDown: { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  share: { ios: 'square.and.arrow.up', android: 'ios_share', web: 'share' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  comment: { ios: 'bubble.left.fill', android: 'chat_bubble', web: 'chat_bubble' },
  folder: { ios: 'folder.fill', android: 'folder', web: 'folder' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted', web: 'format_list_bulleted' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  mail: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  link: { ios: 'link', android: 'link', web: 'link' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  logOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  alert: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
} as const;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={icons[name] as unknown as SymbolName} size={size} tintColor={color} />;
}
