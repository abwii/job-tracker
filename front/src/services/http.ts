import axios from 'axios'

export interface ApiError {
  statusCode?: number
  message: string
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10_000,
})

function normaliserErreur(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const donnees = error.response?.data as { message?: string | string[] } | undefined
    const message = Array.isArray(donnees?.message)
      ? donnees.message.join(', ')
      : (donnees?.message ?? error.message)

    return { statusCode: error.response?.status, message }
  }

  return { message: "Une erreur inattendue s'est produite." }
}

http.interceptors.response.use(
  (reponse) => reponse,
  (error) => Promise.reject(normaliserErreur(error)),
)
