<script setup>
import { reactive, ref } from 'vue'
import api from '../api'
import { cart, setQty, removeFromCart, clearCart, cartTotal } from '../cart'
import PageHeader from '../components/PageHeader.vue'

const saving = ref(false)
const error = ref('')
const done = ref(null)

const empty = () => ({
  address: '', city: '', phone: '',
  number: '', holder: '', expiry: '', cvc: '',
})
const form = reactive(empty())

function fmtPrice(v) {
  return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

function formatCard() {
  form.number = form.number.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim()
}

function msg(e) {
  const d = e.response?.data?.detail
  if (!d) return 'Serveur injoignable'
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((x) => x.msg).join(' ; ')
  return JSON.stringify(d)
}

async function pay() {
  error.value = ''
  saving.value = true
  try {
    const { data } = await api.post('/orders', {
      items: cart.items.map((i) => ({ equipment_id: i.id, quantity: i.quantity })),
      address: form.address,
      city: form.city,
      phone: form.phone || null,
      card: { number: form.number, holder: form.holder, expiry: form.expiry, cvc: form.cvc },
    })
    done.value = data
    clearCart()
    Object.assign(form, empty())
  } catch (e) {
    error.value = msg(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader eyebrow="Votre commande" title="Panier" text="Vérifiez vos articles, puis réglez par carte (simulation)." />

    <!-- Confirmation -->
    <div v-if="done" class="card mx-auto max-w-xl p-8 text-center">
      <span class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</span>
      <h2 class="text-2xl font-bold text-slate-800">Paiement accepté</h2>
      <p class="mt-1 text-slate-500">Votre commande est enregistrée.</p>
      <div class="mt-5 space-y-1 rounded-xl bg-slate-50 p-4 text-sm">
        <p>Commande <strong class="text-slate-800">{{ done.number }}</strong></p>
        <p>Montant : <strong class="text-slate-800">{{ fmtPrice(done.total_tnd) }} TND</strong></p>
        <p class="text-slate-500">Carte •••• {{ done.payment.card_last4 }} · {{ done.payment.transaction_id }}</p>
      </div>
      <div class="mt-6 flex justify-center gap-3">
        <router-link to="/orders" class="btn-primary">Voir mes commandes</router-link>
        <router-link to="/shop" class="btn-ghost">Continuer mes achats</router-link>
      </div>
    </div>

    <!-- Panier vide -->
    <div v-else-if="!cart.items.length" class="card p-12 text-center">
      <p class="text-lg font-medium text-slate-700">Votre panier est vide</p>
      <p class="mb-5 mt-1 text-sm text-slate-500">Ajoutez des articles depuis la boutique.</p>
      <router-link to="/shop" class="btn-primary">Aller à la boutique</router-link>
    </div>

    <!-- Panier et paiement -->
    <div v-else class="grid gap-6 lg:grid-cols-5">
      <div class="card p-5 lg:col-span-3">
        <h2 class="mb-2 text-lg font-semibold text-slate-800">Articles ({{ cart.items.length }})</h2>
        <div v-for="i in cart.items" :key="i.id" class="flex flex-wrap items-center gap-3 border-t border-slate-100 py-4 text-sm">
          <div class="min-w-0 flex-1">
            <p class="font-medium text-slate-800">{{ i.name }}</p>
            <p class="text-xs text-slate-500">{{ i.reference }} · {{ fmtPrice(i.prix_tnd) }} TND l'unité</p>
          </div>
          <input type="number" min="1" :max="i.stock" :value="i.quantity" class="input !w-20 text-right"
                 @change="setQty(i.id, $event.target.value)" />
          <p class="w-28 text-right font-semibold text-slate-800">{{ fmtPrice(i.quantity * i.prix_tnd) }}</p>
          <button class="text-xs font-medium text-red-600 hover:underline" @click="removeFromCart(i.id)">Retirer</button>
        </div>
        <div class="mt-2 flex items-center justify-between rounded-xl bg-slate-50 p-4">
          <span class="font-medium text-slate-600">Total</span>
          <span class="text-2xl font-bold text-blue-900">{{ fmtPrice(cartTotal) }} TND</span>
        </div>
      </div>

      <form class="card space-y-6 p-5 lg:col-span-2" @submit.prevent="pay">
        <div>
          <h2 class="mb-3 text-lg font-semibold text-slate-800">Livraison</h2>
          <div class="space-y-3">
            <input v-model="form.address" placeholder="Adresse" required minlength="5" class="input" />
            <div class="grid grid-cols-2 gap-3">
              <input v-model="form.city" placeholder="Ville" required minlength="2" class="input" />
              <input v-model="form.phone" placeholder="Téléphone" class="input" />
            </div>
          </div>
        </div>

        <div>
          <h2 class="mb-2 text-lg font-semibold text-slate-800">Paiement par carte</h2>
          <p class="mb-3 rounded-xl bg-sky-50 p-3 text-xs text-sky-800">
            Simulation, aucun paiement réel. Carte acceptée : 4242 4242 4242 4242.
            Refusée : 4000 0000 0000 0002. Date : MM/AA à venir, CVC : 3 chiffres.
          </p>
          <div class="space-y-3">
            <input v-model="form.number" placeholder="Numéro de carte" required inputmode="numeric"
                   autocomplete="off" class="input font-mono" @input="formatCard" />
            <input v-model="form.holder" placeholder="Titulaire de la carte" required autocomplete="off" class="input" />
            <div class="grid grid-cols-2 gap-3">
              <input v-model="form.expiry" placeholder="MM/AA" required maxlength="5" autocomplete="off" class="input" />
              <input v-model="form.cvc" placeholder="CVC" required maxlength="4" inputmode="numeric"
                     autocomplete="off" class="input" />
            </div>
          </div>
        </div>

        <p v-if="error" class="alert-error !mb-0">{{ error }}</p>

        <button :disabled="saving" class="btn-primary w-full !py-3 text-base">
          {{ saving ? 'Paiement en cours...' : 'Payer ' + fmtPrice(cartTotal) + ' TND' }}
        </button>
      </form>
    </div>
  </div>
</template>
