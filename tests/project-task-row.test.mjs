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

// Exercise the row's real render and handlers with lightweight hook/component
// stubs, without needing the application providers or a browser.
const source = readFileSync(
  new URL(
    '../src/views/Projects/projectLayout/ProjectTaskRow.jsx',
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
const element = (type, props) => ({ type, props })
const components = new Proxy({}, { get: (_, name) => name })

function render(overrides = {}, options = {}) {
  const actions = []
  const selections = []
  const navigations = []
  const menus = []
  const links = []
  const modules = {
    react: { memo: component => component },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    '@mui/joy': components,
    '@mui/icons-material': components,
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    'react-router-dom': { useNavigate: () => path => navigations.push(path) },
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
    '../../../utils/Colors': { getPriorityColor: () => '#d32f2f' },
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
  const exports = {}
  vm.runInNewContext(code, {
    exports,
    require: name => {
      assert.ok(modules[name], `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  const props = {
    chore: { id: 9, name: 'A very long task', status: 0, priority: 1 },
    performers: [],
    onAction: (action, chore) => actions.push([action, chore.id]),
    onSelectionToggle: () => selections.push(true),
    onOpenActionMenu: (anchor, chore) => menus.push([anchor, chore.id]),
    ...overrides,
  }
  return {
    tree: exports.default(props),
    links,
    actions,
    selections,
    navigations,
    menus,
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
const control = row =>
  find(row.tree, node => node.type === 'Checkbox' || node.type === 'IconButton')

test('completion is an unchecked outlined checkbox with a priority tint', () => {
  const row = render()
  const checkbox = control(row)
  assert.equal(checkbox.type, 'Checkbox')
  assert.equal(checkbox.props.variant, 'outlined')
  assert.equal(checkbox.props.checked, false)
  assert.equal(
    checkbox.props.sx['& .MuiCheckbox-checkbox'].borderColor,
    '#d32f2f',
  )
  checkbox.props.onChange()
  assert.deepEqual(row.actions, [['complete', 9]])
  assert.equal(
    control(render({}, { outsideWindow: true })).props.disabled,
    true,
  )
})

test('multi-select uses the same slot without completing the task', () => {
  const row = render({ isMultiSelectMode: true, isSelected: true })
  const checkbox = control(row)
  assert.equal(checkbox.props.checked, true)
  checkbox.props.onChange()
  assert.deepEqual(row.selections, [true])
  assert.deepEqual(row.actions, [])
  assert.equal(
    find(row.tree, node => node.type === 'MenuTrigger'),
    undefined,
  )
})

test('start, pause and approval retain their existing task actions', () => {
  for (const [status, action] of [
    [1, 'pause'],
    [2, 'start'],
    [3, 'approve'],
  ]) {
    const row = render({ chore: { id: 9, name: 'Task', status, createdBy: 5 } })
    const button = control(row)
    assert.equal(button.props.disabled, false)
    button.props.onClick()
    assert.deepEqual(row.actions, [[action, 9]])
  }
  const pending = { chore: { id: 9, name: 'Task', status: 3, createdBy: 8 } }
  assert.equal(control(render(pending)).props.disabled, true)
  assert.equal(
    control(render(pending, { members: [{ userId: 5, role: 'admin' }] })).props
      .disabled,
    false,
  )
  assert.equal(
    control(render(pending, { impersonatedUser: { userId: 8 } })).props
      .disabled,
    false,
  )
})

test('title supports keyboard navigation and menu uses the shared owner', () => {
  const row = render()
  const title = find(row.tree, node => node.props?.role === 'link')
  const event = { key: 'Enter', preventDefault() {}, stopPropagation() {} }
  title.props.onKeyDown(event)
  assert.deepEqual(row.navigations, ['/chores/9'])
  const selected = render({ isMultiSelectMode: true })
  find(selected.tree, node => node.props?.role === 'link').props.onKeyDown(
    event,
  )
  assert.deepEqual(selected.selections, [true])
  assert.deepEqual(selected.navigations, [])
  find(row.tree, node => node.type === 'MenuTrigger').props.onClick({
    currentTarget: 'anchor',
    stopPropagation() {},
  })
  assert.deepEqual(row.menus, [['anchor', 9]])
})

test('due date is plain text and offline changes keep their indicator', () => {
  const row = render({
    chore: {
      id: 9,
      name: 'Task',
      status: 0,
      nextDueDate: '2026-01-01',
      _pending: true,
    },
  })
  const due = find(row.tree, node => node.props?.component === 'time')
  assert.equal(due.props.children, 'Yesterday')
  assert.equal(due.props.dateTime, '2026-01-01')
  assert.equal(due.props.sx.color, 'danger.plainColor')
  assert.ok(find(row.tree, node => node.type === 'PendingBadge'))
})

// fork alexdev: every link of the task, two as buttons, the rest as +N.
const findAll = (node, predicate, found = []) => {
  if (!node || typeof node !== 'object') return found
  if (predicate(node)) found.push(node)
  for (const child of [node.props?.children].flat(Infinity)) {
    findAll(child, predicate, found)
  }
  return found
}
const linkButtons = row =>
  findAll(
    row.tree,
    node =>
      node.type === 'IconButton' &&
      node.props.className === 'project-task-secondary-action',
  )

test('links from title and description: two buttons and a +N marker', () => {
  const anytype = 'anytype://object?objectId=abc&amp;spaceId=space'
  const row = render({
    chore: {
      id: 9,
      name: 'Pubblica https://review.example/x',
      description:
        `<p><a href="${anytype}">Apri in AnyType</a></p>` +
        '<p><a href="https://notion.example/p">Script</a></p>' +
        '<p><a href="javascript:alert(1)">no</a></p>',
      status: 0,
    },
  })
  const buttons = linkButtons(row)
  assert.deepEqual(
    buttons.map(button => button.props.title),
    ['review.example', 'Apri in AnyType'],
  )
  const more = find(
    row.tree,
    node =>
      node.type === 'Typography' &&
      node.props.title === 'externalLinks.moreTitle',
  )
  assert.equal(more.props.children, 'externalLinks.more')

  const event = { preventDefault: () => {}, stopPropagation: () => {} }
  buttons[1].props.onClick(event)
  buttons[0].props.onContextMenu(event)
  assert.deepEqual(row.links, [
    ['open', 'anytype://object?objectId=abc&spaceId=space'],
    ['copy', 'https://review.example/x'],
  ])
})

test('no link buttons without links or while selecting', () => {
  assert.equal(linkButtons(render()).length, 0)
  const selecting = render({
    isMultiSelectMode: true,
    chore: { id: 9, name: 'Vai su https://a.example', status: 0 },
  })
  assert.equal(linkButtons(selecting).length, 0)
})

test('with the clock hidden a started task can still be completed in one tap', () => {
  const row = render(
    { chore: { id: 9, name: 'Avviata', status: 1 } },
    {
      timerHidden: true,
    },
  )
  const box = find(row.tree, node => node.type === 'Checkbox')
  assert.match(box.props.slotProps.input['aria-label'], /^completeChore/)
})

test('structured actions come before text links, two in all', () => {
  const row = render({
    chore: {
      id: 9,
      name: 'Programmare la live',
      description:
        '<a href="https://review.example/">Review</a> https://other.example',
      actions: [
        {
          type: 'link',
          label: 'Apri Review Server',
          url: 'https://review.example/',
          order: 1,
        },
        {
          type: 'chatgpt',
          label: 'Programma con ChatGPT',
          prompt: 'Programma',
          primary: true,
          order: 0,
        },
        {
          type: 'link',
          label: 'Apri la scheda',
          url: 'https://scheda.example/',
          order: 2,
        },
      ],
      status: 0,
    },
  })
  const actionButtons = findAll(
    row.tree,
    node => node.type === 'ChoreActionButton',
  )
  assert.deepEqual(
    actionButtons.map(node => [node.props.action.label, node.props.variant]),
    [
      ['Apri Review Server', 'icon'],
      ['Apri la scheda', 'icon'],
    ],
  )
  const launch = find(row.tree, node => node.type === 'AiLaunchButtons')
  assert.equal(launch.props.chore.id, 9, 'the prompt is behind the AI buttons')
  assert.equal(linkButtons(row).length, 0, 'no room left for text links')
  const more = find(
    row.tree,
    node =>
      node.type === 'Typography' &&
      node.props.title === 'externalLinks.moreTitle',
  )
  assert.ok(more, 'the other link is counted in +N')
})
