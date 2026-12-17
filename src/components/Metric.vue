<script setup lang="ts">
import Icon from './Icon.vue'
defineProps<{
  icon: 'House' | 'UsersRound' | 'LogIn' | 'LogOut' | 'Wallet'
  label: string
  value: string | number
  extra?: string
}>()
</script>
<template>
  <div class="metric">
    <span class="symbol"><Icon :name="icon" :size="23" /></span>
    <div>
      <small>{{ label }}</small>
      <div class="amount">
        <strong>{{ value }}</strong>
        <small v-if="extra">{{ extra }}</small>
      </div>
    </div>
  </div>
</template>
