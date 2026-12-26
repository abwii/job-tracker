import { reactive } from 'vue'

export type TypeToast = 'succes' | 'erreur'

export interface ToastNotification {
  id: number
  type: TypeToast
  message: string
}

const DUREE_AFFICHAGE_MS = 5000

const toasts = reactive<ToastNotification[]>([])
let prochainId = 0

function retirer(id: number): void {
  const index = toasts.findIndex((toast) => toast.id === id)
  if (index !== -1) toasts.splice(index, 1)
}

function ajouter(type: TypeToast, message: string): void {
  const id = prochainId++
  toasts.push({ id, type, message })
  setTimeout(() => retirer(id), DUREE_AFFICHAGE_MS)
}

export function useToasts() {
  return {
    toasts,
    notifierSucces: (message: string) => ajouter('succes', message),
    notifierErreur: (message: string) => ajouter('erreur', message),
    retirer,
  }
}
