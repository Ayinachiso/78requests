import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'

const STORAGE_KEY = '78requests-accessibility'
const initialPreferences = { size: '100', contrast: false, dyslexia: false, lineHeight: false, letterSpacing: false, readingMask: false, bigCursor: false }

function readPreferences() {
  try { return { ...initialPreferences, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } } catch { return initialPreferences }
}

const css = `
.a11y-launcher{position:fixed;left:22px;bottom:22px;z-index:25;width:56px;height:56px;display:grid;place-items:center;border:0;border-radius:50%;background:#171716;color:#fff;box-shadow:0 8px 22px rgba(0,0,0,.2);cursor:pointer}
.a11y-panel{position:fixed;z-index:52;left:8px;bottom:10px;width:min(460px,calc(100vw - 16px));max-height:calc(100dvh - 20px);overflow:auto;border:1px solid #4b443d;border-radius:30px;background:#211b18;color:#e5ded3;box-shadow:0 24px 70px rgba(0,0,0,.38);font:500 14px/1.45 Inter,system-ui,sans-serif;scrollbar-color:#61584e transparent;scrollbar-width:thin}
.a11y-panel *{box-sizing:border-box}
.a11y-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:20px 22px;border-bottom:1px solid #4b443d;background:#211b18}
.a11y-head h2{flex:1;margin:0;color:#f0e9dd;font-size:15px;font-weight:800;letter-spacing:.22em}
.a11y-head-icon{color:#f2c84b}
.a11y-icon-button{display:grid;width:38px;height:38px;place-items:center;border:0;border-radius:12px;background:transparent;color:#bcb4a8;cursor:pointer}
.a11y-icon-button:hover,.a11y-choice:hover{background:#332a21;color:#f5d56c}
.a11y-content{display:grid;gap:23px;padding:22px}
.a11y-section{display:grid;gap:10px}
.a11y-section-title{display:flex;align-items:center;gap:10px;margin:0;color:#a49d93;font-size:12px;font-weight:800;letter-spacing:.2em;text-transform:uppercase}
.a11y-section-title svg{color:#9f988d}
.a11y-size-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.a11y-display-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.a11y-choice{min-height:48px;padding:10px;border:1px solid #4b443d;border-radius:15px;background:transparent;color:#e1dace;font:700 14px/1.3 Inter,system-ui,sans-serif;cursor:pointer;transition:background .16s,border-color .16s,color .16s}
.a11y-choice[aria-pressed=true]{border-color:#f2c84b;background:#3b3021;color:#f4cf5e;box-shadow:inset 0 0 0 1px #f2c84b}
.a11y-display-choice{display:grid;min-height:78px;justify-items:center;align-content:center;gap:7px}
.a11y-display-choice span{font-size:13px}
.a11y-read-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.a11y-tool{display:flex;min-height:57px;align-items:center;gap:12px;padding:10px 13px;text-align:left}
.a11y-tool span{display:grid;gap:2px}
.a11y-tool small{color:#a49d93;font-size:11px;font-weight:500}
.a11y-language{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 12px;padding:13px;border:1px solid #4b443d;border-radius:15px;color:#f2eee8;font-weight:700}
.a11y-language small{color:#a49d93;font-size:11px;font-weight:500}
.a11y-language b{grid-column:2;grid-row:1 / span 2;color:#f2c84b;font-size:11px;letter-spacing:.16em}
.a11y-soon-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.a11y-soon{min-height:56px;border-style:dashed;color:#918a80}
.a11y-soon small{display:block;color:#d4aa39;font-size:9px;letter-spacing:.18em}
.a11y-foot{padding:16px;text-align:center;border-top:1px solid #4b443d;background:#28211c;color:#a49d93;font-size:12px}
.a11y-mask{position:fixed;z-index:45;inset:0 0 auto;height:calc(var(--a11y-mask-y,50vh) - 28px);pointer-events:none;background:rgba(8,8,8,.24)}
.a11y-mask-bottom{position:fixed;z-index:45;inset:calc(var(--a11y-mask-y,50vh) + 28px) 0 0;pointer-events:none;background:rgba(8,8,8,.24)}
.a11y-cursor{position:fixed;z-index:60;pointer-events:none;transform:translate(-4px,-4px);color:#f2c84b;filter:drop-shadow(0 1px 2px #171716)}
.workspace-app[data-a11y-size="110"]{font-size:110%}.workspace-app[data-a11y-size="125"]{font-size:125%}.workspace-app[data-a11y-size="150"]{font-size:150%}
.workspace-app[data-a11y-size="110"] #main-content{zoom:1.1}.workspace-app[data-a11y-size="125"] #main-content{zoom:1.25}.workspace-app[data-a11y-size="150"] #main-content{zoom:1.5}
.workspace-app[data-a11y-contrast="true"]{--ink:#000;--muted:#343434;--line:#555;--line-soft:#666;--surface:#fff;--surface-muted:#f5f5f5;--app-bg:#fff;--focus:#7a4e00}
.workspace-app[data-theme="dark"][data-a11y-contrast="true"]{--ink:#fff;--muted:#f2f2f2;--line:#aaa;--line-soft:#888;--surface:#000;--surface-muted:#111;--app-bg:#000;--focus:#ffdc61}
.workspace-app[data-a11y-dyslexia="true"]{font-family:Verdana,Arial,sans-serif!important;letter-spacing:.025em}
.workspace-app[data-a11y-dyslexia="true"] *{font-family:Verdana,Arial,sans-serif!important;letter-spacing:.025em}
.workspace-app[data-a11y-line-height="true"] :is(p,li,small,label){line-height:1.8!important}
.workspace-app[data-a11y-letter-spacing="true"] :is(p,li,small,label,button,h1,h2,h3){letter-spacing:.06em!important}
.workspace-app[data-a11y-cursor="true"],.workspace-app[data-a11y-cursor="true"] *{cursor:none!important}
@media(max-width:900px){.a11y-launcher{left:18px;bottom:78px}.a11y-content{gap:19px;padding:18px}.a11y-panel{bottom:8px;max-height:calc(100dvh - 16px)}}
@media(max-width:360px){.a11y-size-grid{grid-template-columns:repeat(2,1fr)}.a11y-panel{border-radius:23px}.a11y-head{padding:15px}.a11y-content{padding:15px}}
@media(prefers-reduced-motion:reduce){.a11y-panel *{scroll-behavior:auto!important;transition-duration:.01ms!important}}
`

