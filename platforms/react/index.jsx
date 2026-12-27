import { createElement, useEffect, useRef } from 'react'; import 'aivatars';
// <AiAvatar spec={json} state="working" hold="chai" gaze={[0.4, -0.3]} size={160} />, or seed={42}
export function AiAvatar({ spec, seed, state = 'ready', hold, gaze, transition, size = 160, paused, onReady, onInvalid, style, ...rest }) {
  const ref = useRef(null);
  useEffect(() => { const e = ref.current, r = () => onReady?.(e), x = (v) => onInvalid?.(v.detail); e.addEventListener('ready', r); e.addEventListener('invalid', x); return () => { e.removeEventListener('ready', r); e.removeEventListener('invalid', x); }; }, [onReady, onInvalid]);
  useEffect(() => { if (spec) ref.current.load(spec); }, [spec]);
  useEffect(() => { if (seed && !spec) ref.current.setAttribute('seed', seed); }, [seed, spec]);
  useEffect(() => { ref.current.hold = hold ?? null; }, [hold]);
  useEffect(() => { if (gaze !== undefined) ref.current.look(gaze); }, [gaze]);
  return createElement('ai-avatar', { ref, state, transition, paused: paused ? '' : undefined, style: { width: size, height: size, ...style }, ...rest });
}
