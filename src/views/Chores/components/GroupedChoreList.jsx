// fork alexdev: a list section whose items are chores or chore groups.
// Consecutive chores share one list (one action menu); each group renders its
// chores, after the filters, with the same list when opened.
import PropTypes from 'prop-types'

import ChoreGroupRow from './ChoreGroupRow'

const GroupedChoreList = ({ expanded, items, onToggleGroup, renderChores }) => {
  const blocks = []
  let run = []
  const flush = () => {
    if (run.length === 0) return
    const chores = run
    blocks.push(<div key={`run-${chores[0].id}`}>{renderChores(chores)}</div>)
    run = []
  }
  for (const item of items) {
    if (item.type !== 'group') {
      run.push(item.chore)
      continue
    }
    flush()
    const open = Boolean(expanded[item.group.id])
    blocks.push(
      <ChoreGroupRow
        key={item.key}
        item={item}
        expanded={open}
        onToggle={onToggleGroup}
      >
        {open ? renderChores(item.chores) : null}
      </ChoreGroupRow>,
    )
  }
  flush()
  return blocks
}

GroupedChoreList.propTypes = {
  expanded: PropTypes.object.isRequired,
  items: PropTypes.array.isRequired,
  onToggleGroup: PropTypes.func.isRequired,
  renderChores: PropTypes.func.isRequired,
}

export default GroupedChoreList
