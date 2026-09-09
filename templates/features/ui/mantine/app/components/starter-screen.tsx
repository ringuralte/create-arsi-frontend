import {
  Badge,
  Button,
  Container,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
  useMantineColorScheme,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { z } from 'zod'

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters'),
  email: z.email('Enter a valid email address'),
})

export function StarterScreen() {
  const { setColorScheme } = useMantineColorScheme()
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { name: '', email: '' },
    validateInputOnBlur: true,
    validate(values) {
      const result = contactSchema.safeParse(values)
      if (result.success) return {}

      const errors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const path = issue.path.join('.')
        errors[path] ??= issue.message
      }
      return errors
    },
  })

  function openResetDialog() {
    modals.openConfirmModal({
      title: 'Reset the example?',
      children: <Text size="sm">This clears the name and email entered in this form.</Text>,
      labels: { confirm: 'Reset form', cancel: 'Keep editing' },
      onConfirm() {
        form.reset()
        notifications.show({ title: 'Form reset', message: 'The example is ready to try again.' })
      },
    })
  }

  return (
    <Container component="main" size="md" py={64}>
      <Stack gap="xl">
        <Group justify="space-between">
          <Badge variant="light">Your new workspace</Badge>
          <Group gap="xs" aria-label="Color scheme">
            <Button size="compact-sm" variant="subtle" onClick={() => setColorScheme('light')}>
              Light
            </Button>
            <Button size="compact-sm" variant="subtle" onClick={() => setColorScheme('dark')}>
              Dark
            </Button>
            <Button size="compact-sm" variant="subtle" onClick={() => setColorScheme('auto')}>
              System
            </Button>
          </Group>
        </Group>
        <Stack gap="sm">
          <Title order={1}>Make something useful.</Title>
          <Text c="dimmed" size="lg">
            Start with a small, working example and build from here.
          </Text>
        </Stack>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
          <Paper withBorder p="xl">
            <form
              noValidate
              onSubmit={form.onSubmit((values) => {
                const contact = contactSchema.parse(values)
                notifications.show({
                  title: 'Example submitted',
                  message: `Thanks, ${contact.name}. Your details stayed in this browser.`,
                  color: 'green',
                })
              })}
            >
              <Stack gap="md">
                <Title order={2} size="h3">
                  Try the form
                </Title>
                <Text size="sm" c="dimmed">
                  Enter a name and email. This demo does not send or save your details.
                </Text>
                <TextInput
                  key={form.key('name')}
                  label="Name"
                  placeholder="Alex Morgan"
                  autoComplete="name"
                  required
                  {...form.getInputProps('name')}
                />
                <TextInput
                  key={form.key('email')}
                  label="Email"
                  type="email"
                  placeholder="alex@example.com"
                  autoComplete="email"
                  required
                  {...form.getInputProps('email')}
                />
                <Group>
                  <Button type="submit">Submit example</Button>
                  <Button type="button" variant="default" onClick={openResetDialog}>
                    Reset form
                  </Button>
                </Group>
              </Stack>
            </form>
          </Paper>
          <Paper withBorder p="xl">
            <Stack gap="md">
              <Title order={2} size="h3">
                A starting point that works
              </Title>
              <Text c="dimmed">
                Try submitting an empty form, correcting the fields, and resetting it. Switch the
                color scheme to see your theme in action.
              </Text>
              <Text size="sm" c="dimmed">
                Replace this example with your first feature when you are ready.
              </Text>
            </Stack>
          </Paper>
        </SimpleGrid>
      </Stack>
    </Container>
  )
}
