import React, { createContext, useContext, useReducer } from "react";

export type LayerPolicy = "close" | "block" | "delegate";
export type LayerKind = "screen" | "overlay";

export type Layer = {
  id: string;
  kind: LayerKind;
  name: string;
  props?: any;
  policy: LayerPolicy;
};

type State = {
  stack: Layer[];
};

type Action =
  | { type: "PUSH"; layer: Layer }
  | { type: "POP" }
  | { type: "REPLACE_TOP"; layer: Layer }
  | { type: "RESET_TO"; name: string };

const NavigationContext = createContext<{
  state: State;
  push: (layer: Layer) => void;
  pop: () => boolean;
  replaceTop: (layer: Layer) => void;
  navigate: (screenName: string) => void;
  open: (
    name: string,
    props?: any,
    policy?: LayerPolicy,
    kind?: LayerKind,
  ) => void;
  closeTop: () => boolean;
  canGoBack: () => boolean;
  top: () => Layer | null;
} | null>(null);

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "PUSH":
      return { stack: [...state.stack, action.layer] };
    case "POP": {
      if (state.stack.length <= 1) return state;
      return { stack: state.stack.slice(0, -1) };
    }
    case "REPLACE_TOP": {
      if (state.stack.length === 0) return { stack: [action.layer] };
      return { stack: [...state.stack.slice(0, -1), action.layer] };
    }
    case "RESET_TO": {
      const idx = state.stack.findIndex(
        (s) => s.name === action.name && s.kind === "screen",
      );
      if (idx === -1) return state;
      return { stack: state.stack.slice(0, idx + 1) };
    }
    default:
      return state;
  }
}

export function NavigationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const initial: State = {
    stack: [
      {
        id: `screen:home`,
        kind: "screen",
        name: "home",
        props: undefined,
        policy: "close",
      },
    ],
  };

  const [state, dispatch] = useReducer(reducer, initial);

  const push = (layer: Layer) => dispatch({ type: "PUSH", layer });
  // Pop respecting layer policy (used for gestures/back)
  const pop = () => {
    const top = state.stack[state.stack.length - 1];
    if (!top) return false;
    // Respect policy
    if (top.policy === "block") return false;
    if (top.policy === "delegate") return false;
    if (state.stack.length <= 1) return false;
    dispatch({ type: "POP" });
    return true;
  };

  const replaceTop = (layer: Layer) => dispatch({ type: "REPLACE_TOP", layer });

  const navigate = (screenName: string) => {
    // If top is a screen, replace it; else push screen
    const top = state.stack[state.stack.length - 1];
    const layer: Layer = {
      id: `screen:${screenName}`,
      kind: "screen",
      name: screenName,
      props: undefined,
      policy: "close",
    };
    if (top && top.kind === "screen") {
      replaceTop(layer);
    } else {
      push(layer);
    }
  };

  const open = (
    name: string,
    props?: any,
    policy: LayerPolicy = "close",
    kind: LayerKind = "overlay",
  ) => {
    const id = `${kind}:${name}:${Math.random().toString(16).slice(2)}`;
    push({ id, kind, name, props, policy });
  };

  // Force-close the top layer (ignore policy). Useful for explicit user actions
  // such as Cancel buttons which should always dismiss the active modal.
  const closeTop = () => {
    if (state.stack.length <= 1) return false;
    dispatch({ type: "POP" });
    return true;
  };

  const canGoBack = () => {
    const top = state.stack[state.stack.length - 1];
    if (!top) return false;
    if (top.policy === "block" || top.policy === "delegate") return false;
    return state.stack.length > 1;
  };

  const top = () =>
    state.stack.length ? state.stack[state.stack.length - 1] : null;

  return (
    <NavigationContext.Provider
      value={{
        state,
        push,
        pop,
        replaceTop,
        navigate,
        open,
        closeTop,
        canGoBack,
        top,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx)
    throw new Error("useNavigation must be used within NavigationProvider");
  return ctx;
}

export default NavigationProvider;
