import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {App} from './App'
import '@site/themes/tokens.css'
import '@site/styles/experience-cms.css'
import './styles/wp-admin.css'
import './styles/beta-admin.css'
import './styles/beta-mirror/education-media.css'
import './styles/beta-mirror/code-block.css'
import './styles/beta-mirror/logic-bricks.css'
import './styles/beta-mirror/logic-nodes.css'
import './styles/beta-mirror/beta-mirror.css'
import './styles/logic-bricks-editor.css'
import './styles/logic-nodes-editor.css'
import {applyBetaPreferences, readBetaPreferences} from './lib/beta-theme'

document.documentElement.classList.add('beta-admin')
applyBetaPreferences(readBetaPreferences())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
