<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import api from '../api'
import { auth } from '../auth'
import PageHeader from '../components/PageHeader.vue'
import { cart, addToCart, setQty, removeFromCart, cartCount, cartTotal } from '../cart'

const PAGE_SIZE = 20
const products = ref([])
const search = ref('')
const category = ref('')
const sort = ref('reference')
const visible = ref(PAGE_SIZE)
const sentinel = ref(null)
const error = ref('')
const loading = ref(true)
const showLogin = ref(false)
let observer = null

const guest = computed(() => !auth.user)

const ICONS = {
  'Consommables & Injections': {
    fg: 'text-blue-700',
    paths: ['m18 2 4 4', 'm17 7 3-3', 'M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5',
            'm9 11 4 4', 'm5 19-3 3', 'm14 4 6 6'],
  },
  'Stérilisation & Pansements': {
    fg: 'text-emerald-700',
    paths: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
            'm9 12 2 2 4-4'],
  },
  'Diagnostic & Monitoring': {
    fg: 'text-violet-700',
    paths: ['M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2'],
  },
  Laboratoire: {
    fg: 'text-amber-700',
    paths: ['M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2',
            'M8.5 2h7', 'M7 16h10'],
  },
  'Mobilier hospitalier & Réanimation': {
    fg: 'text-rose-700',
    paths: ['M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8', 'M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4',
            'M12 4v6', 'M2 18h20'],
  },
}
const DEFAULT_ICON = {
  fg: 'text-slate-500',
  paths: ['M21 8 12 3 3 8v8l9 5 9-5z', 'm3 8 9 5 9-5', 'M12 13v8'],
}
const icon = (c) => ICONS[c] || DEFAULT_ICON

const categories = computed(() => {
  const counts = {}
  products.value.forEach((p) => {
    if (p.categorie) counts[p.categorie] = (counts[p.categorie] || 0) + 1
  })
  return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0], 'fr'))
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return products.value.filter((p) => {
    if (category.value && p.categorie !== category.value) return false
    if (!q) return true
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.reference || '').toLowerCase().includes(q)
    )
  })
})

const sorted = computed(() => {
  const list = [...filtered.value]
  if (sort.value === 'price_asc') list.sort((a, b) => a.prix_tnd - b.prix_tnd)
  else if (sort.value === 'price_desc') list.sort((a, b) => b.prix_tnd - a.prix_tnd)
  else if (sort.value === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  return list
})

const pageItems = computed(() => sorted.value.slice(0, visible.value))
const hasMore = computed(() => visible.value < sorted.value.length)

watch([search, category, sort], () => {
  visible.value = PAGE_SIZE
})

function more() {
  if (hasMore.value) visible.value += PAGE_SIZE
}

watch(sentinel, (el) => {
  observer?.disconnect()
  if (!el) return
  observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) more()
    },
    { rootMargin: '300px' },
  )
  observer.observe(el)
})

onBeforeUnmount(() => observer?.disconnect())

