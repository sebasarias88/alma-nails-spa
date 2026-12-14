// Motion's animation engine (layout, drag, gestures). Loaded in its own chunk, after the first
// paint, so it doesn't slow down the first load of the page. See MotionProvider in motion.tsx.
export { domMax as default } from 'motion/react'
