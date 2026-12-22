import { Button } from '../../ui/controls'

export default function Opening({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="page">
      <Button look="main" onClick={onEnter}>
        Vào Hôm nay
      </Button>
    </div>
  )
}
