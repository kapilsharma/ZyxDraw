/**
 * Obsidian's own notices, menus and icons for the editor from the package (`EditorUi`, #66), so
 * the drawing area looks and feels like the rest of Obsidian.
 */
import { Menu, Notice, Platform, setIcon } from "obsidian";
import type { EditorUi } from "@zoeynyxx/zyxd/editor";

export const obsidianUi: EditorUi = {
  notice(text) {
    new Notice(text);
  },
  menu(entries, at) {
    const menu = new Menu();
    for (const entry of entries) {
      if (entry === "separator") menu.addSeparator();
      else menu.addItem((i) => i.setTitle(entry.title).setIcon(entry.icon).onClick(entry.action));
    }
    menu.showAtMouseEvent(at);
  },
  icon(el, name) {
    setIcon(el, name);
  },
  get isMac() {
    return Platform.isMacOS;
  },
};
