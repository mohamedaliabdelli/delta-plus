<script setup>
import { useRouter } from 'vue-router'
import { auth, logout } from '../auth'
import { cartCount, clearCart } from '../cart'

const router = useRouter()

function out() {
  clearCart()
  logout()
  router.push('/login')
}

const isStaff = () => ['admin', 'technicien'].includes(auth.user.role)
const isClient = () => auth.user.role === 'client'
const seesOrders = () => ['client', 'admin'].includes(auth.user.role)

const link = 'flex shrink-0 items-center gap-1.5 rounded px-3 py-1.5 text-sm text-blue-100 hover:bg-white/10 hover:text-white'
const active = 'bg-white/15 text-white'
</script>

<template>
  <header class="sticky top-0 z-30 w-full border-b border-blue-950 bg-[#0b2a5b] text-white">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
      <router-link to="/" class="mr-2 text-base font-semibold tracking-tight">
        Delta Plus <span class="font-normal text-blue-200">Médical</span>
      </router-link>

      <nav class="order-last flex w-full gap-1 overflow-x-auto md:order-none md:w-auto md:flex-1">
        <router-link v-if="isClient()" to="/shop" :class="link" :active-class="active">Boutique</router-link>
        <router-link v-if="seesOrders()" to="/orders" :class="link" :active-class="active">
          {{ auth.user.role === 'admin' ? 'Commandes' : 'Mes commandes' }}
        </router-link>
        <router-link v-if="!isClient()" to="/" :class="link" active-class="" :exact-active-class="active">Accueil</router-link>
        <router-link v-if="isStaff()" to="/equipments" :class="link" :active-class="active">Matériel</router-link>
        <router-link to="/tickets" :class="link" :active-class="active">Tickets SAV</router-link>
        <router-link v-if="isStaff()" to="/monitoring" :class="link" :active-class="active">Monitoring</router-link>
      </nav>

      <div class="ml-auto flex items-center gap-3 text-sm">
        <router-link v-if="isClient()" to="/cart" :class="link" :active-class="active">
          Panier
          <span class="min-w-5 rounded bg-white px-1.5 text-center text-xs font-bold text-blue-900">{{ cartCount }}</span>
        </router-link>
        <span class="hidden text-blue-100 lg:inline">{{ auth.user.email }}</span>
        <span class="rounded border border-white/30 px-1.5 py-0.5 text-xs uppercase">{{ auth.user.role }}</span>
        <button class="rounded bg-white px-3 py-1 text-sm font-semibold text-blue-900 hover:bg-slate-100" @click="out">
          Déconnexion
        </button>
      </div>
    </div>
  </header>
</template>