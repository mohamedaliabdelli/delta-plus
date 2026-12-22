<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import api from '../api'
import { auth } from '../auth'
import PageHeader from '../components/PageHeader.vue'

const role = computed(() => auth.user?.role)
const tickets = ref([])
const equipments = ref([])
const establishments = ref([])
const technicians = ref([])
const filter = ref('')
const error = ref('')
const open = ref(null)
const saving = ref(false)
const drafts = reactive({})

const form = reactive({
  title: '', description: '', priority: 'normale',
  equipment_id: '', establishment_id: '',
})

const histId = ref('')
const history = ref(null)

const statusColor = {
  ouvert: 'bg-red-50 text-red-700',
  affecte: 'bg-orange-50 text-orange-700',
  en_cours: 'bg-blue-50 text-blue-700',
  resolu: 'bg-emerald-50 text-emerald-700',
  clos: 'bg-slate-100 text-slate-600',
}

function fmt(d) {
  if (!d) return '-'
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : d + 'Z').toLocaleString('fr-FR')
}

function msg(e) {
  const d = e.response?.data?.detail
  if (!d) return 'Serveur injoignable'
  return typeof d === 'string' ? d : JSON.stringify(d)
}

async function load() {
  try {
    const params = filter.value ? { status: filter.value } : {}
    const [t, eq, es] = await Promise.all([
      api.get('/tickets', { params }),
      api.get('/equipments'),
      api.get('/establishments'),
    ])
    tickets.value = t.data
    equipments.value = eq.data
    establishments.value = es.data
    t.data.forEach((x) => {
      if (!drafts[x._id]) drafts[x._id] = { tech: '', comment: '', action: '' }
    })
    if (role.value === 'admin') {
      technicians.value = (await api.get('/tickets/technicians')).data
    }
  } catch (e) {
    error.value = msg(e)
  }
}

async function run(fn) {
  error.value = ''
  try {
    await fn()
    await load()
  } catch (e) {
    error.value = msg(e)
  }
}

async function createTicket() {
  saving.value = true
  await run(async () => {
    await api.post('/tickets', { ...form })
    Object.assign(form, { title: '', description: '', priority: 'normale',
                          equipment_id: '', establishment_id: '' })
  })
  saving.value = false
}

const assign = (t) =>
  run(() => api.patch(`/tickets/${t._id}/assign`, { technician_id: Number(drafts[t._id].tech) }))

const setStatus = (t, status) =>
  run(async () => {
    await api.patch(`/tickets/${t._id}/status`, {
      status,
      comment: drafts[t._id].comment || null,
    })
    drafts[t._id].comment = ''
  })

const addAction = (t) =>
  run(async () => {
    await api.post(`/tickets/${t._id}/interventions`, { action: drafts[t._id].action })
    drafts[t._id].action = ''
  })

const closeTicket = (t) => run(() => api.post(`/tickets/${t._id}/close`))

async function loadHistory() {
  if (!histId.value) return
  try {
    history.value = (await api.get(`/establishments/${histId.value}/history`)).data
  } catch (e) {
    error.value = msg(e)
  }
}

const canWork = computed(() => ['admin', 'technicien'].includes(role.value))

onMounted(load)
</script>

