import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { SPEEDS } from '../contract/constants'
import { isPlayerRotated } from './player-coordinates'

const HOLD_MS = 400
const MOVE_THRESHOLD = 12
const DOUBLE_TAP_MS = 280
const DOUBLE_SEEK_SECONDS = 10
const BOOST_START = 2
const BOOST_START_INDEX = Math.max(0, SPEEDS.findIndex(s => s === BOOST_START))
const MAX_RATE = SPEEDS[SPEEDS.length - 1]
const SPEED_STEP_PX = 32
export { DOUBLE_SEEK_SECONDS }

type Contact = {
  pointer: number
  element: HTMLVideoElement
  bounds: DOMRect
  rotated: boolean
  startedPaused: boolean
  x: number
  y: number
  start: number
  time: number
  hold?: ReturnType<typeof setTimeout>
  restoreRate?: number
  target?: number
  captured?: boolean
  boostIndex?: number
  boostBaseIndex?: number
  boostAnchorY?: number
  /** 纵向滑动的调节目标：左半屏亮度、右半屏音量 */
  level?: 'volume' | 'brightness'
  levelAnchorY?: number
  levelDelta?: number
}

type Options = {
  video: RefObject<HTMLVideoElement | null>
  enabled: boolean
  idle: boolean
  onReveal(): void
  onHide(): void
  onToggle(): void
  onSeek(position: number): void
  /** 双击屏幕两侧 ±10s；未提供时退回播放/暂停 */
  onDoubleSeek?(delta: number): void
  /** 纵向滑动连续调节：delta 为相对手势起点的屏高比例（上滑为正） */
  onLevel?(mode: 'volume' | 'brightness', delta: number): void
  onLevelEnd?(): void
}

