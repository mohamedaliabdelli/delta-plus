<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api'
import { setToken, auth } from '../auth'

const router = useRouter()
const email = ref('')
const password = ref('')
const confirm = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'Le mot de passe doit contenir au moins 8 caractères'
    return
  }
  if (password.value !== confirm.value) {
    error.value = 'Les deux mots de passe ne correspondent pas'
    return
  }
  loading.value = true
  try {
    const mail = email.value.trim().toLowerCase()
    await api.post('/signup', { email: mail, password: password.value })
    const body = new URLSearchParams({ username: mail, password: password.value })
    const { data } = await api.post('/login', body)
    setToken(data.access_token)
    router.push(auth.user?.role === 'client' ? '/shop' : '/')
  } catch (e) {
    const d = e.response?.data?.detail
    error.value = d ? (typeof d === 'string' ? d : 'Données invalides') : 'Serveur injoignable'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white">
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
      <h1 class="mb-6 text-2xl font-semibold text-[#0b2a5b]">Créer un compte client</h1>

      <div class="grid gap-8 md:grid-cols-5">
        <form class="card space-y-4 p-6 md:col-span-3" @submit.prevent="submit">
          <div>
            <label class="label">Adresse e-mail</label>
            <input v-model="email" type="email" placeholder="nom@exemple.tn" required class="input" />
          </div>
          <div>
            <label class="label">Mot de passe (8 caractères minimum)</label>
            <input v-model="password" type="password" required minlength="8" maxlength="72" class="input" />
          </div>
          <div>
            <label class="label">Confirmer le mot de passe</label>
            <input v-model="confirm" type="password" required maxlength="72" class="input" />
          </div>
          <p v-if="error" class="alert-error !mb-0">{{ error }}</p>
          <button :disabled="loading" class="btn-primary w-full">
            {{ loading ? 'Création...' : 'Créer mon compte' }}
          </button>
        </form>

        <aside class="md:col-span-2">
          <div class="rounded-md border border-slate-300 bg-slate-50 p-5">
            <h2 class="mb-1 font-semibold text-[#0b2a5b]">Déjà un compte ?</h2>
            <p class="mb-3 text-sm text-slate-600">
              Connectez-vous pour accéder à la boutique, à vos commandes et au suivi SAV.
            </p>
            <router-link to="/login" class="btn-ghost">Se connecter</router-link>
          </div>
        </aside>
      </div>
    </main>

    <footer class="border-t border-slate-200 py-3 text-center text-xs text-slate-500">
      Delta Plus Médical Scientifique · Tunis
    </footer>
  </div>
</template>