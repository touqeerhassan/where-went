import { Popup } from '../extension/Popup'
import type { CloudLinks } from '../extension/Account'
import { webAppLink } from '../cloud/config'
import { dashboardUrl, mount } from './mount'

/** Focus an open tab whose URL starts with `url`, or open a new one; then close the popup. */
async function openTab(url: string, match = url) {
  const [tab] = await chrome.tabs.query({ url: `${match}*` })
  if (tab?.id != null) {
    await chrome.tabs.update(tab.id, { active: true, url })
    if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url })
  }
  window.close()
}

const web = webAppLink('/')
const cloud: CloudLinks | undefined = web
  ? {
      signIn: () => void openTab(`${webAppLink('/connect')}?ext=${chrome.runtime.id}`, web),
      open: (path) => void openTab(webAppLink(path)!, web),
    }
  : undefined

void mount(() => <Popup cloud={cloud} onOpenDashboard={() => void openTab(dashboardUrl())} />)
