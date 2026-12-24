import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export type SwipeAxis = 'undecided' | 'vertical' | 'horizontal';
export type SwipeDragDirection = 'prev' | 'next' | null;

export const SWIPE_DEADZONE_PX = 8;
export const SWIPE_VERTICAL_RATIO = 1.15;
export const SWIPE_COMMIT_MAX_PX = 84;
export const SWIPE_COMMIT_STAGE_RATIO = 0.2;
export const SWIPE_FLICK_VELOCITY_PX_MS = 0.35;
export const SWIPE_FLICK_MIN_DISTANCE_PX = 24;
export const SWIPE_BOUNDARY_RESISTANCE = 0.25;
export const SWIPE_BOUNDARY_MAX_PX = 52;
export const SWIPE_TRANSITION_FALLBACK_MS = 340;
export const WHEEL_COMMIT_THRESHOLD_PX = 45;
export const WHEEL_COOLDOWN_MS = 340;

const SWIPE_TRANSITION_CSS = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
const SNAP_BACK_TRANSITION_CSS = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
const INTERACTIVE_TARGET_SELECTOR = 'button, a, input, textarea, [data-swipe-ignore="true"]';
const INNER_SCROLL_SELECTOR = '[data-verse-scroll="true"]';
const WHEEL_IDLE_RESET_MS = 280;
const VELOCITY_STALE_MS = 120;

export function detectSwipeAxis(
  dx: number,
  dy: number,
  deadzone: number = SWIPE_DEADZONE_PX,
  verticalRatio: number = SWIPE_VERTICAL_RATIO
): SwipeAxis {
  if (Math.abs(dx) < deadzone && Math.abs(dy) < deadzone) {
    return 'undecided';
  }
  return Math.abs(dy) >= Math.abs(dx) * verticalRatio ? 'vertical' : 'horizontal';
}

export function applyBoundaryResistance(
  dy: number,
  canPrev: boolean,
  canNext: boolean,
  factor: number = SWIPE_BOUNDARY_RESISTANCE,
  maxOffset: number = SWIPE_BOUNDARY_MAX_PX
): number {
  if (dy < 0 && !canNext) {
    return Math.max(-maxOffset, dy * factor);
  }
  if (dy > 0 && !canPrev) {
    return Math.min(maxOffset, dy * factor);
  }
  return dy;
}

export function shouldCommitSwipe(
  dy: number,
  velocityPxPerMs: number,
  stageHeight: number,
  canPrev: boolean,
  canNext: boolean
): -1 | 0 | 1 {
  const delta: -1 | 0 | 1 = dy < 0 ? 1 : dy > 0 ? -1 : 0;
  if (delta === 0) return 0;
  if (delta === 1 && !canNext) return 0;
  if (delta === -1 && !canPrev) return 0;

  const threshold =
    stageHeight > 0
      ? Math.min(SWIPE_COMMIT_MAX_PX, stageHeight * SWIPE_COMMIT_STAGE_RATIO)
      : SWIPE_COMMIT_MAX_PX;

  if (Math.abs(dy) >= threshold) {
    return delta;
  }

  if (
    Math.abs(velocityPxPerMs) >= SWIPE_FLICK_VELOCITY_PX_MS &&
    Math.abs(dy) >= SWIPE_FLICK_MIN_DISTANCE_PX
  ) {
    return delta;
  }

  return 0;
}

export interface UseVerticalSwipeOptions {
  readonly verseKey: string;
  readonly enabled: boolean;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly enableWheel?: boolean;
  readonly enableMouseDrag?: boolean;
  readonly onStepVerse: (delta: -1 | 1) => void;
  readonly onBoundaryHit?: (direction: 'start' | 'end') => void;
}

export interface UseVerticalSwipeResult {
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly trackRef: RefObject<HTMLDivElement | null>;
  readonly isDragging: boolean;
  readonly dragDirection: SwipeDragDirection;
  readonly isAnimating: boolean;
  readonly triggerAnimatedStep: (delta: -1 | 1) => void;
}

interface ActiveGesture {
  source: 'touch' | 'mouse';
  touchId: number | null;
  startX: number;
  startY: number;
  lastY: number;
  lastTime: number;
  prevY: number;
  prevTime: number;
  axis: SwipeAxis;
  currentDy: number;
  scrollContainer: HTMLElement | null;
}

function getTargetElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function shouldDeferToInnerScroll(scrollEl: HTMLElement | null, directionDeltaY: number): boolean {
  if (!scrollEl) return false;
  if (scrollEl.scrollHeight <= scrollEl.clientHeight + 1) return false;

  if (directionDeltaY > 0) {
    return scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 2;
  }
  if (directionDeltaY < 0) {
    return scrollEl.scrollTop > 2;
  }
  return false;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function triggerBoundaryHaptic(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(10);
  }
}

export function useVerticalSwipe(options: UseVerticalSwipeOptions): UseVerticalSwipeResult {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const optionsRef = useRef<UseVerticalSwipeOptions>(options);
  optionsRef.current = options;

  const [isDragging, setIsDragging] = useState(false);
  const [dragDirection, setDragDirection] = useState<SwipeDragDirection>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  const isDraggingRef = useRef(false);
  const dragDirectionRef = useRef<SwipeDragDirection>(null);
  const isAnimatingRef = useRef(false);

  const gestureRef = useRef<ActiveGesture | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingYRef = useRef(0);

  const transitionTimerRef = useRef<number | null>(null);
  const safetyResetTimerRef = useRef<number | null>(null);
  const transitionCleanupRef = useRef<(() => void) | null>(null);

  const wheelAccumRef = useRef(0);
  const wheelCooldownUntilRef = useRef(0);
  const wheelIdleTimerRef = useRef<number | null>(null);

  const updateDraggingState = useCallback((dragging: boolean, direction: SwipeDragDirection) => {
    if (isDraggingRef.current !== dragging) {
      isDraggingRef.current = dragging;
      setIsDragging(dragging);
    }
    if (dragDirectionRef.current !== direction) {
      dragDirectionRef.current = direction;
      setDragDirection(direction);
    }
  }, []);

  const updateAnimatingState = useCallback((animating: boolean) => {
    if (isAnimatingRef.current !== animating) {
      isAnimatingRef.current = animating;
      setIsAnimating(animating);
    }
  }, []);

  const cancelPendingRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const clearTransitionHandlers = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (safetyResetTimerRef.current !== null) {
      window.clearTimeout(safetyResetTimerRef.current);
      safetyResetTimerRef.current = null;
    }
    if (transitionCleanupRef.current !== null) {
      transitionCleanupRef.current();
      transitionCleanupRef.current = null;
    }
  }, []);

  const snapTrackImmediate = useCallback(() => {
    cancelPendingRaf();
    const track = trackRef.current;
    if (track) {
      track.style.transition = 'none';
      track.style.transform = 'translate3d(0, 0px, 0)';
    }
  }, [cancelPendingRaf]);

  const scheduleTrackTransform = useCallback((y: number) => {
    pendingYRef.current = y;
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const track = trackRef.current;
      if (!track) return;
      track.style.transition = 'none';
      track.style.transform = `translate3d(0, ${pendingYRef.current}px, 0)`;
    });
  }, []);

  const snapTrackBack = useCallback(() => {
    cancelPendingRaf();
    const track = trackRef.current;
    if (!track) return;
    if (prefersReducedMotion()) {
      track.style.transition = 'none';
      track.style.transform = 'translate3d(0, 0px, 0)';
      return;
    }
    track.style.transition = SNAP_BACK_TRANSITION_CSS;
    track.style.transform = 'translate3d(0, 0px, 0)';
  }, [cancelPendingRaf]);

  const commitAnimatedStep = useCallback(
    (delta: -1 | 1, currentYOffset: number = 0) => {
      if (isAnimatingRef.current) return;

      const { canPrev, canNext, onBoundaryHit, onStepVerse } = optionsRef.current;
      if (delta === -1 && !canPrev) {
        onBoundaryHit?.('start');
        triggerBoundaryHaptic();
        snapTrackBack();
        return;
      }
      if (delta === 1 && !canNext) {
        onBoundaryHit?.('end');
        triggerBoundaryHaptic();
        snapTrackBack();
        return;
      }

      cancelPendingRaf();
      clearTransitionHandlers();

      const stageHeight = viewportRef.current?.clientHeight ?? 0;
      const track = trackRef.current;
      if (prefersReducedMotion() || stageHeight <= 0 || !track) {
        if (track) {
          track.style.transition = 'none';
          track.style.transform = 'translate3d(0, 0px, 0)';
        }
        onStepVerse(delta);
        return;
      }

      updateAnimatingState(true);

      // Ensure the track starts the transition from the exact rendered offset.
      track.style.transition = 'none';
      track.style.transform = `translate3d(0, ${currentYOffset}px, 0)`;
      void track.offsetHeight;

      const targetY = delta === 1 ? -stageHeight : stageHeight;
      let finished = false;

      const finish = () => {
        if (finished) return;
        finished = true;
        clearTransitionHandlers();
        optionsRef.current.onStepVerse(delta);

        // Safety recovery in case onStepVerse does not change verseKey.
        safetyResetTimerRef.current = window.setTimeout(() => {
          safetyResetTimerRef.current = null;
          if (isAnimatingRef.current) {
            updateAnimatingState(false);
            updateDraggingState(false, null);
            snapTrackImmediate();
          }
        }, 120);
      };

      const handleTransitionEnd = (e: TransitionEvent) => {
        if (e.target !== track || e.propertyName !== 'transform') return;
        finish();
      };

      track.addEventListener('transitionend', handleTransitionEnd);
      transitionCleanupRef.current = () => {
        track.removeEventListener('transitionend', handleTransitionEnd);
      };

      transitionTimerRef.current = window.setTimeout(() => {
        finish();
      }, SWIPE_TRANSITION_FALLBACK_MS);

      track.style.transition = SWIPE_TRANSITION_CSS;
      track.style.transform = `translate3d(0, ${targetY}px, 0)`;
    },
    [
      cancelPendingRaf,
      clearTransitionHandlers,
      snapTrackBack,
      snapTrackImmediate,
      updateAnimatingState,
      updateDraggingState,
    ]
  );

  const triggerAnimatedStep = useCallback(
    (delta: -1 | 1) => {
      if (!optionsRef.current.enabled || isAnimatingRef.current) return;

      const { canPrev, canNext, onBoundaryHit } = optionsRef.current;
      if (delta === -1 && !canPrev) {
        onBoundaryHit?.('start');
        triggerBoundaryHaptic();
        return;
      }
      if (delta === 1 && !canNext) {
        onBoundaryHit?.('end');
        triggerBoundaryHaptic();
        return;
      }

      gestureRef.current = null;
      updateDraggingState(false, null);
      commitAnimatedStep(delta, 0);
    },
    [commitAnimatedStep, updateDraggingState]
  );

  useLayoutEffect(() => {
    cancelPendingRaf();
    clearTransitionHandlers();
    gestureRef.current = null;

    const track = trackRef.current;
    if (track) {
      track.style.transition = 'none';
      track.style.transform = 'translate3d(0, 0px, 0)';
    }

    updateAnimatingState(false);
    updateDraggingState(false, null);
  }, [
    options.verseKey,
    cancelPendingRaf,
    clearTransitionHandlers,
    updateAnimatingState,
    updateDraggingState,
  ]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !options.enabled) {
      if (gestureRef.current) {
        gestureRef.current = null;
        updateDraggingState(false, null);
        if (!isAnimatingRef.current) {
          snapTrackImmediate();
        }
      }
      return;
    }

    const completePointerRelease = (gesture: ActiveGesture, endY: number) => {
      const dy = endY - gesture.startY;
      const now = performance.now();
      const isFreshVelocity = now - gesture.lastTime <= VELOCITY_STALE_MS;
      const dt = now - gesture.prevTime;
      const rawVelocity = isFreshVelocity && dt > 0 ? (endY - gesture.prevY) / dt : 0;
      const sameDirectionVelocity = rawVelocity * dy >= 0 ? rawVelocity : 0;

      const stageHeight = viewport.clientHeight;
      const { canPrev, canNext, onBoundaryHit } = optionsRef.current;
      const commitDelta = shouldCommitSwipe(
        dy,
        sameDirectionVelocity,
        stageHeight,
        canPrev,
        canNext
      );

      updateDraggingState(false, null);

      if (commitDelta !== 0) {
        const currentResistedY = applyBoundaryResistance(dy, canPrev, canNext);
        commitAnimatedStep(commitDelta, currentResistedY);
        return;
      }

      if (dy > 0 && !canPrev && Math.abs(dy) >= SWIPE_FLICK_MIN_DISTANCE_PX) {
        onBoundaryHit?.('start');
        triggerBoundaryHaptic();
      } else if (dy < 0 && !canNext && Math.abs(dy) >= SWIPE_FLICK_MIN_DISTANCE_PX) {
        onBoundaryHit?.('end');
        triggerBoundaryHaptic();
      }

      snapTrackBack();
    };

    const handleDragMove = (gesture: ActiveGesture, clientX: number, clientY: number): boolean => {
      if (gesture.axis === 'horizontal') {
        return false;
      }

      const dx = clientX - gesture.startX;
      const dy = clientY - gesture.startY;

      if (gesture.axis === 'undecided') {
        const detected = detectSwipeAxis(dx, dy);
        if (detected === 'undecided') {
          return false;
        }
        if (detected === 'horizontal') {
          gesture.axis = 'horizontal';
          return false;
        }

        // Scroll direction in native container is opposite to finger drag dy.
        const scrollDir = dy < 0 ? 1 : -1;
        if (shouldDeferToInnerScroll(gesture.scrollContainer, scrollDir)) {
          gestureRef.current = null;
          return false;
        }

        gesture.axis = 'vertical';
      }

      const now = performance.now();
      if (now - gesture.lastTime >= 16) {
        gesture.prevY = gesture.lastY;
        gesture.prevTime = gesture.lastTime;
        gesture.lastY = clientY;
        gesture.lastTime = now;
      }
      gesture.currentDy = dy;

      const { canPrev, canNext } = optionsRef.current;
      const resistedY = applyBoundaryResistance(dy, canPrev, canNext);
      const direction: SwipeDragDirection = dy < 0 ? 'next' : dy > 0 ? 'prev' : null;
      updateDraggingState(true, direction);
      scheduleTrackTransform(resistedY);
      return true;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!optionsRef.current.enabled || isAnimatingRef.current) return;
      if (e.touches.length !== 1) return;

      const targetEl = getTargetElement(e.target);
      if (targetEl?.closest(INTERACTIVE_TARGET_SELECTOR)) return;

      const touch = e.touches[0];
      if (!touch) return;

      const track = trackRef.current;
      if (track && !isAnimatingRef.current) {
        track.style.transition = 'none';
      }

      const now = performance.now();
      gestureRef.current = {
        source: 'touch',
        touchId: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY,
        lastY: touch.clientY,
        lastTime: now,
        prevY: touch.clientY,
        prevTime: now,
        axis: 'undecided',
        currentDy: 0,
        scrollContainer: (targetEl?.closest(INNER_SCROLL_SELECTOR) as HTMLElement | null) ?? null,
      };
    };

    const findMatchingTouch = (list: TouchList, touchId: number | null): Touch | null => {
      for (let i = 0; i < list.length; i += 1) {
        const item = list.item(i);
        if (item && item.identifier === touchId) {
          return item;
        }
      }
      return null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.source !== 'touch' || isAnimatingRef.current) return;

      const touch = findMatchingTouch(e.touches, gesture.touchId);
      if (!touch) return;

      const lockedVertical = handleDragMove(gesture, touch.clientX, touch.clientY);
      if (lockedVertical && e.cancelable) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.source !== 'touch') return;

      const touch = findMatchingTouch(e.changedTouches, gesture.touchId);
      if (!touch) return;

      gestureRef.current = null;
      if (gesture.axis !== 'vertical') {
        updateDraggingState(false, null);
        return;
      }

      completePointerRelease(gesture, touch.clientY);
    };

    const handleTouchCancel = () => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.source !== 'touch') return;

      gestureRef.current = null;
      updateDraggingState(false, null);
      if (!isAnimatingRef.current) {
        snapTrackImmediate();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (!optionsRef.current.enabled || !optionsRef.current.enableMouseDrag) return;
      if (e.button !== 0 || isAnimatingRef.current) return;

      const targetEl = getTargetElement(e.target);
      if (targetEl?.closest(INTERACTIVE_TARGET_SELECTOR)) return;

      const track = trackRef.current;
      if (track && !isAnimatingRef.current) {
        track.style.transition = 'none';
      }

      const now = performance.now();
      gestureRef.current = {
        source: 'mouse',
        touchId: null,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        lastTime: now,
        prevY: e.clientY,
        prevTime: now,
        axis: 'undecided',
        currentDy: 0,
        scrollContainer: (targetEl?.closest(INNER_SCROLL_SELECTOR) as HTMLElement | null) ?? null,
      };
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.source !== 'mouse' || isAnimatingRef.current) return;

      const lockedVertical = handleDragMove(gesture, e.clientX, e.clientY);
      if (lockedVertical && e.cancelable) {
        e.preventDefault();
      }
    };

    const handleWindowMouseUp = (e: MouseEvent) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.source !== 'mouse') return;

      gestureRef.current = null;
      if (gesture.axis !== 'vertical') {
        updateDraggingState(false, null);
        return;
      }

      completePointerRelease(gesture, e.clientY);
    };

    const handleWindowBlur = () => {
      if (!gestureRef.current) return;
      gestureRef.current = null;
      updateDraggingState(false, null);
      if (!isAnimatingRef.current) {
        snapTrackImmediate();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!optionsRef.current.enabled || !optionsRef.current.enableWheel) return;
      if (isAnimatingRef.current) return;
      if (e.ctrlKey) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      const targetEl = getTargetElement(e.target);
      if (targetEl?.closest('[data-swipe-ignore="true"]')) return;

      const scrollEl =
        (targetEl?.closest(INNER_SCROLL_SELECTOR) as HTMLElement | null) ?? null;
      if (shouldDeferToInnerScroll(scrollEl, e.deltaY)) {
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const now = performance.now();
      if (now < wheelCooldownUntilRef.current) {
        return;
      }

      const stageHeight = viewport.clientHeight;
      let normalizedDeltaY = e.deltaY;
      if (e.deltaMode === 1) {
        normalizedDeltaY *= 16;
      } else if (e.deltaMode === 2) {
        normalizedDeltaY *= stageHeight > 0 ? stageHeight : 400;
      }

      if (
        wheelAccumRef.current !== 0 &&
        ((wheelAccumRef.current > 0 && normalizedDeltaY < 0) ||
          (wheelAccumRef.current < 0 && normalizedDeltaY > 0))
      ) {
        wheelAccumRef.current = 0;
      }

      wheelAccumRef.current += normalizedDeltaY;

      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
      }
      wheelIdleTimerRef.current = window.setTimeout(() => {
        wheelIdleTimerRef.current = null;
        wheelAccumRef.current = 0;
      }, WHEEL_IDLE_RESET_MS);

      if (Math.abs(wheelAccumRef.current) >= WHEEL_COMMIT_THRESHOLD_PX) {
        const delta: -1 | 1 = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        if (wheelIdleTimerRef.current !== null) {
          window.clearTimeout(wheelIdleTimerRef.current);
          wheelIdleTimerRef.current = null;
        }
        wheelCooldownUntilRef.current = now + WHEEL_COOLDOWN_MS;
        triggerAnimatedStep(delta);
      }
    };

    viewport.addEventListener('touchstart', handleTouchStart, { passive: true });
    viewport.addEventListener('touchmove', handleTouchMove, { passive: false });
    viewport.addEventListener('touchend', handleTouchEnd, { passive: true });
    viewport.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    if (options.enableMouseDrag) {
      viewport.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('mousemove', handleWindowMouseMove);
      window.addEventListener('mouseup', handleWindowMouseUp);
    }

    if (options.enableWheel) {
      viewport.addEventListener('wheel', handleWheel, { passive: false });
    }

    window.addEventListener('blur', handleWindowBlur);

    return () => {
      viewport.removeEventListener('touchstart', handleTouchStart);
      viewport.removeEventListener('touchmove', handleTouchMove);
      viewport.removeEventListener('touchend', handleTouchEnd);
      viewport.removeEventListener('touchcancel', handleTouchCancel);

      if (options.enableMouseDrag) {
        viewport.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('mousemove', handleWindowMouseMove);
        window.removeEventListener('mouseup', handleWindowMouseUp);
      }

      if (options.enableWheel) {
        viewport.removeEventListener('wheel', handleWheel);
      }

      window.removeEventListener('blur', handleWindowBlur);

      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
        wheelIdleTimerRef.current = null;
      }
      wheelAccumRef.current = 0;

      if (gestureRef.current) {
        gestureRef.current = null;
        updateDraggingState(false, null);
        if (!isAnimatingRef.current) {
          snapTrackImmediate();
        }
      }
    };
  }, [
    options.enabled,
    options.enableMouseDrag,
    options.enableWheel,
    commitAnimatedStep,
    scheduleTrackTransform,
    snapTrackBack,
    snapTrackImmediate,
    triggerAnimatedStep,
    updateDraggingState,
  ]);

  useEffect(() => {
    return () => {
      cancelPendingRaf();
      clearTransitionHandlers();
      if (wheelIdleTimerRef.current !== null) {
        window.clearTimeout(wheelIdleTimerRef.current);
        wheelIdleTimerRef.current = null;
      }
    };
  }, [cancelPendingRaf, clearTransitionHandlers]);

  return {
    viewportRef,
    trackRef,
    isDragging,
    dragDirection,
    isAnimating,
    triggerAnimatedStep,
  };
}
