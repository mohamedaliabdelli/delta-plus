<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import api from '../api'
import PageHeader from '../components/PageHeader.vue'

const PAGE_SIZE = 25
const items = ref([])
const alerts = ref({ stock_bas: [], peremption_proche: [] })
const error = ref('')
const saving = ref(false)
const showForm = ref(false)

const search = ref('')
const category = ref('')
const lowOnly = ref(false)
const page = ref(1)

const empty = () => ({
  name: '', reference: '', serial_number: '', lot: '',
  categorie: '', conditionnement: '', prix_tnd: '',
  quantity: 1, min_stock: 1, expiry_date: '',
})
const form = reactive(empty())

const categories = computed(() =>
  [...new Set(items.value.map((e) => e.categorie).filter(Boolean))].sort(),
)

function isLow(e) {
  return e.quantity <= e.min_stock
}

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return items.value.filter((e) => {
    if (category.value && e.categorie !== category.value) return false
    if (lowOnly.value && !isLow(e)) return false
    if (!q) return true
    return (
      (e.name || '').toLowerCase().includes(q) ||
      (e.reference || '').toLowerCase().includes(q) ||
      (e.serial_number || '').toLowerCase().includes(q)
    )
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))
const pageItems = computed(() =>
  filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)
const from = computed(() => (filtered.value.length ? (page.value - 1) * PAGE_SIZE + 1 : 0))
const to = computed(() => Math.min(page.value * PAGE_SIZE, filtered.value.length))

watch([search, category, lowOnly], () => {
  page.value = 1
})

function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString('fr-FR') : '-'
}

