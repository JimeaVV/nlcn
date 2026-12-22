import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isLight, savesData } from '../../app/device'
import { grams, kcal } from '../../app/format'
import { applyPreferences, useCalm, useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import { Button } from '../../ui/controls'
import { forgetFiles, startDownload } from './assets'
import { credits } from './credits'
import styles from './Opening.module.css'
import { type Layer, layers, parts, whole } from './pho'
import { createPlayer, type Player } from './player'
import type { Scene } from './scene/scene'
import { type Caption, captions, LENGTH, smooth, stillOpacity, stills, STOPS, visibility } from './story'
import places from './stills/places.json'
import { words } from './text'

const pictures = import.meta.glob<string>('./stills/*.webp', { eager: true, import: 'default', query: '?url' })
const picture = (name: string, shape: 'tall' | 'mid' | 'wide') => pictures[`./stills/${name}-${shape}.webp`]!
const fromTop = [...layers].reverse()
type Tag = Layer | 'bowl'

const tallest = 0.62
const middling = 1
/** Where the layers are in the still that this screen shows, cut to fill it. */
function placesInStill(width: number, height: number) {
  const aspect = width / height
  const { shape, at } = aspect <= tallest ? places.tall : aspect <= middling ? places.mid : places.wide
  const scale = Math.max(height, width / shape)
  return Object.fromEntries(
    Object.entries(at).map(([id, [x, y]]) => [id, { x: width / 2 + x! * scale, y: height / 2 + y! * scale }]),
  ) as Record<Tag, { x: number; y: number }>
}

export default function Opening({ onEnter }: { onEnter: () => void }) {
  const t = useText(words)
  const language = useLanguage()
  const calm = useCalm()
  // Asking for a context takes the browser up to half a second the first time,
  // so the words come first and the scene finds out by itself.
  const [space, setSpace] = useState(() => !savesData() && 'WebGL2RenderingContext' in window)
  const [live, setLive] = useState(false)
  /** The other stills are only fetched when the scene is not there to show. */
  const [behind, setBehind] = useState(!space)
  const [leaving, setLeaving] = useState(false)
  /** The words further on wait until the first ones are on screen. */
  const [all, setAll] = useState(false)

  const stage = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<Player>(null)
  const scene = useRef<Scene>(null)
  const texts = useRef<Partial<Record<Caption, HTMLElement | null>>>({})
  const images = useRef<(HTMLElement | null)[]>([])
  const tags = useRef<Partial<Record<Tag, HTMLElement | null>>>({})
  const lines = useRef<Partial<Record<Tag, SVGPathElement | null>>>({})
  const dock = useRef<HTMLDivElement>(null)

  // The page always starts at the mouth of the alley, and is always night.
  useEffect(() => {
    scrollTo({ top: 0, behavior: 'instant' })
    const bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
    if (bar) bar.content = '#050d0b'
    return applyPreferences
  }, [])

  useLayoutEffect(() => {
    const light = isLight()
    const element = stage.current!
    // What was written last, so that a frame only touches what changed.
    const written = new WeakMap<Element, string>()
    const fade = (item: HTMLElement | SVGElement | null | undefined, opacity: number, transform = '') => {
      if (!item) return
      const key = opacity.toFixed(3) + transform
      if (written.get(item) === key) return
      written.set(item, key)
      item.style.opacity = opacity.toFixed(3)
      item.style.visibility = opacity < 0.004 ? 'hidden' : 'visible'
      item.style.transform = transform
    }

    function paint(s: number, now: Scene | null) {
      const top = { alley: 0, scan: 0, layers: 0, plates: 0, end: 0 }
      captions.forEach((name, i) => {
        const shown = (top[name] = visibility(name, s))
        // Drifts up with the scroll, a little.
        fade(texts.current[name], shown, `translate3d(0,${calm ? 0 : ((STOPS[i]! - s) * 26 * (1 - shown)).toFixed(1)}px,0)`)
      })
      element.style.setProperty('--foot', Math.max(top.alley, top.end).toFixed(3))
      element.style.setProperty('--head', Math.max(top.scan, top.layers, top.plates).toFixed(3))
      // Without 3D the walk is a slow push towards the counter.
      const push = `scale(${(1 + 0.7 * smooth(0.1, 1.6, s)).toFixed(4)})`
      images.current.forEach((image, i) => fade(image, stillOpacity(i, s), i === 0 ? push : ''))
      const last = s > LENGTH - 0.45
      const phase = last ? 'end' : s < 0.3 ? 'start' : 'way'
      if (dock.current && dock.current.dataset['phase'] !== phase) dock.current.dataset['phase'] = phase

      if (space && !now?.live) {
        if (s > 0.9) setBehind(true)
        for (const id of [...layers, 'bowl'] as const) {
          fade(tags.current[id], 0)
          fade(lines.current[id], 0)
        }
        return
      }
      const width = element.clientWidth
      const height = element.clientHeight
      const tall = width / height < 0.9
      const anchors = now?.anchors ?? placesInStill(width, height)
      const shown = smooth(3.28, 3.62, s) * (1 - smooth(4.3, 4.42, s)) * smooth(0.72, 0.98, now?.open ?? 1)
      const column = Math.max(...layers.map((id) => anchors[id]?.x ?? 0))
      const edge = tall ? Math.min(column + 16, width - 106) : column + 56
      for (const id of layers) {
        const at = anchors[id]
        if (!at) continue
        fade(tags.current[id], shown, `translate3d(${edge.toFixed(1)}px,${at.y.toFixed(1)}px,0) translateY(-50%)`)
        lines.current[id]?.setAttribute('d', `M${at.x.toFixed(1)} ${at.y.toFixed(1)}H${(at.x + (edge - 6 - at.x) * shown).toFixed(1)}`)
        fade(lines.current[id], shown)
      }
      const bowl = anchors.bowl
      if (bowl) {
        const seen = smooth(2.3, 2.46, s) * (1 - smooth(2.98, 3.08, s))
        const x = tall ? Math.min(bowl.x - 28, width - 100) : bowl.x + 44
        const y = bowl.y - (tall ? 118 : 60)
        fade(tags.current.bowl, seen, `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translateY(-100%)`)
        lines.current.bowl?.setAttribute('d', `M${(x + 0.5).toFixed(1)} ${(y - 40).toFixed(1)}V${(bowl.y - (tall ? 14 : -6)).toFixed(1)}`)
        fade(lines.current.bowl, seen)
      }
    }

    const running = (player.current = createPlayer({ calm, light, screen: () => element.clientHeight || innerHeight, paint }))
    let closed = false
    let started = false
    const start = () => {
      if (started || closed || !space) return
      started = true
      startDownload(light)
      import('./scene/scene').then(
        ({ createScene }) => {
          if (closed) return
          try {
            scene.current = createScene(host.current!, {
              light,
              calm,
              labels: [
                `${t.carbs} ${grams(whole.carbs, 1)}`,
                `${t.protein} ${grams(whole.protein, 1)}`,
                `${t.fat} ${grams(whole.fat, 1)}`,
              ],
              wake: running.wake,
              onLive: setLive,
              onLost: () => setSpace(false),
            })
            running.setScene(scene.current)
            if (import.meta.env.DEV) Object.assign(window, { openingScene: scene.current })
          } catch (error) {
            console.warn('Opening without 3D:', error)
            setSpace(false)
          }
        },
        () => setSpace(false),
      )
    }
    // The still picture and the words are on screen first: asking for a 3D
    // context holds everything up for a moment.
    const soon = () => requestAnimationFrame(() => setTimeout(start, 60))
    const first = images.current[0]?.querySelector('img')
    if (!first || first.complete) soon()
    else {
      first.addEventListener('load', soon, { once: true })
      first.addEventListener('error', soon, { once: true })
    }
    const late = setTimeout(start, 1500)
    const onVisible = () => !document.hidden && running.wake()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      closed = true
      clearTimeout(late)
      document.removeEventListener('visibilitychange', onVisible)
      running.dispose()
      scene.current?.dispose()
      scene.current = null
      setLive(false)
    }
    // Words are drawn into the scene once; `language` rebuilds it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space, calm, language])

  useEffect(() => {
    if (space) return
    setBehind(true)
    forgetFiles()
  }, [space])
  useEffect(() => forgetFiles, [])
  useEffect(() => {
    const timer = setTimeout(() => setAll(true), 120)
    return () => clearTimeout(timer)
  }, [])
  // New words start hidden; the player knows how much of them to show.
  useEffect(() => player.current?.wake(), [all, behind])

  const enter = () => {
    if (leaving) return
    setLeaving(true)
    setTimeout(onEnter, calm ? 0 : 260)
  }
  const next = () => {
    const place = player.current!.place
    player.current!.goTo(STOPS.find((stop) => stop > place + 0.12) ?? LENGTH)
  }
  const caption = (name: Caption) => ({
    className: `${styles.caption} ${name === 'alley' || name === 'end' ? styles.low : ''}`,
    ref: (element: HTMLElement | null) => {
      texts.current[name] = element
    },
    style: { opacity: name === 'alley' ? 1 : 0 },
  })

  return (
    <div className={styles.open} data-leaving={leaving || undefined}>
      <div className={styles.stage} ref={stage}>
        {stills.slice(0, behind ? stills.length : 1).map((name, i) => (
          <picture
            key={name}
            ref={(element) => {
              images.current[i] = element
            }}
            style={i > 0 ? { opacity: 0 } : undefined}
          >
            <source media="(max-aspect-ratio: 62/100)" srcSet={picture(name, 'tall')} />
            <source media="(max-aspect-ratio: 100/100)" srcSet={picture(name, 'mid')} />
            <img src={picture(name, 'wide')} alt={i === 0 ? t.picture : ''} fetchPriority={i === 0 ? 'high' : 'auto'} />
          </picture>
        ))}
        <div className={styles.live} data-on={live || undefined} ref={host} />
        <div className={styles.head} />
        <div className={styles.foot} />
      </div>

      <header className={styles.brand}>
        <img src="/logo.png" alt="" width="28" height="28" />
        MacroRunner
      </header>

      <svg className={styles.lines} aria-hidden="true">
        {([...layers, 'bowl'] as const).map((id) => (
          <path
            key={id}
            ref={(element) => {
              lines.current[id] = element
            }}
            style={{ opacity: 0 }}
          />
        ))}
      </svg>

      <main className={styles.track} style={{ height: `calc(${LENGTH + 1} * 100lvh)` }} aria-label={t.page}>
        <section {...caption('alley')}>
          <h1>{t.alley}</h1>
          <p>{t.alleyBody}</p>
        </section>
        {all && (
          <>
            <section {...caption('scan')}>
              <h2>{t.scan}</h2>
              <p>{t.scanBody}</p>
            </section>
            <div
              className={`${styles.tag} ${styles.bowl}`}
              ref={(element) => {
                tags.current.bowl = element
              }}
              style={{ opacity: 0 }}
            >
              <b>{t.pho}</b>
              <span>{grams(whole.grams)}</span>
            </div>
            <section {...caption('layers')}>
              <h2>{t.layers}</h2>
              <p>{t.layersBody(kcal(whole.kcal))}</p>
            </section>
            {fromTop.map((id) => (
              <button
                key={id}
                type="button"
                disabled={!space}
                className={styles.tag}
                ref={(element) => {
                  tags.current[id] = element
                }}
                style={{ opacity: 0, visibility: 'hidden' }}
                aria-label={t.look(t[id], grams(parts[id].grams), kcal(parts[id].kcal))}
                onClick={() => scene.current?.probe(id)}
              >
                <b>{t[id]}</b>
                <span>{grams(parts[id].grams)}</span>
                <span>{kcal(parts[id].kcal)}</span>
              </button>
            ))}
            <section {...caption('plates')}>
              <h2>{t.plates}</h2>
              <p>{t.platesBody(grams(whole.carbs, 1), grams(whole.protein, 1), grams(whole.fat, 1))}</p>
            </section>
            <section {...caption('end')}>
              <h2>{t.end}</h2>
              <p>{t.endBody}</p>
              <p className={styles.credit}>
                {t.credit}{' '}
                {credits.map((credit) => (
                  <span key={credit.url}>
                    <a href={credit.url} target="_blank" rel="noreferrer">
                      {credit.title}
                    </a>{' '}
                    {t.by} {credit.author},{' '}
                    <a href={credit.licenceUrl} target="_blank" rel="noreferrer">
                      {credit.licence}
                    </a>
                    , {credit.changes[language]}.
                  </span>
                ))}
              </p>
            </section>
          </>
        )}
      </main>

      <div className={styles.dock} ref={dock} data-phase="start">
        <button type="button" className={`btn ${styles.next}`} onClick={next}>
          {t.next}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M12 4v15M5 12l7 7 7-7" />
          </svg>
        </button>
        <Button look="main" className={styles.enter} onClick={enter}>
          {t.enter}
        </Button>
      </div>
    </div>
  )
}
