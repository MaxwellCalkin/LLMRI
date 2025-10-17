import { useState } from 'react'
import { selectLastResponse, useVisualizerStore } from '../state/visualizerStore'

export function ResponseDebugger() {
  const [expanded, setExpanded] = useState(false)
  const data = useVisualizerStore(selectLastResponse)
  const isVisualizing = useVisualizerStore((state) => state.isVisualizing)

  if (!data) {
    return (
      <section className="response-debugger">
        <header>
          <h3>Response Inspector</h3>
        </header>
        <p className="placeholder">
          {isVisualizing ? 'Awaiting the latest activations...' : 'The latest API response will appear here.'}
        </p>
      </section>
    )
  }

  return (
    <section className="response-debugger">
      <header>
        <h3>Response Inspector</h3>
        <button type="button" onClick={() => setExpanded((prev) => !prev)}>
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </header>
      {expanded ? (
        <pre className="json-dump">{JSON.stringify(data, null, 2)}</pre>
      ) : (
        <p className="placeholder">
          Response captured for model <strong>{data.model_name}</strong>, {data.tokens.length} tokens processed.
        </p>
      )}
    </section>
  )
}

