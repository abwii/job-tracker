<script setup lang="ts">
import { Modal } from 'bootstrap'
import { ref } from 'vue'

defineProps<{
  titre: string
  message: string
}>()

const emit = defineEmits<{
  confirmer: []
}>()

const elementModale = ref<HTMLElement | null>(null)
let instanceModale: Modal | null = null

function ouvrir(): void {
  if (!elementModale.value) return
  instanceModale = Modal.getOrCreateInstance(elementModale.value)
  instanceModale.show()
}

function fermer(): void {
  instanceModale?.hide()
}

function confirmer(): void {
  fermer()
  emit('confirmer')
}

defineExpose({ ouvrir, fermer })
</script>

<template>
  <div ref="elementModale" class="modal fade" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5">{{ titre }}</h2>
          <button type="button" class="btn-close" aria-label="Fermer" @click="fermer"></button>
        </div>
        <div class="modal-body">
          <p class="mb-0">{{ message }}</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="fermer">Annuler</button>
          <button type="button" class="btn btn-danger" @click="confirmer">Supprimer</button>
        </div>
      </div>
    </div>
  </div>
</template>
