import { ref, watchEffect } from 'vue'

export type Theme = 'light' | 'dark'

const CLE_STOCKAGE = 'job-tracker-theme'

function lireThemePersiste(): Theme {
  const valeur = localStorage.getItem(CLE_STOCKAGE)
  return valeur === 'dark' ? 'dark' : 'light'
}

const theme = ref<Theme>(lireThemePersiste())

watchEffect(() => {
  document.documentElement.setAttribute('data-bs-theme', theme.value)
  localStorage.setItem(CLE_STOCKAGE, theme.value)
})

export function useTheme() {
  return {
    theme,
    basculerTheme: (): void => {
      theme.value = theme.value === 'dark' ? 'light' : 'dark'
    },
  }
}
