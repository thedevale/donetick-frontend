import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

import { transformSync } from '@swc/core'

import {
  loadChoreAccess,
  loadExternalLinks,
  loadSource,
} from './support/load-source.mjs'

const choreAccess = loadChoreAccess()
const externalLinks = loadExternalLinks()
const choreActions = loadSource('src/utils/ChoreActions.js', {
  './ExternalLinks': externalLinks,
})
const aiLaunch = loadSource('src/utils/AiLaunch.js', {
  './ChoreActions': choreActions,
  './ExternalLinks': externalLinks,
})
const labelsModule = loadSource('src/utils/Labels.js')
const { taskPlace } = loadSource('src/utils/TaskPlace.js')

const element = (type, props) => ({ type, props })
const components = new Proxy({}, { get: (_, name) => name })

function render(overrides = {}, options = {}) {
  const actions = []
  const selections = []
  const menus = []
  const filters = []
  const links = []
  const modules = {
    react: { memo: component => component },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    '@mui/joy': components,
    '@mui/icons-material': components,
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '../../../contexts/ImpersonateUserContext': {
      useImpersonateUser: () => ({
        impersonatedUser: options.impersonatedUser,
      }),
    },
    '../../../contexts/LocalizationContext': {
      useLocalization: () => ({ timeFormat: 'HH:mm' }),
    },
    '../../../hooks/usePendingCommands': {
      usePendingCommands: () => ({ data: options.pendingCommands || [] }),
    },
    // fork alexdev: the names, by the real rules.
    '../../../hooks/useTaskPlace': {
      useTaskPlace: chore => {
        const { anyone, assignee } = taskPlace(chore, {
          members: options.members,
          userId: options.userId ?? 5,
        })
        return {
          assigneeName: anyone
            ? 'assignee.anyone'
            : assignee?.displayName || null,
        }
      },
    },
    '../../../queries/UserQueries': {
      useUserProfile: () => ({ data: { id: 5 } }),
      useCircleMembers: () => ({ data: { res: options.members || [] } }),
    },
    '../../../utils/ChoreCardHelpers': {
      getDueDateChipColor: () => 'danger',
      getDueDateChipText: () => 'Yesterday',
      getRecurrentChipText: () => 'Daily',
    },
    '../../../utils/Chores': {
      notInCompletionWindow: () => options.outsideWindow,
    },
    // fork alexdev: real link and permission rules, stubbed opener.
    '../../../utils/ExternalLinks': externalLinks,
    '../../../utils/ChoreActions': choreActions,
    '../../../components/common/AiLaunchButtons': {
      default: 'AiLaunchButtons',
      __esModule: true,
    },
    '../../../utils/AiLaunch': aiLaunch,
    // fork alexdev: these cards are tested with the clock shown.
    '../../../utils/TimerPreference': {
      quickActionStatus: chore =>
        options.timerHidden && chore.status < 3 ? 0 : chore.status,
    },
    '../../../components/common/ChoreActionButton': {
      default: 'ChoreActionButton',
      __esModule: true,
    },
    '../../../components/common/ExternalLinkChip': {
      LinkTypeIcon: 'LinkTypeIcon',
    },
    '../../../hooks/useExternalLinkOpener': {
      useExternalLinkOpener: () => ({
        copyLink: link => links.push(['copy', link.href]),
        openLink: link => links.push(['open', link.href]),
      }),
    },
    '../../components/ChoreStatusChip': {
      default: 'ChoreStatusChip',
      __esModule: true,
    },
    '../../../utils/Labels': labelsModule,
    '../../../hooks/useChorePermissions': {
      useChorePermissions: chore =>
        choreAccess.getChorePermissions(
          chore,
          options.impersonatedUser?.userId || 5,
          options.members || [],
        ),
    },
    '../../components/ChoreActionMenu': {
      ChoreActionMenuTrigger: 'MenuTrigger',
    },
    '../../components/WorkTypeChip': { __esModule: true, default: () => null },
    '../../components/PendingBadge': {
      default: 'PendingBadge',
      __esModule: true,
    },
  }
  function load(file) {
    const source = readFileSync(
      new URL(
        `../src/views/Projects/projectLayout/${file}.jsx`,
        import.meta.url,
      ),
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
      exports,
      require: name => {
        assert.ok(modules[name], `Unexpected import: ${name}`)
        return modules[name]
      },
    })
    return exports.default
  }
  const Action = load('ProjectTaskAction')
  modules['./ProjectTaskAction'] = { default: Action, __esModule: true }
  const Card = load('ProjectBoardCard')
  const props = {
    chore: { id: 9, name: 'Wash the dishes', status: 0 },
    onAction: (action, chore) => actions.push([action, chore.id]),
    onSelectionToggle: () => selections.push(true),
    onOpenActionMenu: (anchor, chore) => menus.push([anchor, chore.id]),
    onChipClick: filter => filters.push(filter),
    ...overrides,
  }
  return {
    tree: Card(props),
    action: Action(props),
    actions,
    selections,
    menus,
    filters,
  }
}

