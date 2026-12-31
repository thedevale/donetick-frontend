// fork alexdev: compiles a source file to CommonJS and runs it with the
// given module stubs, so components and utilities can be exercised without
// the application providers or a browser.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

import { transformSync } from '@swc/core'

export function loadSource(relativePath, modules = {}, globals = {}) {
  const source = readFileSync(
    new URL(`../../${relativePath}`, import.meta.url),
    'utf8',
  )
  const { code } = transformSync(source, {
    jsc: {
      parser: { syntax: 'ecmascript', jsx: true },
      transform: { react: { runtime: 'automatic' } },
      target: 'es2022',
    },
    module: { type: 'commonjs' },
  })
  const exports = {}
  vm.runInNewContext(code, {
    URL,
    ...globals,
    exports,
    require: name => {
      if (!modules[name] && /\/WorkTypes(\.js)?$/.test(name)) return workTypes()
      if (!modules[name] && /\/Waiting(\.js)?$/.test(name)) return waiting()
      if (!modules[name] && /\/Outcome(\.js)?$/.test(name)) return outcome()
      if (!modules[name]) throw new Error(`Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return exports
}

// One instance, like in the app: it remembers the settings.
let workTypesModule = null
export const workTypes = () =>
  (workTypesModule ??= loadSource('src/utils/WorkTypes.js'))

const projectAccess = () => loadSource('src/utils/ProjectAccess.js')

export const waiting = () => loadSource('src/utils/Waiting.js')

export const outcome = () =>
  loadSource('src/utils/Outcome.js', {
    './ExternalLinks.js': loadExternalLinks(),
  })

/** The real permission rules, as used by useChorePermissions. */
export const loadChoreAccess = () =>
  loadSource('src/utils/ChoreAccess.js', {
    './ProjectAccess.js': projectAccess(),
  })

/** The real link utilities with Capacitor stubbed as web. */
export const loadExternalLinks = () =>
  loadSource('src/utils/ExternalLinks.js', {
    '@capacitor/browser': { Browser: { open: () => undefined } },
    '@capacitor/core': { Capacitor: { isNativePlatform: () => false } },
  })
