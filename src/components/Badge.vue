<script setup lang="ts">
import { statusNames, type Status } from '../domain'
defineProps<{ status: Status }>()
</script>
<template>
  <span class="badge" :class="status">
    <i class="dot"></i>
    {{ statusNames[status] }}
  </span>
</template>
