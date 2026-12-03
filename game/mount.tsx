"use client";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import type { MochiUI, ScreenName, ScreenProps } from "./bridge";
import LessonScreen from "./screens/LessonScreen";
import TestScreen from "./screens/TestScreen";

// Every screen that has been moved to React. Port another one: write it in game/screens/,
// add its props to ScreenProps in bridge.ts, list it here, and call MochiUI.mount() from app.js.
const SCREENS: { [N in ScreenName]: ComponentType<ScreenProps[N]> } = {
  lesson: LessonScreen,
  test: TestScreen,
};

export function registerMochiUI() {
  const ui: MochiUI = {
    mount(name, el, props) {
      const Screen = SCREENS[name] as ComponentType<ScreenProps[typeof name]>;
      el.classList.add("no-ic");   // iconize.js must not edit DOM that React owns
      const root = createRoot(el);
      root.render(<Screen {...props} />);
      return () => root.unmount();
    },
  };
  window.MochiUI = ui;
}
