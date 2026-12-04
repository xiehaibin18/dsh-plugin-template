import { Button as UiButton } from '@ui-sdk/react/button'
import { Input as UiInput } from '@ui-sdk/react/input'
import { Switch as UiSwitch, SwitchThumb } from '@ui-sdk/react/switch'
import type { ComponentProps } from 'react'

// Local ui-sdk.dev wrappers compose headless behavior with scoped styles.
export function Button({ type = 'button', className, ...props }: ComponentProps<typeof UiButton>) {
  return <UiButton {...props} type={type} className={className ? `dsh-example-button ${className}` : 'dsh-example-button'} />
}

export function Input({ className, ...props }: ComponentProps<typeof UiInput>) {
  return <UiInput {...props} className={className ? `dsh-example-input ${className}` : 'dsh-example-input'} />
}

export function Switch(props: {
  id: string
  checked: boolean
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <UiSwitch {...props} className="dsh-example-switch">
      <SwitchThumb className="dsh-example-switch-thumb" />
    </UiSwitch>
  )
}
