import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

export interface Raccourci {
  touche: string
  description: string
}

export const RACCOURCIS: Raccourci[] = [
  { touche: 'n', description: 'Nouvelle candidature' },
  { touche: '/', description: 'Aller à la liste et rechercher' },
  { touche: 'Échap', description: 'Retour à la liste des candidatures' },
  { touche: '?', description: 'Afficher cette aide' },
]

function estDansUnChampDeSaisie(cible: EventTarget | null): boolean {
  if (!(cible instanceof HTMLElement)) return false
  return (
    cible.tagName === 'INPUT' ||
    cible.tagName === 'TEXTAREA' ||
    cible.tagName === 'SELECT' ||
    cible.isContentEditable
  )
}

function uneModaleEstOuverte(): boolean {
  return document.querySelector('.modal.show') !== null
}

export function useRaccourcisClavier(onOuvrirAide: () => void): void {
  const router = useRouter()

  function surTouche(evenement: KeyboardEvent): void {
    if (estDansUnChampDeSaisie(evenement.target)) return
    if (evenement.ctrlKey || evenement.metaKey || evenement.altKey) return

    if (evenement.key === 'n') {
      evenement.preventDefault()
      router.push({ name: 'candidature-creation' })
      return
    }

    if (evenement.key === '/') {
      evenement.preventDefault()
      const estDejaSurListe = router.currentRoute.value.name === 'candidatures-liste'
      const navigation = estDejaSurListe
        ? Promise.resolve()
        : router.push({ name: 'candidatures-liste' })
      navigation.then(() => window.dispatchEvent(new CustomEvent('focus-recherche')))
      return
    }

    if (evenement.key === 'Escape') {
      if (uneModaleEstOuverte()) return
      if (router.currentRoute.value.name !== 'candidatures-liste') {
        evenement.preventDefault()
        router.push({ name: 'candidatures-liste' })
      }
      return
    }

    if (evenement.key === '?') {
      evenement.preventDefault()
      onOuvrirAide()
    }
  }

  onMounted(() => window.addEventListener('keydown', surTouche))
  onUnmounted(() => window.removeEventListener('keydown', surTouche))
}
