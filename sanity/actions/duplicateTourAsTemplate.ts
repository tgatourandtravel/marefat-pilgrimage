import { useState } from 'react'
import { useClient, type DocumentActionComponent } from 'sanity'
import { useRouter } from 'sanity/router'
import { buildTourTemplate } from '../lib/tour-template'

/**
 * Document action for `tour`: creates a new DRAFT from this tour with dates,
 * prices, slug and archive state cleared, then opens it for editing.
 */
export const duplicateTourAsTemplate: DocumentActionComponent = (props) => {
  const { type, draft, published, onComplete } = props
  const client = useClient({ apiVersion: '2024-01-01' })
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  if (type !== 'tour') {
    return null
  }

  const source = draft ?? published

  return {
    label: busy ? 'Duplicating…' : 'Duplicate as template',
    title: 'Create a new draft with the same content but dates, prices and slug cleared',
    disabled: !source || busy,
    onHandle: async () => {
      if (!source) return
      setBusy(true)
      try {
        const id = crypto.randomUUID()
        await client.create({ ...buildTourTemplate(source), _id: `drafts.${id}`, _type: 'tour' })
        router.navigateIntent('edit', { id, type: 'tour' })
      } finally {
        setBusy(false)
        onComplete()
      }
    },
  }
}
