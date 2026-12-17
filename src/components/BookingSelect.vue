<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useFieldDismiss } from '../useFieldDismiss'
import Icon from './Icon.vue'

const props = defineProps<{
  name: string
  label: string
  options: { value: number; label: string }[]
}>()
const model = defineModel<number>({ required: true })
const id = useId()
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const list = ref<HTMLElement>()
const expanded = ref(false)
const above = ref(false)
const available = ref(0)
const cursor = ref(0)
const selected = computed(() => props.options.findIndex((option) => option.value === model.value))
const caption = computed(() => props.options[selected.value]?.label ?? String(model.value))

function close() {
  expanded.value = false
}
useFieldDismiss(root, close)

function highlight(index: number) {
  cursor.value = index
  nextTick(() => {
    const box = list.value
    const option = box?.children[index] as HTMLElement | undefined
    if (!box || !option) return
    const top = option.offsetTop - 8
    const bottom = option.offsetTop + option.offsetHeight + 8
    if (top < box.scrollTop) box.scrollTop = top
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
  })
}
function positionList() {
  if (!list.value || !trigger.value) return
  const field = trigger.value.getBoundingClientRect()
  const bounds = trigger.value.closest('dialog')!.getBoundingClientRect()
  const below = bounds.bottom - field.bottom - 20
  const over = field.top - bounds.top - 20
  above.value = below < list.value.scrollHeight + 2 && over > below
  available.value = Math.max(100, above.value ? over : below)
}
async function open() {
  const button = trigger.value!
  button.focus({ preventScroll: true })
  cursor.value = Math.max(0, selected.value)
  expanded.value = true
  await nextTick()
  positionList()
  highlight(cursor.value)
}
function choose(index: number) {
  model.value = props.options[index].value
  close()
  trigger.value?.focus({ preventScroll: true })
}
function onKey(event: KeyboardEvent) {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  const key = event.key
  const count = props.options.length
  if (key === 'Tab') {
    close()
    return
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    if (!expanded.value) open()
    else highlight((cursor.value + (key === 'ArrowDown' ? 1 : -1) + count) % count)
  } else if (key === 'Home' || key === 'End') {
    if (!expanded.value) open()
    highlight(key === 'Home' ? 0 : count - 1)
  } else if (key === 'Escape' && expanded.value) {
    close()
    event.stopPropagation()
  } else if ((key === 'Enter' || key === ' ') && expanded.value) {
    choose(cursor.value)
  } else if (/^[1-9]$/.test(key) && Number(key) <= count) {
    choose(Number(key) - 1)
  } else return
  event.preventDefault()
}
</script>
<template>
  <div ref="root" class="bookingSelect">
    <label :id="id + '-label'" :for="id">{{ label }}</label>
    <div class="selectAnchor">
      <button
        ref="trigger"
        :id="id"
        type="button"
        role="combobox"
        :name="name"
        :value="model"
        class="selectTrigger"
        :aria-labelledby="id + '-label'"
        :aria-expanded="expanded"
        :aria-controls="expanded ? id + '-list' : undefined"
        :aria-activedescendant="expanded ? id + '-' + cursor : undefined"
        @click="expanded ? close() : open()"
        @keydown="onKey"
      >
        <span>{{ caption }}</span>
        <Icon name="ChevronDown" :size="18" />
      </button>
      <Transition name="dropdown" @before-leave="(el) => el.setAttribute('aria-hidden', 'true')">
        <div
          v-if="expanded"
          :id="id + '-list'"
          ref="list"
          class="selectList"
          :class="{ above }"
          :style="{ maxHeight: available + 'px' }"
          role="listbox"
          :aria-labelledby="id + '-label'"
        >
          <div
            v-for="(option, index) in options"
            :id="id + '-' + index"
            :key="option.value"
            role="option"
            :data-value="option.value"
            :aria-selected="model === option.value"
            :class="{ highlighted: cursor === index }"
            @mousemove="cursor = index"
            @mousedown.prevent
            @click="choose(index)"
          >
            {{ option.label }}
            <Icon v-if="model === option.value" name="Check" :size="17" />
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>
