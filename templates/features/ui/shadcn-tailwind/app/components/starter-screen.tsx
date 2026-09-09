import { useForm } from '@tanstack/react-form'
import { useTheme } from 'next-themes'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { cn } from '~/lib/utils'

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters'),
  email: z.email('Enter a valid email address'),
})

export function StarterScreen() {
  const { setTheme } = useTheme()
  const [resetOpen, setResetOpen] = useState(false)
  const form = useForm({
    defaultValues: { name: '', email: '' },
    validators: { onChange: contactSchema, onSubmit: contactSchema },
    onSubmit({ value }) {
      const contact = contactSchema.parse(value)
      toast.success('Example submitted', {
        description: `Thanks, ${contact.name}. Your details stayed in this browser.`,
      })
    },
  })

  return (
    <main className={cn('mx-auto min-h-screen max-w-5xl px-6 py-16')}>
      <div className={cn('mb-10 flex flex-wrap items-center justify-between gap-4')}>
        <span className={cn('rounded-full bg-secondary px-3 py-1 text-xs font-medium')}>
          Your new workspace
        </span>
        <div className={cn('flex gap-1')} aria-label="Color scheme">
          <Button size="sm" variant="ghost" onClick={() => setTheme('light')}>
            Light
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setTheme('dark')}>
            Dark
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setTheme('system')}>
            System
          </Button>
        </div>
      </div>
      <h1 className={cn('text-4xl font-semibold tracking-tight')}>Make something useful.</h1>
      <p className={cn('mt-3 text-lg text-muted-foreground')}>
        Start with a small, working example and build from here.
      </p>
      <div className={cn('mt-10 grid gap-6 sm:grid-cols-2')}>
        <section className={cn('rounded-xl border bg-card p-6 text-card-foreground')}>
          <h2 className={cn('text-lg font-semibold')}>Try the form</h2>
          <p className={cn('mt-2 text-sm text-muted-foreground')}>
            Enter a name and email. This demo does not send or save your details.
          </p>
          <form
            className={cn('mt-6 space-y-5')}
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              void form.handleSubmit()
            }}
          >
            {(['name', 'email'] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => {
                  const invalid = field.state.meta.isTouched && !field.state.meta.isValid
                  return (
                    <div className={cn('space-y-2')}>
                      <Label htmlFor={field.name}>{name === 'name' ? 'Name' : 'Email'}</Label>
                      <Input
                        id={field.name}
                        name={field.name}
                        type={name === 'email' ? 'email' : 'text'}
                        autoComplete={name}
                        placeholder={name === 'name' ? 'Alex Morgan' : 'alex@example.com'}
                        required
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                        aria-invalid={invalid}
                        aria-describedby={invalid ? `${name}-error` : undefined}
                      />
                      {invalid && (
                        <p
                          id={`${name}-error`}
                          role="alert"
                          className={cn('text-sm text-destructive')}
                        >
                          {field.state.meta.errors
                            .map((error) => error?.message)
                            .filter(Boolean)
                            .join('. ')}
                        </p>
                      )}
                    </div>
                  )
                }}
              </form.Field>
            ))}
            <div className={cn('flex flex-wrap gap-2')}>
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <Button type="submit" isLoading={isSubmitting}>
                    Submit example
                  </Button>
                )}
              </form.Subscribe>
              <Dialog open={resetOpen} onOpenChange={setResetOpen}>
                <DialogTrigger render={<Button type="button" variant="outline" />}>
                  Reset form
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Reset the example?</DialogTitle>
                    <DialogDescription>
                      This clears the name and email entered in this form.
                    </DialogDescription>
                  </DialogHeader>
                  <div className={cn('mt-6 flex justify-end gap-2')}>
                    <DialogClose render={<Button variant="outline" />}>Keep editing</DialogClose>
                    <Button
                      onClick={() => {
                        form.reset()
                        setResetOpen(false)
                        toast.success('Form reset', {
                          description: 'The example is ready to try again.',
                        })
                      }}
                    >
                      Reset form
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </form>
        </section>
        <section className={cn('rounded-xl border bg-card p-6 text-card-foreground')}>
          <h2 className={cn('text-lg font-semibold')}>A starting point that works</h2>
          <p className={cn('mt-3 text-muted-foreground')}>
            Try submitting an empty form, correcting the fields, and resetting it. Switch the color
            scheme to see your theme in action.
          </p>
          <p className={cn('mt-4 text-sm text-muted-foreground')}>
            Replace this example with your first feature when you are ready.
          </p>
        </section>
      </div>
    </main>
  )
}
