// @ts-nocheck — vitest/esbuild handles this file; tsc doesn't need to validate it.
/**
 * Vitest setup – jsdom polyfills + mock Radix scroll deps + mock framer-motion.
 *
 * Radix Dialog uses react-remove-scroll / react-remove-scroll-bar which
 * call window.getComputedStyle at component render time. vi.mock intercepts
 * them before any component tree resolves them.
 *
 * framer-motion's <motion.div> relies on the Web Animations API which
 * is not available in jsdom. We replace it with a plain <div>.
 */

// vitest‑specific entry for @testing-library/jest-dom v6+
import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// ── Clipboard API polyfill for jsdom ──────────────────────────────────────
// jsdom does not implement navigator.clipboard, so components that call
// navigator.clipboard.writeText() (e.g. PromptWorkflowBuilderWorkspace's
// copy-to-clipboard feature) will throw "navigator.clipboard.writeText is
// undefined" without this polyfill.
//
// Using Object.assign(navigator, ...) ensures the mock survives across test
// files and jsdom environment resets. vi.fn() allows per-test assertions and
// spy resets via vi.clearAllMocks().
if (typeof navigator !== "undefined" && !navigator.clipboard) {
  Object.assign(navigator, {
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
      readText: vi.fn().mockResolvedValue(""),
    },
  });
}

// jsdom does not implement scrollIntoView
HTMLElement.prototype.scrollIntoView ??= vi.fn() as unknown as () => void;

// ── Radix Dialog scroll deps ────────────────────────────────────────────
// These must be top-level vi.mock calls (hoisted by vitest) so they
// intercept before any test imports the actual module.
vi.mock("react-remove-scroll-bar", () => ({
  RemoveScrollBar: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock("react-remove-scroll", () => ({
  RemoveScroll: ({ children }: { children?: React.ReactNode }) => children,
}));

vi.mock("framer-motion", () => {
  const React = require("react");

  /**
   * Creates a motion component for the given HTML tag.
   * Passes all props through after removing framer-motion-specific ones.
   */
  function createMotionComponent(tag: string) {
    const Component = React.forwardRef<HTMLElement, Record<string, unknown>>(
      (props, ref) => {
        const {
          initial,
          animate,
          exit,
          transition,
          variants,
          whileHover,
          whileTap,
          whileFocus,
          whileInView,
          layout,
          layoutId,
          onAnimationStart,
          onAnimationComplete,
          style,
          ...rest
        } = props;
        return React.createElement(tag, { ...rest, ref, "data-motion": tag });
      }
    );
    Component.displayName = `motion.${tag}`;
    return Component;
  }

  const motion = new Proxy(
    {} as Record<string, React.ComponentType>,
    {
      get(_target, tag: string) {
        if (tag === "div" || tag === "span" || tag === "button" || tag === "li" || tag === "ul") {
          return createMotionComponent(tag);
        }
        // For unknown motion tags, default to a div wrapper
        return createMotionComponent("div");
      }
    }
  );

  return {
    motion,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    useAnimation: () => ({}),
    useMotionValue: (val: number) => ({ get: () => val }),
    useTransform: (val: unknown) => val,
    useScroll: () => ({ scrollY: { get: () => 0 } }),
    useSpring: (val: unknown) => val,
    useMotionTemplate: (val: unknown) => val,
    isValidMotionProp: () => false,
    // Default exports
    default: { motion }
  };
});