export function usePlayerGestures({ video, enabled, idle, onReveal, onHide, onToggle, onSeek, onDoubleSeek, onLevel, onLevelEnd }: Options) {
  const contact = useRef<Contact>(undefined)
  const lastTap = useRef<{ time: number; x: number; y: number; timer?: ReturnType<typeof setTimeout> }>(undefined)
  const [boostPhase, setBoostPhase] = useState<'idle' | 'hint' | 'sustained'>('idle')
  const [preview, setPreview] = useState<{ position: number; delta: number }>()
  const [boostSpeed, setBoostSpeed] = useState<number>(SPEEDS[BOOST_START_INDEX])

  const clearTap = () => {
    clearTimeout(lastTap.current?.timer)
    lastTap.current = undefined
  }

  const cancel = () => {
    clearTap()
    const current = contact.current
    if (!current) return
    contact.current = undefined
    clearTimeout(current.hold)
    if (current.captured) { try { current.element.releasePointerCapture(current.pointer) } catch { /* already released */ } }
    if (current.restoreRate !== undefined) {
      current.element.playbackRate = current.restoreRate
      setBoostPhase('idle')
    }
    if (current.target !== undefined) setPreview(undefined)
    if (current.level !== undefined) onLevelEnd?.()
  }

  useEffect(() => {
    const element = video.current
    if (!enabled || !element) return
    const interrupt = (event: globalThis.PointerEvent) => {
      if (!event.isPrimary || event.target !== element) cancel()
    }
    const onPause = () => {
      // pause() updates the flag before the queued event. Keep a swipe begun in between.
      if (!contact.current?.startedPaused) cancel()
    }
    document.addEventListener('pointerdown', interrupt, true)
    document.addEventListener('visibilitychange', cancel)
    window.addEventListener('pagehide', cancel)
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    element.addEventListener('pause', onPause)
    element.addEventListener('emptied', cancel)
    return () => {
      cancel()
      document.removeEventListener('pointerdown', interrupt, true)
      document.removeEventListener('visibilitychange', cancel)
      window.removeEventListener('pagehide', cancel)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('resize', cancel)
      element.removeEventListener('pause', onPause)
      element.removeEventListener('emptied', cancel)
    }
  }, [enabled, video])

  const onPointerDown = (event: PointerEvent<HTMLVideoElement>) => {
    if (!enabled || !event.isPrimary || event.button !== 0) return
    const element = event.currentTarget
    clearTimeout(lastTap.current?.timer)
    const current: Contact = {
      element, pointer: event.pointerId, bounds: element.getBoundingClientRect(),
      rotated: isPlayerRotated(element), startedPaused: element.paused,
      x: event.clientX, y: event.clientY, start: element.currentTime, time: Date.now(),
    }
    contact.current = current
    // Capture is deferred until a horizontal swipe is confirmed so vertical page scroll still works inline.
    if (element.paused || element.playbackRate >= MAX_RATE) return
    current.hold = setTimeout(() => {
      if (element.paused || element.ended || element.seeking || element.readyState < 2) return
      clearTap()
      // Only override the live element. Saved speed and adaptive speed stay independent.
      current.restoreRate = element.playbackRate
      current.boostBaseIndex = BOOST_START_INDEX
      current.boostIndex = BOOST_START_INDEX
      current.boostAnchorY = current.y
      // Capture once boosting so the vertical speed swipe is delivered to the video instead of scrolling the page.
      if (!current.captured) { current.captured = true; try { element.setPointerCapture(current.pointer) } catch { /* ignore */ } }
      element.playbackRate = SPEEDS[BOOST_START_INDEX]
      setBoostSpeed(SPEEDS[BOOST_START_INDEX])
      setBoostPhase('sustained')
    }, HOLD_MS)
  }

  const onPointerMove = (event: PointerEvent<HTMLVideoElement>) => {
    const current = contact.current
    if (!current || current.pointer !== event.pointerId) return
    const { bounds, element } = current
    const { clientX: x, clientY: y } = event
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return cancel()
    if (current.restoreRate !== undefined) {
      // Boost active: vertical swipe adjusts speed (up = faster, down = slower).
      const dy = current.boostAnchorY - y
      const steps = Math.round(dy / SPEED_STEP_PX)
      const next = Math.max(0, Math.min(SPEEDS.length - 1, current.boostBaseIndex + steps))
      if (next !== current.boostIndex) {
        current.boostIndex = next
        element.playbackRate = SPEEDS[next]
        setBoostSpeed(SPEEDS[next])
      }
      return
    }
    const dx = current.rotated ? y - current.y : x - current.x
    const dy = current.rotated ? current.x - x : y - current.y
    if (current.level !== undefined && current.levelAnchorY !== undefined) {
      const delta = (current.levelAnchorY - y) / bounds.height
      if (delta === current.levelDelta) return
      current.levelDelta = delta
      onLevel?.(current.level, delta)
      return
    }
    if (current.target === undefined) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < MOVE_THRESHOLD) return
      if (!current.rotated && Math.abs(dy) >= Math.abs(dx) * 1.4) {
        current.level = current.x < bounds.left + bounds.width / 2 ? 'brightness' : 'volume'
        current.levelAnchorY = current.y
        if (!current.captured) { current.captured = true; try { element.setPointerCapture(event.pointerId) } catch { /* ignore */ } }
        clearTimeout(current.hold)
        clearTap()
        return
      } else if (Math.abs(dx) < Math.abs(dy) * 1.4 || !Number.isFinite(element.duration) || element.duration <= 0) return cancel()
      else {
        if (!current.captured) { current.captured = true; try { element.setPointerCapture(event.pointerId) } catch { /* ignore */ } }
        clearTimeout(current.hold)
        clearTap()
      }
    }
    // A full swipe covers at most two minutes, and never more than the clip itself.
    const width = current.rotated ? bounds.height : bounds.width
    const offset = Math.round(dx / width * Math.min(120, element.duration))
    const position = Math.max(0, Math.min(current.start + offset, element.duration - 0.1))
    if (position === current.target) return
    current.target = position
    setPreview({ position, delta: Math.round(position - current.start) })
  }

  const onPointerUp = (event: PointerEvent<HTMLVideoElement>) => {
    const current = contact.current
    if (!current || current.pointer !== event.pointerId) return
    const previous = lastTap.current
    cancel()
    if (!enabled || current.restoreRate !== undefined || current.level !== undefined) return
    if (current.target !== undefined) {
      if (current.target !== current.start) onSeek(current.target)
      return
    }
    const now = Date.now()
    if (now - current.time >= HOLD_MS) return
    if (previous && now - previous.time < DOUBLE_TAP_MS && Math.hypot(previous.x - current.x, previous.y - current.y) < 44) {
      if (onDoubleSeek) {
        const side = (current.x - current.bounds.left) / current.bounds.width
        if (side < 0.33 || side > 0.67) {
          onDoubleSeek(side < 0.5 ? -DOUBLE_SEEK_SECONDS : DOUBLE_SEEK_SECONDS)
          return
        }
      }
      onToggle()
      return
    }
    if (idle) onReveal()
    lastTap.current = {
      time: now, x: current.x, y: current.y,
      timer: idle ? undefined : setTimeout(onHide, DOUBLE_TAP_MS),
    }
  }

  return {
    boosting: boostPhase !== 'idle', showBoostHint: boostPhase === 'hint',
    preview, holdRate: MAX_RATE, boostSpeed,
    handlers: {
      onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel,
      onLostPointerCapture: () => { if (contact.current) cancel() },
    },
  }
}
