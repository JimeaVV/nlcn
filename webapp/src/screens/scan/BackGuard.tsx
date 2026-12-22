import { useState } from 'react'
import { useOverlay } from '../../app/nav'

/** Back runs onBack instead of leaving the page, every time and not only the first. */
export function BackGuard({ onBack }: { onBack: () => void }) {
  const [times, setTimes] = useState(0)
  return (
    <Guard
      key={times}
      onBack={() => {
        setTimes(times + 1)
        onBack()
      }}
    />
  )
}

function Guard({ onBack }: { onBack: () => void }) {
  useOverlay(onBack)
  return null
}
