import { useNavigate } from 'react-router-dom'
import { SplitText } from '../components/fx'
import { Button } from '../components/ui'

// Shown for any URL that does not match a page
export default function NotFound() {
  const navigate = useNavigate()
  return (
    <div className="flex min-h-[70vh] flex-col items-start justify-center">
      <p className="eyebrow">Error / 404</p>
      <h1 className="mt-3 font-serif text-[22vw] leading-[0.8] sm:text-[180px]">
        <SplitText text="Lost?" />
      </h1>
      <p className="mt-6 max-w-sm text-mute">This page does not exist. Maybe it left the company.</p>
      <Button className="mt-8" onClick={() => navigate('/')}>
        Back to overview
      </Button>
    </div>
  )
}
