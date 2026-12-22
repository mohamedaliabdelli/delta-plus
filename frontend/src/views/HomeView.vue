<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../api'
import { auth } from '../auth'
import PageHeader from '../components/PageHeader.vue'

const tickets = ref([])
const alerts = ref({ stock_bas: [], peremption_proche: [] })
const summary = ref(null)
const error = ref('')

const staff = computed(() => ['admin', 'technicien'].includes(auth.user?.role))

const TONES = {
  slate: { chip: 'bg-slate-100 text-slate-600', num: 'text-slate-800' },
  red: { chip: 'bg-red-50 text-red-700', num: 'text-red-600' },
  orange: { chip: 'bg-orange-50 text-orange-700', num: 'text-orange-600' },
  blue: { chip: 'bg-blue-50 text-blue-700', num: 'text-blue-700' },
  green: { chip: 'bg-emerald-50 text-emerald-700', num: 'text-emerald-600' },
}

const statuses = [
  { key: 'ouvert', label: 'Ouverts', tone: 'red' },
  { key: 'affecte', label: 'Affectés', tone: 'orange' },
  { key: 'en_cours', label: 'En cours', tone: 'blue' },
  { key: 'resolu', label: 'Résolus', tone: 'green' },
  { key: 'clos', label: 'Clos', tone: 'slate' },
]

const ticketCards = computed(() =>
  statuses.map((s) => ({
    label: s.label,
    tone: s.tone,
    value: tickets.value.filter((t) => t.status === s.key).length,
  })),
)

const materialCards = computed(() => [
  { label: 'Stock bas', tone: 'orange', value: alerts.value.stock_bas.length },
  { label: 'Péremption proche', tone: 'red', value: alerts.value.peremption_proche.length },
])

const networkCards = computed(() =>
  summary.value
    ? [
        { label: 'Équipements', tone: 'slate', value: summary.value.total },
        { label: 'En ligne', tone: 'green', value: summary.value.en_ligne },
        { label: 'Alerte', tone: 'orange', value: summary.value.alerte },
        { label: 'Hors ligne', tone: 'red', value: summary.value.hors_ligne },
      ]
    : [],
)

onMounted(async () => {
  try {
    tickets.value = (await api.get('/tickets')).data
    if (staff.value) {
      const [a, s] = await Promise.all([
        api.get('/equipments/alerts'),
        api.get('/monitoring/summary'),
      ])
      alerts.value = a.data
      summary.value = s.data
    }
  } catch {
    error.value = "Impossible de joindre l'API"
  }
})
</script>

<template>
  <div v-if="auth.user">
    <PageHeader
      eyebrow="Tableau de bord"
      title="Vue d'ensemble"
      :text="`Connecté : ${auth.user.email} (${auth.user.role})`"
      :compact="false"
    />

    <p v-if="error" class="alert-error">{{ error }}</p>

    <h2 class="mb-3 text-lg font-semibold text-slate-800">
      {{ auth.user.role === 'client' ? 'Mes tickets' : 'Tickets SAV' }}
    </h2>
    <div class="mb-8 grid grid-cols-2 gap-4 md:grid-cols-5">
      <router-link
        v-for="c in ticketCards"
        :key="c.label"
        to="/tickets"
        class="card p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      >
        <span class="chip" :class="TONES[c.tone].chip">{{ c.label }}</span>
        <p class="mt-3 text-4xl font-bold" :class="TONES[c.tone].num">{{ c.value }}</p>
      </router-link>
    </div>

    <template v-if="staff">
      <h2 class="mb-3 text-lg font-semibold text-slate-800">Matériel</h2>
      <div class="mb-8 grid gap-4 md:grid-cols-2">
        <router-link
          v-for="c in materialCards"
          :key="c.label"
          to="/equipments"
          class="card p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
        >
          <span class="chip" :class="TONES[c.tone].chip">{{ c.label }}</span>
          <p class="mt-3 text-4xl font-bold" :class="TONES[c.tone].num">{{ c.value }}</p>
        </router-link>
      </div>

      <h2 class="mb-3 text-lg font-semibold text-slate-800">Réseau</h2>
      <div v-if="summary" class="grid grid-cols-2 gap-4 md:grid-cols-4">
        <router-link
          v-for="c in networkCards"
          :key="c.label"
          to="/monitoring"
          class="card p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
        >
          <span class="chip" :class="TONES[c.tone].chip">{{ c.label }}</span>
          <p class="mt-3 text-4xl font-bold" :class="TONES[c.tone].num">{{ c.value }}</p>
        </router-link>
      </div>
    </template>
  </div>
</template>
