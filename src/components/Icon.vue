<script setup lang="ts">
import {
  RotateCcw,
  CalendarDays,
  UsersRound,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Search,
  X,
  Check,
  Pencil,
  Sparkles,
  House,
  Maximize,
  Minimize,
  Minus,
  LogIn,
  LogOut,
  Wallet,
  ListFilter,
} from '@lucide/vue'
const icons = {
  RotateCcw,
  CalendarDays,
  UsersRound,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Search,
  X,
  Check,
  Pencil,
  Sparkles,
  House,
  Maximize,
  Minimize,
  Minus,
  LogIn,
  LogOut,
  Wallet,
  ListFilter,
}
defineProps<{ name: keyof typeof icons; size?: number }>()
</script>
<template>
  <component
    :is="icons[name]"
    :size="size ?? 20"
    :stroke-width="1.7"
    :data-lucide="name"
    aria-hidden="true"
  />
</template>
