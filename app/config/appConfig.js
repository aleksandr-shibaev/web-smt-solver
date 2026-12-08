export const GITHUB_REPO_URL = 'https://github.com/aleksandr-shibaev/web-smt-solver'

export const EXTERNAL_DOCS = {
  docs: { title: 'Docs', url: `${GITHUB_REPO_URL}/blob/main/docs/language-spec.md` },
  source: { title: 'Source', url: `${GITHUB_REPO_URL}` },
  license: { title: 'MIT License', url: `${GITHUB_REPO_URL}/blob/main/LICENSE` }
}

export const DEFAULT_SOURCE_CODE = `// Verbal Arithmetic

// SEND + MORE = MONEY

S >  0; S <= 9
E >= 0; E <= 9
N >= 0; N <= 9
D >= 0; D <= 9
M >  0; M <= 9
O >= 0; O <= 9
R >= 0; R <= 9
Y >= 0; Y <= 9

allDifferent(S, E, N, D, M, O, R, Y)

send  = (S * 1000) + (E * 100) + (N * 10) + D
more  = (M * 1000) + (O * 100) + (R * 10) + E
money = (M * 10000) + (O * 1000) + (N * 100) + (E * 10) + Y

send + more = money

size 20 0
`