function AccessibilityPanel({ theme, setTheme }) {
  const [open, setOpen] = useState(false)
  const [preferences, setPreferences] = useState(readPreferences)
  const [maskY, setMaskY] = useState(typeof window === 'undefined' ? 0 : window.innerHeight / 2)
  const [cursor, setCursor] = useState({ x: -100, y: -100 })
  const [reading, setReading] = useState(false)
  const launcherRef = useRef(null)
  const panelRef = useRef(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    const app = document.querySelector('.workspace-app')
    if (!app) return undefined
    app.dataset.a11ySize = preferences.size
    app.dataset.a11yContrast = String(preferences.contrast)
    app.dataset.a11yDyslexia = String(preferences.dyslexia)
    app.dataset.a11yLineHeight = String(preferences.lineHeight)
    app.dataset.a11yLetterSpacing = String(preferences.letterSpacing)
    app.dataset.a11yCursor = String(preferences.bigCursor)
    app.dataset.a11yMask = String(preferences.readingMask)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)) } catch { /* Keep preferences active for this session. */ }
    return () => {
      delete app.dataset.a11ySize
      delete app.dataset.a11yContrast
      delete app.dataset.a11yDyslexia
      delete app.dataset.a11yLineHeight
      delete app.dataset.a11yLetterSpacing
      delete app.dataset.a11yCursor
      delete app.dataset.a11yMask
    }
  }, [preferences])

  useEffect(() => {
    if (!open) return undefined
    panelRef.current?.querySelector('button')?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  useEffect(() => {
    if (wasOpen.current && !open) launcherRef.current?.focus()
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (!preferences.readingMask && !preferences.bigCursor) return undefined
    const move = (event) => {
      setMaskY(event.clientY)
      setCursor({ x: event.clientX, y: event.clientY })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [preferences.readingMask, preferences.bigCursor])

  const toggle = (key) => setPreferences((current) => ({ ...current, [key]: !current[key] }))
  const chooseSize = (size) => setPreferences((current) => ({ ...current, size }))
  const readPage = () => {
    const speech = window.speechSynthesis
    if (!speech || !window.SpeechSynthesisUtterance) return
    speech.cancel()
    const text = document.querySelector('#main-content')?.innerText || document.querySelector('main')?.innerText || ''
    const utterance = new window.SpeechSynthesisUtterance(text.slice(0, 12000))
    utterance.lang = 'en-NG'
    utterance.onstart = () => setReading(true)
    utterance.onend = () => setReading(false)
    utterance.onerror = () => setReading(false)
    speech.speak(utterance)
  }
  const pauseReading = () => {
    const speech = window.speechSynthesis
    if (!speech) return
    if (speech.speaking && !speech.paused) speech.pause()
    else if (speech.paused) speech.resume()
    else speech.cancel()
    setReading(speech.speaking && !speech.paused)
  }
  const reset = () => {
    window.speechSynthesis?.cancel()
    setReading(false)
    setPreferences(initialPreferences)
    setTheme('light')
  }

  return <>
    <style>{css}</style>
    <button ref={launcherRef} className="a11y-launcher" type="button" aria-label="Open accessibility settings" aria-expanded={open} onClick={() => setOpen((value) => !value)}><Icon name="accessibility" size={26}/></button>
    {preferences.readingMask && <><div className="a11y-mask" style={{ '--a11y-mask-y': `${maskY}px` }}/><div className="a11y-mask-bottom" style={{ '--a11y-mask-y': `${maskY}px` }}/></>}
    {preferences.bigCursor && <span className="a11y-cursor" style={{ left: cursor.x, top: cursor.y }} aria-hidden="true"><Icon name="cursor" size={36}/></span>}
    {open && <section ref={panelRef} className="a11y-panel" role="dialog" aria-modal="false" aria-labelledby="a11y-title">
      <header className="a11y-head"><span className="a11y-head-icon"><Icon name="wheelchair" size={25}/></span><h2 id="a11y-title">ACCESSIBILITY</h2><button className="a11y-icon-button" type="button" aria-label="Reset accessibility settings" title="Reset settings" onClick={reset}><Icon name="reset" size={22}/></button><button className="a11y-icon-button" type="button" aria-label="Close accessibility settings" onClick={() => setOpen(false)}><Icon name="close" size={22}/></button></header>
      <div className="a11y-content">
        <section className="a11y-section"><h3 className="a11y-section-title"><Icon name="type" size={17}/>Text size</h3><div className="a11y-size-grid">{[['100','Aa'],['110','110%'],['125','125%'],['150','150%']].map(([size,label])=><button key={size} className="a11y-choice" type="button" aria-pressed={preferences.size===size} onClick={()=>chooseSize(size)}>{label}</button>)}</div></section>
        <section className="a11y-section"><h3 className="a11y-section-title"><Icon name="sun" size={17}/>Display</h3><div className="a11y-display-grid"><button className="a11y-choice a11y-display-choice" type="button" aria-pressed={theme==='light'} onClick={()=>setTheme('light')}><Icon name="sun" size={20}/><span>Light</span></button><button className="a11y-choice a11y-display-choice" type="button" aria-pressed={theme==='dark'} onClick={()=>setTheme('dark')}><Icon name="moon" size={20}/><span>Dark</span></button><button className="a11y-choice a11y-display-choice" type="button" aria-pressed={preferences.contrast} onClick={()=>toggle('contrast')}><Icon name="eye" size={20}/><span>Contrast</span></button></div></section>
        <section className="a11y-section"><h3 className="a11y-section-title"><Icon name="eye" size={17}/>Readability</h3><div className="a11y-read-grid"><button className="a11y-choice" type="button" aria-pressed={preferences.dyslexia} onClick={()=>toggle('dyslexia')}>Dyslexia font</button><button className="a11y-choice" type="button" aria-pressed={preferences.lineHeight} onClick={()=>toggle('lineHeight')}>Line height</button><button className="a11y-choice" type="button" aria-pressed={preferences.letterSpacing} onClick={()=>toggle('letterSpacing')}>Letter spacing</button><button className="a11y-choice" type="button" aria-pressed={preferences.readingMask} onClick={()=>toggle('readingMask')}>Reading mask</button><button className="a11y-choice a11y-tool" type="button" aria-pressed={preferences.bigCursor} onClick={()=>toggle('bigCursor')}><Icon name="cursor" size={19}/><span>Big cursor</span></button></div></section>
        <section className="a11y-section"><h3 className="a11y-section-title"><Icon name="speaker" size={17}/>Assistive tools</h3><div className="a11y-read-grid"><button className="a11y-choice a11y-tool" type="button" onClick={readPage}><Icon name="speaker" size={20}/><span>Read page<small>Text to speech</small></span></button><button className="a11y-choice a11y-tool" type="button" aria-pressed={reading} onClick={pauseReading}><Icon name="mic" size={20}/><span>{reading?'Resume reading':'Stop reading'}<small>{reading?'Resume TTS':'Pause TTS'}</small></span></button></div></section>
        <section className="a11y-section"><h3 className="a11y-section-title"><Icon name="translate" size={17}/>Language</h3><div className="a11y-language"><span>English</span><b>ACTIVE</b><small>en-NG default</small></div><div className="a11y-soon-grid">{['Pidgin','Igbo','Yoruba'].map((language)=><button key={language} className="a11y-choice a11y-soon" type="button" disabled>{language}<small>SOON</small></button>)}</div></section>
      </div><footer className="a11y-foot">Built with care for every learner.</footer>
    </section>}
  </>
}

export default AccessibilityPanel
