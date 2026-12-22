<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Tooltip, Legend,
} from 'chart.js'
import api from '../api'
import { auth } from '../auth'
import PageHeader from '../components/PageHeader.vue'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

const summary = ref({ total: 0, en_ligne: 0, alerte: 0, hors_ligne: 0 })
const devices = ref([])
const alerts = ref([])
const metrics = ref([])
const selectedId = ref('')
const error = ref('')
const updatedAt = ref(null)
let timer = null

const color = {
  en_ligne: 'bg-emerald-50 text-emerald-700',
  alerte: 'bg-orange-50 text-orange-700',
  hors_ligne: 'bg-red-50 text-red-700',
}

const isAdmin = computed(() => auth.user?.role === 'admin')

function parse(d) {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : d + 'Z')
}
const fmt = (d) => (d ? parse(d).toLocaleString('fr-FR') : '-')
const hour = (d) => parse(d).toLocaleTimeString('fr-FR')

function msg(e) {
  const d = e.response?.data?.detail
  return d ? (typeof d === 'string' ? d : JSON.stringify(d)) : 'Serveur injoignable'
}

async function loadMetrics() {
  if (!selectedId.value) return
  try {
    const { data } = await api.get(`/devices/${selectedId.value}/metrics`, { params: { limit: 40 } })
    metrics.value = [...data].reverse()
  } catch (e) {
    error.value = msg(e)
  }
}

async function load() {
  try {
    const [s, d, a] = await Promise.all([
      api.get('/monitoring/summary'),
      api.get('/devices'),
      api.get('/monitoring/alerts'),
    ])
    summary.value = s.data
    devices.value = d.data
    alerts.value = a.data
    if (!selectedId.value && d.data.length) selectedId.value = d.data[0]._id
    await loadMetrics()
    updatedAt.value = new Date()
    error.value = ''
  } catch (e) {
    error.value = msg(e)
  }
}

async function simulate(id) {
  if (!confirm('Simuler une panne ? Un ticket SAV sera créé automatiquement.')) return
  try {
    await api.post(`/devices/${id}/simulate-failure`)
    await load()
  } catch (e) {
    error.value = msg(e)
  }
}

watch(selectedId, loadMetrics)

const chartData = computed(() => ({
  labels: metrics.value.map((m) => hour(m.date)),
  datasets: [
    {
      label: 'Latence (ms)',
      data: metrics.value.map((m) => m.latency_ms),
      borderColor: '#1d4ed8',
      backgroundColor: '#1d4ed8',
      yAxisID: 'y',
      tension: 0.3,
    },
    {
      label: 'CPU (%)',
      data: metrics.value.map((m) => m.cpu),
      borderColor: '#ea580c',
      backgroundColor: '#ea580c',
      yAxisID: 'y1',
      tension: 0.3,
    },
  ],
}))

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    y: { position: 'left', title: { display: true, text: 'ms' }, beginAtZero: true },
    y1: {
      position: 'right', title: { display: true, text: '%' },
      min: 0, max: 100, grid: { drawOnChartArea: false },
    },
  },
}

const cards = computed(() => [
  { label: 'Total', value: summary.value.total, chip: 'bg-slate-100 text-slate-600', num: 'text-slate-800' },
  { label: 'En ligne', value: summary.value.en_ligne, chip: 'bg-emerald-50 text-emerald-700', num: 'text-emerald-600' },
  { label: 'Alerte', value: summary.value.alerte, chip: 'bg-orange-50 text-orange-700', num: 'text-orange-600' },
  { label: 'Hors ligne', value: summary.value.hors_ligne, chip: 'bg-red-50 text-red-700', num: 'text-red-600' },
])

onMounted(() => {
  load()
  timer = setInterval(load, 30000)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div v-if="auth.user">
    <PageHeader
      eyebrow="Supervision"
      title="Monitoring réseau"
      :text="`Actualisation toutes les 30 s · dernière : ${updatedAt ? updatedAt.toLocaleTimeString('fr-FR') : '...'}`"
    />

    <p v-if="error" class="alert-error">{{ error }}</p>

    <!-- Résumé -->
    <div class="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
      <div v-for="c in cards" :key="c.label" class="card p-5">
        <span class="chip" :class="c.chip">{{ c.label }}</span>
        <p class="mt-3 text-4xl font-bold" :class="c.num">{{ c.value }}</p>
      </div>
    </div>

    <!-- Alertes -->
    <div class="card mb-6 p-5">
      <h2 class="mb-2 text-lg font-semibold text-slate-800">Alertes en cours ({{ alerts.length }})</h2>
      <p v-if="!alerts.length" class="text-sm text-slate-500">Aucune alerte, tout est en ligne.</p>
      <ul class="space-y-2 text-sm">
        <li v-for="a in alerts" :key="a._id" class="flex flex-wrap items-center gap-2">
          <span class="chip" :class="color[a.status]">{{ a.status }}</span>
          <strong class="text-slate-800">{{ a.name }}</strong>
          <span class="text-slate-500">({{ a.ip }}) · {{ a.establishment_name }}</span>
        </li>
      </ul>
    </div>

    <!-- Équipements -->
    <div class="card mb-6 overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th class="p-3">Nom</th><th class="p-3">IP</th><th class="p-3">Type</th>
            <th class="p-3">Établissement</th><th class="p-3">Statut</th>
            <th class="p-3">Dernière mesure</th><th class="p-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="d in devices"
            :key="d._id"
            class="cursor-pointer border-t border-slate-100 transition hover:bg-slate-50"
            :class="{ 'bg-blue-50/60': d._id === selectedId }"
            @click="selectedId = d._id"
          >
            <td class="p-3 font-medium text-slate-800">{{ d.name }}</td>
            <td class="p-3 font-mono text-xs text-slate-500">{{ d.ip }}</td>
            <td class="p-3">{{ d.type }}</td>
            <td class="p-3">{{ d.establishment_name }}</td>
            <td class="p-3"><span class="chip" :class="color[d.status]">{{ d.status }}</span></td>
            <td class="p-3 text-slate-500">{{ fmt(d.last_seen) }}</td>
            <td class="p-3">
              <button v-if="isAdmin" class="btn-danger btn-sm" @click.stop="simulate(d._id)">
                Simuler une panne
              </button>
            </td>
          </tr>
          <tr v-if="!devices.length">
            <td colspan="7" class="p-8 text-center text-slate-500">Aucun équipement réseau</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Graphique -->
    <div class="card p-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-semibold text-slate-800">Latence et CPU</h2>
        <select v-model="selectedId" class="input !w-auto">
          <option v-for="d in devices" :key="d._id" :value="d._id">{{ d.name }}</option>
        </select>
      </div>
      <p v-if="!metrics.length" class="py-8 text-center text-sm text-slate-500">
        Aucune mesure pour le moment.
      </p>
      <div v-else class="h-72">
        <Line :data="chartData" :options="chartOptions" />
      </div>
    </div>
  </div>
</template>
