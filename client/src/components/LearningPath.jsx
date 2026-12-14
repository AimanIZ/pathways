import Icon from './Icon.jsx'

// Illustrative curriculum preview, not a learner's recorded progress.
export default function LearningPath({ compact = false }) {
  return <div className={`path-preview ${compact ? 'compact' : ''}`} aria-label="Example of a three-phase programming track">
    <div className="preview-heading"><span className="preview-dot" /> YOUR LEARNING JOURNEY <span className="preview-example">Preview</span></div>
    <div className="preview-track"><span className="preview-code"><Icon name="code" size={26} /></span><div><span>FROM FIRST STEPS TO REAL SKILLS</span><h3>Web Development</h3></div><Icon name="arrow" /></div>
    <div className="preview-stages">
      <div className="preview-stage completed"><span className="stage-node"><Icon name="check" size={18} /></span><div><span>PHASE 01</span><h4>Build your foundations</h4><p>HTML, CSS & your first lines of JavaScript</p><span className="stage-tag"><Icon name="check" size={12} /> Learn the essentials</span></div></div>
      <div className="preview-stage current"><span className="stage-node">02</span><div><span>PHASE 02</span><h4>Connect the concepts</h4><p>Bring pages to life with interactive ideas</p><div className="preview-progress"><span /></div><span className="preview-next">Study. Practise. Prove what you know.</span></div></div>
      <div className="preview-stage future"><span className="stage-node"><Icon name="lock" size={17} /></span><div><span>PHASE 03</span><h4>Make something real</h4><p>Apply your skills to practical projects</p></div></div>
    </div>
    <div className="preview-bottom"><Icon name="spark" size={17} /><span>A clear next step, at every stage.</span></div>
  </div>
}
