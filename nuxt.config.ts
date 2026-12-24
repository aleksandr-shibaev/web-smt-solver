// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/content', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  devServer: {
    loadingTemplate: () => '<div>starting...</div>'
  },

  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    storageKey: 'smt-solver-theme'
  },

  icon: {
    fallbackToApi: false,
    clientBundle: {
      scan: true,
    },
    serverBundle: {
      collections: ['lucide', 'simple-icons']
    },
  },

  app: {
    baseURL: '/web-smt-solver/',
    //baseURL: '/',
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'E0 Equation Language and SMT Solver',
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/web-smt-solver/favicon.svg' },
        //{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },

        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&display=swap'
        }
      ]
    }
  },

  nitro: {
    preset: 'github-pages'
  },

  content: {
    experimental: {
      sqliteConnector: 'native'
    }
  },

  devtools: { enabled: false },
  compatibilityDate: '2025-07-15'
})
