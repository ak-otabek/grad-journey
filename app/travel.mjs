const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Convert document pixels to the shared fractional station coordinate. */
export function scrollOffsets(stops, compact = false) {
  const base = compact ? 178 : 246;
  const pixelsPerMetre = compact ? 8.5 : 11;
  let distance = 0;
  return stops.map((stop, index) => {
    if (index) distance += Math.max(base, Math.round((stop.walkDistance ?? 0) * pixelsPerMetre));
    return distance;
  });
}

export function createScrollTravel({
  getOffsets,
  initialIndex = 0,
  isReduced = () => false,
  isBlocked = () => false,
  nextIndex = (index, sign) => index + sign,
  transitionDuration = () => 0,
  onProgress = () => {},
  onLand = () => {},
  onBoundary = () => {}
}) {
  let progress = initialIndex, settled = initialIndex, direction = 0, paused = false, source = null;
  let motion;
  const max = () => getOffsets().length - 1;
  const inspect = () => ({progress, settled, target:motion?.to ?? settled, moving:!!motion, paused, direction, source});
  function offset() {
    const stops = getOffsets();
    const first = Math.floor(progress);
    const last = Math.ceil(progress);
    const pixels = stops[first] + (progress - first) * (stops[last] - stops[first]);
    return Math.round(pixels * 1e6) / 1e6;
  }
  function land(next, options) {
    motion = null;
    settled = progress = next;
    onProgress(progress, inspect());
    onLand(next, options);
  }
  function seek(value, options = {}) {
    const next = clamp(Math.round(value), 0, max());
    direction = Math.sign(next - progress);
    source = options.source ?? 'control';
    const duration = options.animated && !isReduced() ? transitionDuration(progress,next) : 0;
    if(!duration){land(next,options);return true;}
    motion = {from:progress,to:next,duration,start:null,options};
    onProgress(progress, inspect());
    return true;
  }
  function advance(now) {
    if(!motion)return;
    motion.start ??= now;
    const t=clamp((now-motion.start)/motion.duration,0,1);
    if(t===1){land(motion.to,motion.options);return;}
    progress=motion.from+(motion.to-motion.from)*t;
    onProgress(progress,inspect());
  }
  function step(sign, options = {}) {
    if (!sign || paused || isBlocked()) return false;
    // A control pressed against an in-flight move reverses it. Gestures and
    // repeats in the same direction still wait so one input moves one stop.
    const reversing = motion && options.source !== 'gesture' && sign !== Math.sign(motion.to - motion.from);
    if (motion && !reversing) return false;
    const next = nextIndex(reversing ? motion.to : settled, sign);
    if (next < 0 || next > max()) {
      onBoundary(sign, settled, options);
      return false;
    }
    if (reversing) {
      const span = Math.abs(next - progress);
      const duration = isReduced() ? 0 : transitionDuration(motion.to, next) * span;
      direction = sign;
      source = options.source ?? 'control';
      if (!duration) { land(next, options); return true; }
      motion = {from:progress, to:next, duration, start:null, options};
      onProgress(progress, inspect());
      return true;
    }
    return seek(next, {...options,animated:true});
  }
  function finish() {
    if(motion)land(motion.to,motion.options);
  }
  return {
    seek, step, advance, offset, inspect, finish,
    pause() { paused = true; finish(); },
    resume() { paused = false; },
    get progress() { return progress; }
  };
}

export function attachScrollGestures(controller, {
  target = window,
  isBlocked = () => false,
  now = () => performance.now()
} = {}) {
  let wheelAt = -Infinity, wheelTotal = 0, wheelConsumed = false, touch = null;
  const interactive = event => event.target?.closest?.('button,a,input,select,textarea,summary,[contenteditable="true"]');
  function wheel(event) {
    if (isBlocked() || event.ctrlKey || event.defaultPrevented) return;
    if (!event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    const timestamp = now();
    if(timestamp-wheelAt>210){wheelTotal=0;wheelConsumed=false;}
    wheelAt=timestamp;
    if(wheelConsumed)return;
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (target.innerHeight || 800) : 1;
    wheelTotal+=event.deltaY*multiplier;
    if(Math.abs(wheelTotal)<8)return;
    wheelConsumed=true;
    controller.step(Math.sign(wheelTotal),{source:'gesture'});
  }
  function touchstart(event) {
    touch = null;
    if (isBlocked() || event.touches.length !== 1 || interactive(event)) return;
    const finger = event.touches[0];
    touch = {id:finger.identifier,x:finger.clientX,y:finger.clientY,vertical:false,consumed:false};
  }
  function touchmove(event) {
    if (!touch || isBlocked() || event.defaultPrevented || event.touches.length !== 1) return;
    const finger = Array.from(event.touches).find(item => item.identifier === touch.id);
    if (!finger) return;
    const dy = touch.y - finger.clientY;
    if (!touch.vertical) {
      const dx = finger.clientX - touch.x;
      if (Math.abs(dx) >= 7 && Math.abs(dx) >= Math.abs(dy)) { touch = null; return; }
      if (Math.abs(dy) < 22) return;
      touch.vertical = true;
    }
    event.preventDefault();
    if(touch.consumed)return;
    touch.consumed=true;
    controller.step(Math.sign(dy),{source:'gesture'});
  }
  function touchend() { touch = null; }
  const options = {passive:false};
  target.addEventListener('wheel', wheel, options);
  target.addEventListener('touchstart', touchstart, {passive:true});
  target.addEventListener('touchmove', touchmove, options);
  target.addEventListener('touchend', touchend, {passive:true});
  target.addEventListener('touchcancel', touchend, {passive:true});
  return () => {
    target.removeEventListener('wheel', wheel, options);
    target.removeEventListener('touchstart', touchstart, options);
    target.removeEventListener('touchmove', touchmove, options);
    target.removeEventListener('touchend', touchend, options);
    target.removeEventListener('touchcancel', touchend, options);
  };
}
