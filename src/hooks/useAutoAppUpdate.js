// fork alexdev: moves the app to the version just downloaded, without asking,
// as soon as nobody is in the middle of something. See utils/AppUpdate.js.
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

import { canSwitchAgain, isUserBusy } from '../utils/AppUpdate'

const LAST_SWITCH_KEY = 'donetick.lastAutoUpdate'
const BUSY_LOCK = 'donetick-user-busy'
const CHECK_EVERY_MS = 1000

const EDITABLE = 'input, textarea, select, [contenteditable="true"]'
const OPEN_DIALOG =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"], [role="listbox"]'

// The side menu stays in the page, hidden, also when it is closed.
const isVisible = element =>
  element.getClientRects().length > 0 &&
  window.getComputedStyle(element).visibility !== 'hidden'
const hasOpenDialog = () =>
  [...document.querySelectorAll(OPEN_DIALOG)].some(isVisible)

export const useAutoAppUpdate = ({ applyUpdate, updateAvailable }) => {
  const queryClient = useQueryClient()
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  const typed = useRef(false)
  const lastInteraction = useRef(0)
  const applyRef = useRef(applyUpdate)
  applyRef.current = applyUpdate

  // What was typed belongs to the page it was typed in.
  useEffect(() => {
    pathRef.current = pathname
    typed.current = false
  }, [pathname])

  const isBusy = useCallback(
    () =>
      isUserBusy({
        hasOpenDialog: hasOpenDialog(),
        hasTyped: typed.current,
        isEditing: Boolean(document.activeElement?.matches?.(EDITABLE)),
        isSaving: queryClient.isMutating() > 0,
        lastInteraction: lastInteraction.current,
        path: pathRef.current,
      }),
    [queryClient],
  )

  useEffect(() => {
    const onInput = () => {
      typed.current = true
      lastInteraction.current = Date.now()
    }
    const onInteraction = () => {
      lastInteraction.current = Date.now()
    }
    const options = { capture: true, passive: true }
    window.addEventListener('input', onInput, options)
    const interactions = ['pointerdown', 'keydown', 'wheel', 'touchmove']
    interactions.forEach(name =>
      window.addEventListener(name, onInteraction, options),
    )
    return () => {
      window.removeEventListener('input', onInput, options)
      interactions.forEach(name =>
        window.removeEventListener(name, onInteraction, options),
      )
    }
  }, [])

  // The new version replaces every open tab at once, so a tab in use holds a
  // shared lock that the others look at before switching.
  useEffect(() => {
    if (!navigator.locks) return undefined
    let release = null
    let stopped = false
    const update = () => {
      const busy = isBusy()
      if (busy && !release) {
        let free
        const held = new Promise(resolve => {
          free = resolve
        })
        release = free
        navigator.locks
          .request(BUSY_LOCK, { mode: 'shared' }, () => held)
          .catch(() => {})
      } else if (!busy && release) {
        release()
        release = null
      }
    }
    update()
    const id = window.setInterval(() => !stopped && update(), CHECK_EVERY_MS)
    return () => {
      stopped = true
      window.clearInterval(id)
      release?.()
    }
  }, [isBusy])

  useEffect(() => {
    if (!updateAvailable) return undefined
    let switching = false

    const trySwitch = async () => {
      if (switching || document.visibilityState !== 'visible' || isBusy()) {
        return
      }
      if (!canSwitchAgain(sessionStorage.getItem(LAST_SWITCH_KEY))) return
      switching = true
      try {
        // Without locks another tab cannot say it is in use: leave the choice
        // to the "Refresh" button.
        if (!navigator.locks) return
        const { held = [] } = await navigator.locks.query()
        if (held.some(lock => lock.name === BUSY_LOCK) || isBusy()) return
        sessionStorage.setItem(LAST_SWITCH_KEY, String(Date.now()))
        await applyRef.current()
      } catch (error) {
        console.error('Automatic update failed', error)
      } finally {
        switching = false
      }
    }

    trySwitch()
    const id = window.setInterval(trySwitch, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', trySwitch)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', trySwitch)
    }
  }, [isBusy, updateAvailable])
}