function fmtPrice(v) {
  return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

const qty = (id) => cart.items.find((i) => i.id === id)?.quantity || 0

function minus(p) {
  const q = qty(p.id)
  if (q <= 1) removeFromCart(p.id)
  else setQty(p.id, q - 1)
}

function add(p) {
  if (guest.value) {
    showLogin.value = true
    return
  }
  addToCart(p, 1)
}

function onCard() {
  if (guest.value) showLogin.value = true
}

function stockInfo(p) {
  if (p.stock <= 0) return { label: 'Rupture de stock', cls: 'text-red-700', dot: 'bg-red-600' }
  if (p.stock <= 10) return { label: 'Plus que ' + p.stock, cls: 'text-amber-700', dot: 'bg-amber-500' }
  return { label: 'En stock', cls: 'text-emerald-700', dot: 'bg-emerald-600' }
}

onMounted(async () => {
  try {
    const url = guest.value ? '/catalog' : '/shop/products'
    products.value = (await api.get(url)).data
  } catch {
    error.value = 'Impossible de charger la boutique'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div>
    <!-- En-tête visiteur -->
    <header v-if="guest" class="border-b border-slate-200">
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div class="text-lg font-semibold text-[#0b2a5b]">
          Delta Plus <span class="font-normal text-blue-700">Médical Scientifique</span>
        </div>
        <div class="flex items-center gap-2">
          <router-link to="/login" class="btn-ghost btn-sm">Se connecter</router-link>
          <router-link to="/signup" class="btn-primary btn-sm">Créer un compte</router-link>
        </div>
      </div>
      <div class="h-1 bg-[#0b2a5b]"></div>
    </header>

    <div :class="guest ? 'mx-auto max-w-7xl px-4 py-5' : ''">
      <PageHeader
        eyebrow="Delta Plus Médical Scientifique"
        :title="guest ? 'Catalogue' : 'Boutique'"
        :text="(products.length || '...') + ' références de matériel médical.' + (guest ? ' Connectez-vous pour commander.' : ' Paiement par carte simulé.')"
      />

      <p v-if="error" class="alert-error">{{ error }}</p>

      <div class="flex flex-col gap-5 lg:flex-row">
        <!-- Colonne catégories (bureau) -->
        <aside class="hidden w-60 shrink-0 lg:block">
          <h2 class="label">Catégories</h2>
          <ul class="card divide-y divide-slate-200 text-sm">
            <li>
              <button class="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50"
                      :class="!category ? 'font-semibold text-blue-800' : 'text-slate-700'"
                      @click="category = ''">
                <span>Tout</span><span class="text-xs text-slate-500">{{ products.length }}</span>
              </button>
            </li>
            <li v-for="[c, n] in categories" :key="c">
              <button class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50"
                      :class="category === c ? 'font-semibold text-blue-800' : 'text-slate-700'"
                      @click="category = category === c ? '' : c">
                <span>{{ c }}</span><span class="text-xs text-slate-500">{{ n }}</span>
              </button>
            </li>
          </ul>
        </aside>

        <div class="min-w-0 flex-1">
          <!-- Barre d'outils -->
          <div class="mb-4 flex flex-wrap items-center gap-2">
            <input v-model="search" class="input min-w-48 flex-1" placeholder="Rechercher un article ou une référence" />
            <select v-model="category" class="input w-auto lg:hidden">
              <option value="">Toutes catégories</option>
              <option v-for="[c, n] in categories" :key="c" :value="c">{{ c }} ({{ n }})</option>
            </select>
            <select v-model="sort" class="input w-auto">
              <option value="reference">Tri : référence</option>
              <option value="name">Tri : nom (A à Z)</option>
              <option value="price_asc">Tri : prix croissant</option>
              <option value="price_desc">Tri : prix décroissant</option>
            </select>
          </div>

          <!-- Chargement -->
          <div v-if="loading" class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            <div v-for="n in 8" :key="n" class="h-60 animate-pulse rounded-md bg-slate-100"></div>
          </div>

          <!-- Produits -->
          <div v-else class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            <article v-for="p in pageItems" :key="p.id"
                     class="flex flex-col rounded-md border border-slate-300 bg-white hover:border-blue-700"
                     :class="guest ? 'cursor-pointer' : ''"
                     @click="onCard">
              <div class="flex h-24 items-center justify-center border-b border-slate-200 bg-slate-50">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                     stroke-linecap="round" stroke-linejoin="round"
                     class="h-10 w-10" :class="icon(p.categorie).fg">
                  <path v-for="d in icon(p.categorie).paths" :key="d" :d="d" />
                </svg>
              </div>

              <div class="flex flex-1 flex-col p-3">
                <p class="font-mono text-[11px] text-slate-500">{{ p.reference }}</p>
                <h3 class="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-slate-800">
                  {{ p.name }}
                </h3>
                <p class="mt-0.5 text-xs text-slate-500">{{ p.conditionnement }}</p>

                <p class="mt-2 text-base font-semibold text-[#0b2a5b]">
                  {{ fmtPrice(p.prix_tnd) }} <span class="text-xs font-medium">TND</span>
                </p>
                <p class="mt-0.5 flex items-center gap-1.5 text-xs" :class="stockInfo(p).cls">
                  <span class="h-1.5 w-1.5 rounded-full" :class="stockInfo(p).dot"></span>
                  {{ stockInfo(p).label }}
                </p>

                <div class="mt-3">
                  <div v-if="qty(p.id)" class="flex items-center justify-between rounded-md border border-blue-700">
                    <button class="h-8 w-9 text-base font-semibold text-blue-800 hover:bg-blue-50" @click="minus(p)">−</button>
                    <span class="text-sm font-semibold text-blue-900">{{ qty(p.id) }}</span>
                    <button :disabled="qty(p.id) >= p.stock"
                            class="h-8 w-9 text-base font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-30"
                            @click="add(p)">+</button>
                  </div>
                  <button v-else :disabled="p.stock <= 0" class="btn-primary w-full"
                          @click="add(p)">
                    Ajouter
                  </button>
                </div>
              </div>
            </article>
          </div>

          <div v-if="!loading && !pageItems.length" class="card p-10 text-center">
            <p class="font-medium text-slate-700">Aucun article trouvé</p>
            <p class="mt-1 text-sm text-slate-500">Essayez un autre mot-clé ou une autre catégorie.</p>
          </div>

          <!-- Défilement continu -->
          <div v-if="!loading && sorted.length"
               class="mt-5 border-t border-slate-200 pt-3 text-center text-sm text-slate-500">
            {{ pageItems.length }} sur {{ sorted.length }} article(s)
            <div v-if="hasMore" ref="sentinel" class="mt-3">
              <button class="btn-ghost" @click="more">Afficher plus</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Fenêtre visiteur -->
    <div v-if="showLogin"
         class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
         @click.self="showLogin = false">
      <div class="w-full max-w-sm rounded-md border border-slate-300 bg-white p-6">
        <h2 class="text-lg font-semibold text-[#0b2a5b]">Connexion requise</h2>
        <p class="mt-1 text-sm text-slate-600">
          Connectez-vous ou créez un compte gratuit pour commander ce matériel.
        </p>
        <div class="mt-5 flex flex-col gap-2">
          <router-link to="/login" class="btn-primary w-full">Se connecter</router-link>
          <router-link to="/signup" class="btn-ghost w-full">Créer un compte</router-link>
          <button class="mt-1 text-sm text-slate-500 hover:text-slate-800" @click="showLogin = false">
            Continuer à parcourir
          </button>
        </div>
      </div>
    </div>

    <!-- Récapitulatif panier -->
    <router-link v-if="cartCount && !guest" to="/cart"
                 class="fixed bottom-4 right-4 z-20 flex items-center gap-3 rounded-md bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-blue-900">
      <span class="min-w-5 rounded bg-white px-1.5 text-center text-xs font-bold text-blue-900">{{ cartCount }}</span>
      Voir le panier · {{ fmtPrice(cartTotal) }} TND
    </router-link>
  </div>
</template>