function fmtPrice(v) {
  if (v === null || v === undefined) return '-'
  return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

function resetFilters() {
  search.value = ''
  category.value = ''
  lowOnly.value = false
}

async function load() {
  try {
    const [a, b] = await Promise.all([api.get('/equipments'), api.get('/equipments/alerts')])
    items.value = [...a.data].sort((x, y) =>
      (x.reference || '~').localeCompare(y.reference || '~'),
    )
    alerts.value = b.data
    error.value = ''
  } catch {
    error.value = 'Impossible de charger le matériel'
  }
}

async function add() {
  error.value = ''
  saving.value = true
  try {
    await api.post('/equipments', {
      name: form.name,
      reference: form.reference || null,
      serial_number: form.serial_number || null,
      lot: form.lot || null,
      categorie: form.categorie || null,
      conditionnement: form.conditionnement || null,
      prix_tnd: form.prix_tnd !== '' ? Number(form.prix_tnd) : null,
      quantity: Number(form.quantity),
      min_stock: Number(form.min_stock),
      expiry_date: form.expiry_date ? form.expiry_date + 'T00:00:00' : null,
    })
    Object.assign(form, empty())
    showForm.value = false
    await load()
  } catch (e) {
    error.value = e.response?.data?.detail
      ? JSON.stringify(e.response.data.detail)
      : "Erreur lors de l'ajout"
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader
      eyebrow="Stock"
      title="Matériel médical"
      :text="`${items.length} articles référencés, avec alertes de stock et de péremption.`"
    >
      <template #actions>
        <button class="btn-light" @click="showForm = !showForm">
          {{ showForm ? 'Fermer le formulaire' : '+ Ajouter un équipement' }}
        </button>
      </template>
    </PageHeader>

    <p v-if="error" class="alert-error">{{ error }}</p>

    <!-- Alertes -->
    <div class="mb-6 grid gap-4 md:grid-cols-2">
      <div class="card p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="chip bg-orange-50 text-orange-700">Stock bas</span>
            <p class="mt-3 text-4xl font-bold text-orange-600">{{ alerts.stock_bas.length }}</p>
          </div>
          <button class="btn-ghost btn-sm" @click="lowOnly = !lowOnly">
            {{ lowOnly ? 'Tout afficher' : 'Voir dans le tableau' }}
          </button>
        </div>
        <p class="mt-2 text-sm text-slate-500">
          Quantité inférieure ou égale au stock minimum.
        </p>
      </div>

      <div class="card p-5">
        <span class="chip bg-red-50 text-red-700">Péremption proche</span>
        <p class="mt-3 text-4xl font-bold text-red-600">{{ alerts.peremption_proche.length }}</p>
        <p v-if="!alerts.peremption_proche.length" class="mt-2 text-sm text-slate-500">Aucune alerte</p>
        <ul class="mt-2 max-h-16 overflow-y-auto text-sm text-slate-600">
          <li v-for="e in alerts.peremption_proche" :key="e._id">
            {{ e.name }} : expire le {{ fmtDate(e.expiry_date) }}
          </li>
        </ul>
      </div>
    </div>

    <!-- Formulaire d'ajout -->
    <form v-if="showForm" class="card mb-6 p-6" @submit.prevent="add">
      <h2 class="mb-4 text-lg font-semibold text-slate-800">Ajouter un équipement</h2>
      <div class="grid gap-4 md:grid-cols-4">
        <div class="md:col-span-2">
          <label class="label">Nom</label>
          <input v-model="form.name" required class="input" />
        </div>
        <div>
          <label class="label">Référence</label>
          <input v-model="form.reference" class="input" />
        </div>
        <div>
          <label class="label">N° de série</label>
          <input v-model="form.serial_number" class="input" />
        </div>
        <div>
          <label class="label">Catégorie</label>
          <input v-model="form.categorie" list="cats" class="input" />
          <datalist id="cats">
            <option v-for="c in categories" :key="c" :value="c" />
          </datalist>
        </div>
        <div>
          <label class="label">Conditionnement</label>
          <input v-model="form.conditionnement" class="input" />
        </div>
        <div>
          <label class="label">Prix (TND)</label>
          <input v-model="form.prix_tnd" type="number" min="0" step="0.001" class="input" />
        </div>
        <div>
          <label class="label">Lot</label>
          <input v-model="form.lot" class="input" />
        </div>
        <div>
          <label class="label">Quantité</label>
          <input v-model="form.quantity" type="number" min="0" class="input" />
        </div>
        <div>
          <label class="label">Stock minimum</label>
          <input v-model="form.min_stock" type="number" min="0" class="input" />
        </div>
        <div>
          <label class="label">Péremption</label>
          <input v-model="form.expiry_date" type="date" class="input" />
        </div>
        <div class="flex items-end">
          <button :disabled="saving" class="btn-primary w-full">
            {{ saving ? 'Ajout...' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </form>

    <!-- Filtres -->
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <input v-model="search" placeholder="Rechercher (nom, référence)..." class="input max-w-sm" />
      <select v-model="category" class="input !w-auto">
        <option value="">Toutes les catégories</option>
        <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
      </select>
      <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
        <input v-model="lowOnly" type="checkbox" class="h-4 w-4 rounded border-slate-300" />
        Stock bas uniquement
      </label>
      <button class="btn-ghost btn-sm" @click="resetFilters">Réinitialiser</button>
    </div>

    <!-- Tableau -->
    <div class="card overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th class="p-3">Référence</th>
            <th class="p-3">Désignation</th>
            <th class="p-3">Catégorie</th>
            <th class="p-3">Conditionnement</th>
            <th class="p-3 text-right">Qté</th>
            <th class="p-3 text-right">Min</th>
            <th class="p-3 text-right">Prix (TND)</th>
            <th class="p-3">Péremption</th>
            <th class="p-3">Statut</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="e in pageItems"
            :key="e._id"
            class="border-t border-slate-100 transition hover:bg-slate-50"
            :class="isLow(e) ? 'bg-red-50/60' : ''"
          >
            <td class="whitespace-nowrap p-3 font-mono text-xs text-slate-500">{{ e.reference || '-' }}</td>
            <td class="p-3 font-medium text-slate-800">{{ e.name }}</td>
            <td class="p-3">
              <span v-if="e.categorie" class="chip bg-blue-50 text-blue-700">{{ e.categorie }}</span>
              <span v-else>-</span>
            </td>
            <td class="p-3 text-slate-500">{{ e.conditionnement || '-' }}</td>
            <td class="p-3 text-right font-semibold" :class="isLow(e) ? 'text-red-600' : 'text-slate-800'">
              {{ e.quantity }}
            </td>
            <td class="p-3 text-right text-slate-500">{{ e.min_stock }}</td>
            <td class="whitespace-nowrap p-3 text-right">{{ fmtPrice(e.prix_tnd) }}</td>
            <td class="p-3">{{ fmtDate(e.expiry_date) }}</td>
            <td class="p-3">
              <span class="chip bg-emerald-50 text-emerald-700">{{ e.statut }}</span>
            </td>
          </tr>
          <tr v-if="!pageItems.length">
            <td colspan="9" class="p-8 text-center text-slate-500">Aucun équipement trouvé</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div class="mt-4 flex items-center justify-between text-sm">
      <span class="text-slate-500">{{ from }}–{{ to }} sur {{ filtered.length }}</span>
      <div class="flex items-center gap-2">
        <button :disabled="page <= 1" class="btn-ghost btn-sm" @click="page--">Précédent</button>
        <span class="px-2 text-slate-600">Page {{ page }} / {{ pageCount }}</span>
        <button :disabled="page >= pageCount" class="btn-ghost btn-sm" @click="page++">Suivant</button>
      </div>
    </div>
  </div>
</template>
