// Shared animation presets. Kept subtle; MotionConfig(reducedMotion="user") disables transforms for users who ask.
export const ease = [0.22, 1, 0.36, 1];
export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.14 } },
};
export const stagger = (delay = 0.045) => ({ hidden: {}, show: { transition: { staggerChildren: delay } } });
export const fadeUp = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease } } };
export const fadeIn = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.3 } } };
