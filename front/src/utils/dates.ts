/**
 * Formate une date ISO (YYYY-MM-DD, sans heure) en DD/MM/YYYY.
 *
 * Volontairement sans passer par `Date`/`toLocaleDateString` : la colonne
 * `date` de l'API n'a pas d'heure, et un passage par `Date` interpréterait
 * la valeur en UTC puis la réafficherait dans le fuseau du navigateur,
 * pouvant décaler le jour affiché d'une unité selon le fuseau local.
 */
export function formaterDate(dateIso: string): string {
  const [annee, mois, jour] = dateIso.slice(0, 10).split('-')
  return `${jour}/${mois}/${annee}`
}

/**
 * Formate un horodatage ISO 8601 complet (avec heure et fuseau, ex. les
 * entrées de l'historique de statut) dans le fuseau local du navigateur.
 */
export function formaterDateHeure(horodatageIso: string): string {
  return new Date(horodatageIso).toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}
