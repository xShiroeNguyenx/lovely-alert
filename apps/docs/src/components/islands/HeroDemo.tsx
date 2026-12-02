// The hero's demo buttons: each dialog grows out of the button that opened it, through the
// React bindings (React nodes as content, hooks bound to this component).
import { useConfirm, useToast } from '@lovely-alert/react'
import type { MouseEvent } from 'react'

/** Safari does not focus a button on click; focus it so focus returns there on close. */
const focusSource = (event: MouseEvent<HTMLButtonElement>) => event.currentTarget.focus()

export default function HeroDemo() {
  const confirm = useConfirm()
  const toast = useToast()

  const remove = async (event: MouseEvent<HTMLButtonElement>) => {
    focusSource(event)
    const ok = await confirm({
      title: 'Delete “Q3 roadmap”?',
      description: (
        <>
          All <b>14 files</b> and their history will be removed. This cannot be undone.
        </>
      ),
      tone: 'danger',
      confirm: 'Delete project',
      cancel: 'Keep it',
      from: event.nativeEvent,
      onConfirm: () => new Promise((resolve) => setTimeout(() => resolve(undefined), 900)),
    })
    if (ok)
      toast.success('Project deleted', { description: 'You can still restore it for 30 days.' })
    else toast('Nothing was deleted')
  }

  const publish = async (event: MouseEvent<HTMLButtonElement>) => {
    focusSource(event)
    const ok = await confirm({
      title: 'Publish this post?',
      description: 'It goes live right away and subscribers get an email.',
      tone: 'question',
      confirm: 'Publish',
      from: event.nativeEvent,
    })
    if (ok) toast.success('Published')
  }

  return (
    <div className="hero-actions">
      <button type="button" className="btn btn-primary" onClick={remove}>
        Delete a project
      </button>
      <button type="button" className="btn btn-ghost" onClick={publish}>
        Publish a post
      </button>
    </div>
  )
}