<template>
  <div v-if="auth.user">
    <PageHeader
      eyebrow="Service après-vente"
      title="Tickets SAV"
      text="Déclarez une panne, suivez son traitement et consultez l'historique des interventions."
    >
      <template #actions>
        <select v-model="filter" class="input !w-auto" @change="load">
          <option value="">Tous les statuts</option>
          <option v-for="s in ['ouvert','affecte','en_cours','resolu','clos']" :key="s" :value="s">
            {{ s }}
          </option>
        </select>
      </template>
    </PageHeader>

    <p v-if="error" class="alert-error">{{ error }}</p>

    <!-- Création (client, admin) -->
    <form v-if="['client','admin'].includes(role)" class="card mb-6 p-6" @submit.prevent="createTicket">
      <h2 class="mb-4 text-lg font-semibold text-slate-800">Déclarer une panne</h2>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <label class="label">Titre</label>
          <input v-model="form.title" placeholder="Ex. : écran noir au démarrage" required class="input" />
        </div>
        <div>
          <label class="label">Priorité</label>
          <select v-model="form.priority" class="input">
            <option v-for="p in ['basse','normale','haute','critique']" :key="p" :value="p">{{ p }}</option>
          </select>
        </div>
        <div>
          <label class="label">Équipement</label>
          <select v-model="form.equipment_id" required class="input">
            <option value="" disabled>Choisir un équipement</option>
            <option v-for="e in equipments" :key="e._id" :value="e._id">
              {{ e.name }}<template v-if="e.serial_number"> ({{ e.serial_number }})</template>
            </option>
          </select>
        </div>
        <div>
          <label class="label">Établissement</label>
          <select v-model="form.establishment_id" required class="input">
            <option value="" disabled>Choisir un établissement</option>
            <option v-for="s in establishments" :key="s._id" :value="s._id">{{ s.name }}</option>
          </select>
        </div>
        <div class="md:col-span-2">
          <label class="label">Description</label>
          <textarea v-model="form.description" placeholder="Décrivez la panne" required rows="2" class="input"></textarea>
        </div>
      </div>
      <button :disabled="saving" class="btn-primary mt-4">
        {{ saving ? 'Envoi...' : 'Créer le ticket' }}
      </button>
    </form>

    <!-- Liste -->
    <div v-if="!tickets.length" class="card p-12 text-center">
      <p class="text-lg font-medium text-slate-700">Aucun ticket</p>
      <p class="mt-1 text-sm text-slate-500">Les tickets apparaîtront ici.</p>
    </div>

    <div v-for="t in tickets" :key="t._id" class="card mb-3 overflow-hidden transition hover:shadow-md">
      <div class="flex cursor-pointer items-center justify-between gap-4 p-4"
           @click="open = open === t._id ? null : t._id">
        <div class="min-w-0">
          <p class="truncate font-semibold text-slate-800">{{ t.title }}</p>
          <p class="text-sm text-slate-500">
            {{ t.equipment_name }} · {{ t.establishment_name }} · priorité {{ t.priority }}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-3">
          <span v-if="t.assigned_email" class="hidden text-xs text-slate-500 md:inline">→ {{ t.assigned_email }}</span>
          <span class="chip" :class="statusColor[t.status]">{{ t.status }}</span>
        </div>
      </div>

      <div v-if="open === t._id && drafts[t._id]" class="space-y-4 border-t border-slate-100 bg-slate-50/50 p-4 text-sm">
        <p class="text-slate-700">{{ t.description }}</p>
        <p class="text-slate-500">Créé par {{ t.created_by_email }} le {{ fmt(t.created_at) }}</p>

        <!-- Affectation (admin) -->
        <div v-if="role === 'admin' && t.status !== 'clos'" class="flex flex-wrap gap-2">
          <select v-model="drafts[t._id].tech" class="input !w-auto">
            <option value="" disabled>Technicien</option>
            <option v-for="u in technicians" :key="u.id" :value="u.id">{{ u.email }}</option>
          </select>
          <button :disabled="!drafts[t._id].tech" class="btn-primary" @click="assign(t)">Affecter</button>
        </div>

        <!-- Traitement (technicien, admin) -->
        <div v-if="canWork && t.status !== 'clos' && t.status !== 'ouvert'" class="space-y-2">
          <div class="flex flex-wrap gap-2">
            <button v-if="t.status === 'affecte'" class="btn-primary" @click="setStatus(t, 'en_cours')">
              Démarrer
            </button>
            <button v-if="t.status === 'resolu'" class="btn-warn" @click="setStatus(t, 'en_cours')">
              Rouvrir
            </button>
            <button v-if="t.status === 'resolu'" class="btn-primary" @click="closeTicket(t)">
              Clôturer
            </button>
          </div>
          <div v-if="t.status === 'en_cours'" class="flex flex-wrap gap-2">
            <input v-model="drafts[t._id].action" placeholder="Action effectuée" class="input flex-1" />
            <button :disabled="!drafts[t._id].action" class="btn-primary" @click="addAction(t)">Ajouter</button>
          </div>
          <div v-if="t.status === 'en_cours'" class="flex flex-wrap gap-2">
            <input v-model="drafts[t._id].comment" placeholder="Commentaire de résolution (facultatif)" class="input flex-1" />
            <button class="btn-success" @click="setStatus(t, 'resolu')">Marquer résolu</button>
          </div>
        </div>

        <!-- Historique du ticket -->
        <div>
          <p class="mb-2 font-semibold text-slate-800">Interventions</p>
          <ul class="space-y-2 border-l-2 border-blue-200 pl-4">
            <li v-for="(i, k) in t.interventions" :key="k">
              <span class="text-slate-500">{{ fmt(i.date) }}</span>
              · <strong class="text-slate-800">{{ i.author_email }}</strong> : {{ i.action }}
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Historique par établissement (admin, technicien) -->
    <div v-if="canWork" class="card mt-8 p-6">
      <h2 class="mb-4 text-lg font-semibold text-slate-800">Historique par établissement</h2>
      <div class="flex flex-wrap gap-2">
        <select v-model="histId" class="input !w-auto min-w-64">
          <option value="" disabled>Choisir un établissement</option>
          <option v-for="s in establishments" :key="s._id" :value="s._id">{{ s.name }}</option>
        </select>
        <button class="btn-primary" @click="loadHistory">Afficher</button>
      </div>
      <div v-if="history" class="mt-4 text-sm">
        <p class="mb-3">
          <strong class="text-slate-800">{{ history.establishment }}</strong> :
          <span class="chip bg-blue-50 text-blue-700">{{ history.tickets_total }} ticket(s)</span>
          <span class="chip ml-1 bg-slate-100 text-slate-600">{{ history.tickets_clos }} clos</span>
        </p>
        <ul class="max-h-72 space-y-2 overflow-y-auto border-l-2 border-blue-200 pl-4">
          <li v-for="(ev, k) in history.events" :key="k">
            <span class="text-slate-500">{{ fmt(ev.date) }}</span>
            · {{ ev.ticket }} ({{ ev.equipment }}) · {{ ev.by }} : {{ ev.action }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
