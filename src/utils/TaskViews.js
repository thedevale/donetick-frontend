import { WORK_TYPE_FILTER_DEFS } from './WorkTypes'

// fork alexdev: the working views of the task list. They are fixed filters,
// next to the saved ones, reachable as /chores?filterId=<id>. "With outcome"
// and "Waiting" only show up while there is something in them.
export const TASK_VIEWS = [
  { id: 'todo-now', operator: 'isToDoNow', labelKey: 'taskViews.now' },
  {
    id: 'in-progress',
    operator: 'isInProgress',
    labelKey: 'taskViews.inProgress',
  },
  { id: 'upcoming', operator: 'isUpcoming', labelKey: 'taskViews.upcoming' },
  {
    id: 'with-outcome',
    operator: 'hasOutcome',
    labelKey: 'taskViews.withOutcome',
    hideEmpty: true,
  },
  {
    id: 'waiting',
    operator: 'isWaiting',
    labelKey: 'taskViews.waiting',
    hideEmpty: true,
  },
]

export const isTaskView = id => TASK_VIEWS.some(view => view.id === id)

export const taskViewFilter = view => ({
  conditions: [{ type: 'dueDate', operator: view.operator, value: null }],
  operator: 'AND',
})

export const TASK_VIEW_FILTER_DEFS = {
  ...Object.fromEntries(
    TASK_VIEWS.map(view => [
      view.id,
      { filter: taskViewFilter(view), name: view.id, nameKey: view.labelKey },
    ]),
  ),
  ...WORK_TYPE_FILTER_DEFS,
}
