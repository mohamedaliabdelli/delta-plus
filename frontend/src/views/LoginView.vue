<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api'
import { setToken, auth } from '../auth'

const router = useRouter()
const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const body = new URLSearchParams({
      username: email.value.trim().toLowerCase(),
      password: password.value,
    })
    const { data } = await api.post('/login', body)
    setToken(data.access_token)
    router.push(auth.user?.role === 'client' ? '/shop' : '/')
  } catch (e) {
    error.value = e.response?.data?.detail || 'Serveur injoignable'
  } finally {
    loading.value = false
  }
}

const stats = [
  { value: '250', label: 'références de matériel médical' },
  { value: 'SAV', label: 'tickets et interventions suivis' },
  { value: '30 s', label: 'rafraîchissement du monitoring' },
]
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white">
    <!-- En-tête -->
    <header class="border-b border-slate-200">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div class="text-lg font-semibold text-[#0b2a5b]">
          Delta Plus <span class="font-normal text-blue-700">Médical Scientifique</span>
        </div>
        <span class="text-sm text-slate-500">Tunis</span>
      </div>
      <div class="h-1 bg-[#0b2a5b]"></div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <h1 class="mb-6 text-2xl font-semibold text-[#0b2a5b]">Connexion à votre espace</h1>

      <div class="grid gap-8 md:grid-cols-5">
        <!-- Formulaire -->
        <form class="card space-y-4 p-6 md:col-span-3" @submit.prevent="submit">
          <div>
            <label class="label">Adresse e-mail</label>
            <input v-model="email" type="email" placeholder="nom@exemple.tn" required class="input" />
          </div>
          <div>
            <label class="label">Mot de passe</label>
            <input v-model="password" type="password" placeholder="Votre mot de passe" required class="input" />
          </div>
          <p v-if="error" class="alert-error !mb-0">{{ error }}</p>
          <button :disabled="loading" class="btn-primary w-full">
            {{ loading ? 'Connexion...' : 'Se connecter' }}
          </button>
        </form>

        <!-- Colonne information -->
        <aside class="space-y-5 md:col-span-2">
          <div class="rounded-md border border-slate-300 bg-slate-50 p-5">
            <h2 class="mb-1 font-semibold text-[#0b2a5b]">Nouveau client ?</h2>
            <p class="mb-3 text-sm text-slate-600">
              Créez votre compte gratuitement pour commander du matériel médical et suivre vos demandes de SAV.
            </p>
            <router-link to="/signup" class="btn-primary">Créer un compte</router-link>
          </div>

          <ul class="divide-y divide-slate-200 rounded-md border border-slate-300">
            <li v-for="s in stats" :key="s.label" class="flex items-center gap-4 px-4 py-3">
              <span class="w-16 text-xl font-semibold text-blue-800">{{ s.value }}</span>
              <span class="text-sm text-slate-600">{{ s.label }}</span>
            </li>
          </ul>
        </aside>
      </div>
    </main>

    <footer class="border-t border-slate-200 py-3 text-center text-xs text-slate-500">
      Delta Plus Médical Scientifique · Tunis
    </footer>
  </div>
</template>