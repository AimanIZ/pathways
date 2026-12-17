import { useId, useState } from 'react'
import Icon from './Icon.jsx'

const stages = [
  { title: 'Foundations', state: 'Complete', className: 'completed', icon: 'check', description: 'Study HTML, CSS and JavaScript basics. Pass the Foundations quiz to reach Core Concepts.' },
  { title: 'Core Concepts', state: 'Available', className: 'current', description: 'Practise layouts and DOM interactions. Complete the resources to open the next quiz.' },
  { title: 'Applied Practice', state: 'Locked', className: 'future', icon: 'lock', description: 'Pass Core Concepts before moving on to APIs, React and practical web development.' },
]

export default function LearningPath({ compact = false }) {
  const [expanded, setExpanded] = useState(1)
  const id = useId()

  return (
    <div className={`path-preview ${compact ? 'compact' : ''}`} aria-label="Example Web Development roadmap">
      <div className="preview-heading"><span className="preview-dot" /> LEARNING ROADMAP <span className="preview-example">Interactive preview</span></div>
      <div className="preview-track"><span className="preview-code"><Icon name="code" size={24} /></span><h3>Web Development</h3></div>
      <div className="preview-stages">
        {stages.map((stage, index) => {
          const open = expanded === index
          const detailsId = `${id}-phase-${index}`
          return (
            <div className={`preview-stage ${stage.className}`} key={stage.title}>
              <span className="stage-node" aria-hidden="true">{stage.icon ? <Icon name={stage.icon} size={16} /> : index + 1}</span>
              <div>
                <button type="button" className="stage-choice" aria-expanded={open} aria-controls={detailsId}
                  onClick={() => setExpanded(open ? null : index)}>
                  <strong>{stage.title}</strong>
                  <small>{stage.state}</small>
                </button>
                <p id={detailsId} className="stage-description" hidden={!open}>{stage.description}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
