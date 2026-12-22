<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../api'
import { auth } from '../auth'
import PageHeader from '../components/PageHeader.vue'

const orders = ref([])
const filter = ref('')
const open = ref(null)
const error = ref('')

const isAdmin = computed(() => auth.user?.role === 'admin')

const color = {
  payee: 'bg-blue-50 text-blue-700',
  expediee: 'bg-amber-50 text-amber-700',
  livree: 'bg-emerald-50 text-emerald-700',
  annulee: 'bg-slate-100 text-slate-600',
}

function fmt(d) {
  if (!d) return '-'
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(d) ? d : d + 'Z').toLocaleString('fr-FR')
}

function fmtPrice(v) {
  return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
}

function msg(e) {
  const d = e.response?.data?.detail
  return d ? (typeof d === 'string' ? d : JSON.stringify(d)) : 'Serveur injoignable'
}

async function load() {
  try {
    const params = filter.value ? { status: filter.value } : {}
    orders.value = (await api.get('/orders', { params })).data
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

const setStatus = (o, status) => run(() => api.patch(`/orders/${o._id}/status`, { status }))
const cancel = (o) => {
  if (!confirm('Annuler cette commande ? Le paiement sera remboursé (simulation).')) return
  return run(() => api.post(`/orders/${o._id}/cancel`))
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function printTicket(o) {
  const rows = o.lines
    .map(
      (l) => `<tr>
        <td>${esc(l.name)}<br><small>${esc(l.reference)}</small></td>
        <td class="r">${esc(fmtPrice(l.unit_price))}</td>
        <td class="r">${esc(l.quantity)}</td>
        <td class="r">${esc(fmtPrice(l.line_total))}</td>
      </tr>`,
    )
    .join('')

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Ticket ${esc(o.number)}</title>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #111; max-width: 380px; margin: 0 auto; padding: 16px; }
  h1 { font-size: 16px; margin: 0; color: #0b2a5b; }
  .sub { color: #555; margin: 2px 0 10px; }
  hr { border: 0; border-top: 1px dashed #999; margin: 10px 0; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; border-bottom: 1px solid #333; padding: 4px 0; }
  td { padding: 5px 0; vertical-align: top; border-bottom: 1px solid #eee; }
  .r { text-align: right; }
  small { color: #666; }
  .total { font-size: 14px; font-weight: bold; text-align: right; margin-top: 8px; }
  .foot { text-align: center; color: #666; margin-top: 14px; }
</style></head><body>
  <h1>Delta Plus Médical Scientifique</h1>
  <p class="sub">Tunis · Ticket de commande</p>
  <p><strong>Commande :</strong> ${esc(o.number)}<br>
     <strong>Date :</strong> ${esc(fmt(o.created_at))}<br>
     <strong>Client :</strong> ${esc(o.customer_email)}<br>
     <strong>Statut :</strong> ${esc(o.status)}</p>
  <hr>
  <table>
    <thead><tr><th>Article</th><th class="r">Prix</th><th class="r">Qté</th><th class="r">Total</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="total">TOTAL : ${esc(fmtPrice(o.total_tnd))} TND</p>
  <hr>
  <p><strong>Livraison :</strong> ${esc(o.address)}, ${esc(o.city)}${o.phone ? ' · ' + esc(o.phone) : ''}</p>
  <p><strong>Paiement :</strong> carte •••• ${esc(o.payment?.card_last4)} · ${esc(o.payment?.status)}<br>
     Transaction : ${esc(o.payment?.transaction_id)}</p>
  <p class="foot">Paiement simulé (projet PFA). Merci pour votre confiance.</p>
</body></html>`

  const w = window.open('', '_blank', 'width=460,height=700')
  if (!w) {
    error.value = "La fenêtre d'impression a été bloquée par le navigateur"
    return
  }
  w.document.open()
  w.document.write(html)
  w.document.close()
  w.focus()
  setTimeout(() => w.print(), 300)
}

onMounted(load)
</script>

<template>
  <div v-if="auth.user">
    <PageHeader
      :eyebrow="isAdmin ? 'Administration' : 'Votre espace'"
      :title="isAdmin ? 'Commandes' : 'Mes commandes'"
      :text="isAdmin ? 'Expédiez et suivez les commandes des clients.' : 'Suivez vos achats et leur livraison.'"
    >
      <template #actions>
        <select v-model="filter" class="input !w-auto" @change="load">
          <option value="">Tous les statuts</option>
          <option v-for="s in ['payee', 'expediee', 'livree', 'annulee']" :key="s" :value="s">{{ s }}</option>
        </select>
      </template>
    </PageHeader>

    <p v-if="error" class="alert-error">{{ error }}</p>

    <div v-if="!orders.length" class="card p-10 text-center">
      <p class="font-medium text-slate-700">Aucune commande</p>
      <router-link v-if="!isAdmin" to="/shop" class="btn-primary mt-4">Découvrir la boutique</router-link>
    </div>

    <div v-for="o in orders" :key="o._id" class="card mb-3 overflow-hidden">
      <div class="flex cursor-pointer flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50"
           @click="open = open === o._id ? null : o._id">
        <div>
          <p class="font-semibold text-slate-800">{{ o.number }}</p>
          <p class="text-sm text-slate-500">
            {{ fmt(o.created_at) }}<span v-if="isAdmin"> · {{ o.customer_email }}</span>
          </p>
        </div>
        <div class="flex items-center gap-4">
          <span class="font-semibold text-[#0b2a5b]">{{ fmtPrice(o.total_tnd) }} TND</span>
          <span class="chip" :class="color[o.status]">{{ o.status }}</span>
        </div>
      </div>

      <div v-if="open === o._id" class="space-y-4 border-t border-slate-200 bg-slate-50 p-4 text-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="py-1">Article</th><th class="text-right">Prix</th>
                <th class="text-right">Qté</th><th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in o.lines" :key="l.equipment_id" class="border-t border-slate-200">
                <td class="py-2">
                  {{ l.name }} <span class="text-xs text-slate-500">({{ l.reference }})</span>
                </td>
                <td class="text-right">{{ fmtPrice(l.unit_price) }}</td>
                <td class="text-right">{{ l.quantity }}</td>
                <td class="text-right font-medium">{{ fmtPrice(l.line_total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p><strong class="text-slate-800">Livraison :</strong> {{ o.address }}, {{ o.city }}<span v-if="o.phone"> · {{ o.phone }}</span></p>
        <p>
          <strong class="text-slate-800">Paiement :</strong> carte •••• {{ o.payment.card_last4 }} ·
          {{ o.payment.status }} · {{ o.payment.transaction_id }}
        </p>

        <div class="flex flex-wrap gap-2">
          <button class="btn-ghost" @click="printTicket(o)">Imprimer le ticket</button>
          <button v-if="isAdmin && o.status === 'payee'" class="btn-warn" @click="setStatus(o, 'expediee')">
            Marquer expédiée
          </button>
          <button v-if="isAdmin && o.status === 'expediee'" class="btn-success" @click="setStatus(o, 'livree')">
            Marquer livrée
          </button>
          <button v-if="o.status === 'payee'" class="btn-danger" @click="cancel(o)">
            Annuler la commande
          </button>
        </div>

        <div>
          <p class="mb-2 font-semibold text-slate-800">Historique</p>
          <ul class="space-y-2 border-l-2 border-blue-300 pl-4">
            <li v-for="(ev, k) in o.events" :key="k">
              <span class="text-slate-500">{{ fmt(ev.date) }}</span>
              · <strong class="text-slate-800">{{ ev.author_email }}</strong> : {{ ev.action }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>