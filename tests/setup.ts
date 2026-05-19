// @ts-nocheck — vitest/esbuild handles this file; tsc doesn't need to validate it.
/**
 * Vitest setup – mock framer-motion for jsdom compatibility.
 *
 * framer-motion's <motion.div> relies on the Web Animations API which
 * is not available in jsdom. We replace it with a plain <div> to avoid
 * animation side-effects while preserving the component tree.
 */

import { vi } from "vitest";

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
