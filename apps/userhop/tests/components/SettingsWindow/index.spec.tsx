import { clearMocks } from '@tauri-apps/api/mocks'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import SettingsWindow from '../../../src/components/SettingsWindow'
import i18n from '../../../src/i18n'
import fakeBackend from '../../helpers/fakeBackend'
import settingsView from '../../helpers/settingsView'

const ANNA = 503

const show = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <SettingsWindow />
    </I18nextProvider>
  )

const commands = (calls: { command: string }[]) =>
  calls.map(call => call.command)

afterEach(() => {
  clearMocks()
})

describe('SettingsWindow', () => {
  test('speaks the language UserHop resolved', async () => {
    fakeBackend(settingsView({ locale: 'en' }))
    const screen = await show()
    await expect.element(screen.getByText('Launch at login')).toBeVisible()
    await expect
      .element(
        screen.getByRole('button', { name: 'Shortcut for Felix Muster' })
      )
      .toHaveTextContent('⌃⌥⌘F')
  })

  test('records a shortcut with the switching paused', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()
    const field = screen.getByRole('button', {
      name: 'Shortcut für Felix Muster',
    })

    await field.click()
    await expect.element(field).toHaveTextContent('Shortcut eingeben …')
    await userEvent.keyboard('{Control>}{Alt>}{Meta>}g{/Meta}{/Alt}{/Control}')

    expect(calls).toContainEqual({
      command: 'set_shortcut',
      args: { uid: 501, shortcut: 'Control+Alt+Super+KeyG' },
    })
    expect(calls).toContainEqual({
      command: 'pause_shortcuts',
      args: { paused: true },
    })
  })

  test('names the target that already has the shortcut', async () => {
    fakeBackend(settingsView(), {
      set_shortcut: () => {
        // A command rejects with the serialised CommandError, not an Error.
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw { kind: 'takenByTarget', uid: ANNA }
      },
    })
    const screen = await show()

    await screen
      .getByRole('button', { name: 'Shortcut für Felix Muster' })
      .click()
    await userEvent.keyboard('{Control>}{Alt>}{Meta>}a{/Meta}{/Alt}{/Control}')

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('Schon vergeben an Anna Muster.')
  })

  test('asks for a modifier and leaves the shortcut as it was', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()
    const field = screen.getByRole('button', {
      name: 'Shortcut für Felix Muster',
    })

    await field.click()
    await userEvent.keyboard('g')

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('Der Shortcut braucht mindestens ⌘, ⌥ oder ⌃.')
    await expect.element(field).toHaveTextContent('⌃⌥⌘F')
    expect(commands(calls)).not.toContain('set_shortcut')
  })

  test('stops recording on Escape without a change', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()
    const field = screen.getByRole('button', {
      name: 'Shortcut für Felix Muster',
    })

    await field.click()
    await userEvent.keyboard('{Escape}')

    await expect.element(field).toHaveTextContent('⌃⌥⌘F')
    expect(commands(calls)).not.toContain('set_shortcut')
    expect(calls).toContainEqual({
      command: 'pause_shortcuts',
      args: { paused: false },
    })
  })

  test('clears a shortcut', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()

    await screen
      .getByRole('button', { name: 'Shortcut von Anna Muster entfernen' })
      .click()

    expect(calls).toContainEqual({
      command: 'set_shortcut',
      args: { uid: ANNA, shortcut: null },
    })
  })

  test('adds an account with its suggested shortcut shown', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()

    await screen.getByRole('button', { name: 'Wechselziel hinzufügen' }).click()
    const alex = screen.getByRole('menuitem', { name: /Alex Becker/ })
    await expect.element(alex).toBeVisible()
    expect(alex.element().textContent).toBe('Alex Becker⌃⌥⌘1')
    await alex.click()

    expect(calls).toContainEqual({ command: 'add_target', args: { uid: 504 } })
  })

  test('removes the selected target', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()
    const remove = screen.getByRole('button', {
      name: 'Ausgewähltes Wechselziel entfernen',
    })

    await expect.element(remove).toBeDisabled()
    await screen.getByRole('button', { name: 'Anna Muster annamuster' }).click()
    await remove.click()

    expect(calls).toContainEqual({
      command: 'remove_target',
      args: { uid: ANNA },
    })
  })

  test('keeps a removed account listed until the target is removed', async () => {
    fakeBackend(
      settingsView({
        targets: [
          { uid: 505, fullName: 'Testkonto', account: null, shortcut: null },
        ],
      })
    )
    const screen = await show()

    await expect.element(screen.getByText('Testkonto')).toBeVisible()
    await expect
      .element(screen.getByText('Konto nicht mehr vorhanden'))
      .toBeVisible()
    await expect
      .element(screen.getByRole('button', { name: /Shortcut für/ }))
      .not.toBeInTheDocument()
  })

  test('invites to add a target when there is none', async () => {
    fakeBackend(settingsView({ targets: [] }))
    const screen = await show()

    await expect
      .element(
        screen.getByText('Noch kein Wechselziel. Füge mit + ein Konto hinzu.')
      )
      .toBeVisible()
  })

  test('changes the language', async () => {
    const calls = fakeBackend(settingsView())
    const screen = await show()

    await screen.getByLabelText('Sprache').selectOptions('en')

    expect(calls).toContainEqual({
      command: 'set_language',
      args: { language: 'en' },
    })
  })
})
