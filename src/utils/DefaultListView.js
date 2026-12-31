// fork alexdev: the saved filter the task list opens with, set on the server
// (ai_launch.default_filter_id).
const OWN_VIEW = ['filterId', 'filter_id', 'filter', 'project', 'search']

/** The address already says what to show. */
export const hasOwnView = params => OWN_VIEW.some(name => params.get(name))

/**
 * Whether reaching the list should open the default view. A link does, and so
 * does the first page of the app. Going back does not, nor does the list
 * rewriting its own address (REPLACE) after a filter is taken off.
 */
export const opensDefaultView = ({ firstPage, justOpened, navigationType }) =>
  navigationType === 'PUSH' ||
  (justOpened && (firstPage || navigationType === 'REPLACE'))
