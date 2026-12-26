<script setup lang="ts"></script>

<template>
  <nav class="navbar navbar-expand-sm navbar-dark bg-dark mb-4">
    <div class="container">
      <RouterLink class="navbar-brand" :to="{ name: 'candidatures-liste' }">
        Suivi de candidatures
      </RouterLink>
      <div class="navbar-nav flex-row gap-3">
        <RouterLink class="nav-link" :to="{ name: 'candidatures-liste' }">
          Candidatures
        </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'candidature-creation' }">
          Nouvelle candidature
        </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'statistiques' }"> Statistiques </RouterLink>
      </div>
    </div>
  </nav>

  <main class="container pb-5">
    <RouterView />
  </main>
</template>
