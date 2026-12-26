<script setup lang="ts">
import { Modal } from 'bootstrap'
import { ref } from 'vue'
import { RACCOURCIS } from '@/composables/raccourcisClavier'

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

defineExpose({ ouvrir, fermer })
</script>

<template>
  <div ref="elementModale" class="modal fade" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5">Raccourcis clavier</h2>
          <button type="button" class="btn-close" aria-label="Fermer" @click="fermer"></button>
        </div>
        <div class="modal-body">
          <ul class="list-unstyled mb-0">
            <li v-for="raccourci in RACCOURCIS" :key="raccourci.touche" class="d-flex gap-2 mb-2">
              <kbd>{{ raccourci.touche }}</kbd>
              <span>{{ raccourci.description }}</span>
            </li>
          </ul>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="fermer">Fermer</button>
        </div>
      </div>
    </div>
  </div>
</template>
