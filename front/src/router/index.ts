import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'candidatures-liste',
      component: () => import('@/views/CandidaturesListeView.vue'),
    },
    {
      path: '/candidatures/nouvelle',
      name: 'candidature-creation',
      component: () => import('@/views/CandidatureFormView.vue'),
    },
    {
      path: '/candidatures/:id',
      name: 'candidature-detail',
      component: () => import('@/views/CandidatureDetailView.vue'),
      props: true,
    },
    {
      path: '/candidatures/:id/editer',
      name: 'candidature-edition',
      component: () => import('@/views/CandidatureFormView.vue'),
      props: true,
    },
    {
      path: '/kanban',
      name: 'kanban',
      component: () => import('@/views/KanbanView.vue'),
    },
  ],
})

export default router
