import { type ReactNode, useState } from 'react'
import { navigate } from '../../app/nav'
import { useLoaded } from '../../app/foodData'
import { useLanguage } from '../../app/preferences'
import { useText } from '../../app/text'
import { Button } from '../../ui/controls'
import { NextIcon } from '../../ui/icons'
import { Sheet } from '../../ui/overlays'
import styles from './settings.module.css'
import { words } from './text'

export function About() {
  const t = useText(words)
  const [open, setOpen] = useState<'sources' | 'credits' | null>(null)
  const close = () => setOpen(null)
  return (
    <section className="band" aria-label={t.about}>
      <h2 className="band-title">{t.about}</h2>
      <Row title={t.sources} sub={t.sourcesSub} onClick={() => setOpen('sources')} />
      <Row title={t.credits} sub={t.creditsSub} onClick={() => setOpen('credits')} />
      <Row title={t.opening} sub={t.openingSub} onClick={() => navigate('opening')} />
      <p className={styles.project}>{t.project}</p>
      {open === 'sources' && (
        <Sheet title={t.sources} onClose={close}>
          <ul className={styles.sources}>
            {t.sourcesList.map(([name, what, url]) => (
              <li key={name}>
                <h3>{name}</h3>
                <p>{what}</p>
                {url && <Out href={url}>{new URL(url).hostname}</Out>}
              </li>
            ))}
            <li>
              <h3>{t.targetsTitle}</h3>
              <p>{t.targetsBody}</p>
            </li>
          </ul>
        </Sheet>
      )}
      {open === 'credits' && <Credits onClose={close} />}
    </section>
  )
}

// Apart, because the build leaves the opening's files out of the offline copy:
// without a network this list is missing, not the whole of Settings.
const loadCredits = () => import('../opening/credits').then((file) => file.credits)

function Credits({ onClose }: { onClose: () => void }) {
  const t = useText(words)
  const language = useLanguage()
  const credits = useLoaded(loadCredits)
  return (
    <Sheet title={t.credits} onClose={onClose}>
      <ul className={styles.sources}>
        <li>
          <h3>{t.scans}</h3>
          {credits.state === 'failed' && (
            <>
              <p>{t.scansFailed}</p>
              <Button onClick={credits.retry}>{t.retry}</Button>
            </>
          )}
          {credits.state === 'ready' &&
            credits.value.map((credit) => (
              <p key={credit.url} className={styles.credit}>
                <Out href={credit.url}>{credit.title}</Out> {t.scanBy(credit.author)}, <Out href={credit.licenceUrl}>{credit.licence}</Out>.{' '}
                {t.changed(credit.changes[language])}
              </p>
            ))}
        </li>
        <li>
          <h3>{t.font}</h3>
          <p>{t.fontBody}</p>
          <Out href="/licenses/saira-OFL.txt">{t.fontLicence}</Out>
        </li>
        <li>
          <h3>{t.libraries}</h3>
          <p>{t.librariesBody}</p>
        </li>
      </ul>
    </Sheet>
  )
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

const Row = ({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) => (
  <button type="button" className={styles.row} onClick={onClick}>
    <span>
      <b>{title}</b>
      <small>{sub}</small>
    </span>
    <NextIcon />
  </button>
)
