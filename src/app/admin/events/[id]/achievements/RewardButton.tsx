'use client'

import { useState } from 'react'
import { smallButton } from '@/components/ui/kit'
import { toggleReward } from '../../actions'

export function RewardButton({
  eventId,
  userId,
  isRewarded,
}: {
  eventId: string
  userId: string
  isRewarded: boolean
}) {
  const [rewarded, setRewarded] = useState(isRewarded)
  const [loading, setLoading] = useState(false)

  async function handleToggle() {
    setLoading(true)
    const result = await toggleReward(eventId, userId, rewarded)
    setLoading(false)
    if (result.error) { alert(result.error); return }
    setRewarded((prev) => !prev)
  }

  return <button type="button" onClick={handleToggle} disabled={loading} aria-pressed={rewarded} className={rewarded ? smallButton.primary : smallButton.muted}>{rewarded ? '✓ 지급완료' : '지급처리'}</button>
}