function find(node, predicate) {
  if (!node || typeof node !== 'object') return undefined
  if (predicate(node)) return node
  for (const child of [node.props?.children].flat(Infinity)) {
    const match = find(child, predicate)
    if (match) return match
  }
}
const event = { currentTarget: 'anchor', stopPropagation() {} }

test('one-tap actions retain completion, pause, resume and approval semantics', () => {
  for (const [status, action] of [
    [0, 'complete'],
    [1, 'pause'],
    [2, 'start'],
    [3, 'approve'],
  ]) {
    const card = render({
      chore: { id: 9, name: 'Task', status, createdBy: 5 },
    })
    assert.equal(card.action.props.disabled, false)
    assert.ok(card.action.props.sx.minHeight >= 44)
    card.action.props.onClick(event)
    assert.deepEqual(card.actions, [[action, 9]])
  }
  assert.equal(render({}, { outsideWindow: true }).action.props.disabled, true)
})

test('approval respects roles, ownership and impersonation', () => {
  const props = { chore: { id: 9, name: 'Task', status: 3, createdBy: 8 } }
  assert.equal(render(props).action.props.disabled, true)
  assert.equal(
    render(props, { members: [{ userId: 5, role: 'admin' }] }).action.props
      .disabled,
    false,
  )
  assert.equal(
    render(props, { impersonatedUser: { userId: 8 } }).action.props.disabled,
    false,
  )
})

test('selection does not complete a task and hides secondary actions', () => {
  const card = render({ isMultiSelectMode: true, isSelected: true })
  assert.equal(card.action.type, 'Checkbox')
  assert.equal(card.action.props.checked, true)
  card.action.props.onChange()
  assert.deepEqual(card.selections, [true])
  assert.deepEqual(card.actions, [])
  assert.equal(
    find(card.tree, node => node.type === 'MenuTrigger'),
    undefined,
  )
})

test('title is a keyboard-operable native control and menus have a shared owner', () => {
  const card = render()
  const title = find(card.tree, node => node.props?.title === 'Wash the dishes')
  assert.equal(title.props.component, 'button')
  assert.equal(title.props.type, 'button')
  assert.equal(title.props.sx.overflowWrap, 'anywhere')
  find(card.tree, node => node.type === 'MenuTrigger').props.onClick(event)
  assert.deepEqual(card.menus, [['anchor', 9]])
})

test('metadata is secondary, labels still filter and queued actions stay visible', () => {
  const label = { id: 1, name: 'Kitchen' }
  const card = render({
    chore: {
      id: 9,
      name: 'Task',
      status: 0,
      nextDueDate: '2026-01-01',
      labelsV2: [label, { id: 2, name: 'Home' }],
      _pending: true,
    },
  })
  const due = find(card.tree, node => node.props?.component === 'time')
  assert.equal(due.props.dateTime, '2026-01-01')
  assert.equal(due.props.sx.color, 'danger.plainColor')
  assert.ok(find(card.tree, node => node.type === 'PendingBadge'))
  find(card.tree, node => node.props?.title === 'Kitchen').props.onClick(event)
  assert.equal(card.filters[0].label, label)
  assert.equal(
    find(render().tree, node => node.props?.component === 'time'),
    undefined,
  )
  assert.ok(
    find(
      render({}, { pendingCommands: [{}] }).tree,
      node => node.type === 'PendingBadge',
    ),
  )
})
