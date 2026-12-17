import { onBeforeUnmount, onMounted, type Ref } from 'vue'

export function useFieldDismiss(root: Ref<HTMLElement | undefined>, dismiss: () => void) {
  function outside(event: Event) {
    // WebKit при касании кнопки временно переводит фокус на диалог до click.
    if (event.type === 'focusin' && event.target instanceof HTMLDialogElement) return
    if (!root.value?.contains(event.target as Node)) dismiss()
  }
  onMounted(() => {
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('focusin', outside, true)
  })
}
