# Cola de Apresentação — Edital Monitor (Gestão de Websites)

Guia rápido com **arquivo, função e linha exata** para responder às perguntas da professora durante a apresentação.

---

## 1. "Onde a API é requisitada no Frontend?"

Todas as chamadas HTTP do frontend passam por **um único cliente REST centralizado**:

- **Arquivo:** `frontend/src/lib/api.js`
- **Descoberta da URL da API:** `getApiBaseUrl()` (**linha 8**) — lê `<meta name="edital-api-url">` (injetado em `frontend/src/app/layout.js` a partir de `NEXT_PUBLIC_API_URL`) ou usa `http://127.0.0.1:8787` como fallback.
- **Chamada `fetch()` central:** `request(path, options)` (**linha 174**; o `await fetch(...)` acontece exatamente na **linha 193**):
  - Envia `Authorization: Bearer <token>` automaticamente quando há token salvo no `localStorage` (`getToken()`, **linha 29**).
  - Envia `Content-Type: application/json` e serializa o `body` em JSON.
  - Converte respostas de erro (`400`, `401`, `403`, `404`, `409`, `415`, `429`) em `ApiError`.

### Funções exportadas em `frontend/src/lib/api.js` (e onde as telas chamam)

| Recurso | Funções (`frontend/src/lib/api.js`) | Métodos | Onde é usado na interface |
| --- | --- | --- | --- |
| Busca pública & stats | `fetchStats` (L232), `searchBulletins` (L236) | `GET` | `frontend/src/components/SearchAndKeywords.js` (`/`) |
| Cadastro & Login | `registerUser` (L242), `loginUser` (L259) | `POST` | `CadastroView` (`/cadastro`), `LoginView` (`/login`) |
| Perfil do usuário | `fetchCurrentUser` (L275), `updateCurrentUser` (L285) | `GET`, `PUT`/`PATCH` | `AuthProvider` e `PerfilView` (`/perfil`) |
| Grupos | `fetchGroups` (L294), `createGroup` (L299), `updateGroup` (L307), `deleteGroup` (L316) | `GET`, `POST`, `PUT`, `DELETE` | `GruposView` (`/grupos`) e `SearchAndKeywords` (`/`) |
| Palavras-chave + Scan | `fetchKeywords` (L323), `createKeyword` (L328), `updateKeyword` (L336), `patchKeyword` (L344), `deleteKeyword` (L352), `scanKeyword` (L359) | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | `SearchAndKeywords` (`/`) |
| Alertas | `fetchAlerts` (L367), `createAlert` (L372), `updateAlert` (L380), `deleteAlert` (L389) | `GET`, `POST`, `PUT`/`PATCH`, `DELETE` | `GruposView` (`/grupos`) |
| Relatórios | `fetchReports` (L396) | `GET` | `RelatoriosView` (`/relatorios`) |

---

## 2. "Onde estão os métodos HTTP e rotas no Backend?"

O backend roda em **Cloudflare Workers**:

1. **Entrada e CORS (`worker/src/index.js`):**
   - `cors(env, request)` (**linha 34**) e `withCors(...)` (**linha 77**): liberam `GET, POST, PUT, PATCH, DELETE, OPTIONS` e os headers `content-type, authorization`.
   - `export default.fetch` (**linhas 395–430**):
     - `OPTIONS` → preflight CORS (`204`)
     - `GET /`, `/health`, `/stats`, `/search`, `/admin/known` e `POST /admin/ingest` → rotas preservadas
     - `handleAuth(...)` (**linha 416**) → delega autenticação/perfil
     - `handleCrud(...)` (**linha 420**) → delega grupos, palavras-chave, alertas e relatórios

2. **Autenticação e Usuário (`worker/src/auth.js`):**
   - `handleAuth` (**linha 607**):
     - `POST /auth/register` → `handleRegister` (**linha 400**) → retorna `201`
     - `POST /auth/login` → `handleLogin` (**linha 465**) → retorna `200`
     - `GET /users/me` e `/auth/me` → `handleGetMe` (**linha 499**) → retorna `200`
     - `PUT` / `PATCH /users/me` → `handleUpdateMe` (**linha 505**) → retorna `200`

3. **CRUD e Relatórios (`worker/src/crud.js`):**
   - `handleCrud` (**linha 2057**):
     - **Grupos:** `handleGroupsCollection` (**linha 320** — `GET`, `POST`) e `handleGroupItem` (**linha 446** — `GET`, `PUT`, `PATCH`, `DELETE`)
     - **Palavras-chave:** `handleKeywordsCollection` (**linha 633** — `GET`, `POST`), `handleKeywordItem` (**linha 917** — `GET`, `PUT`, `PATCH`, `DELETE`) e `handleKeywordScan` (**linha 1168** — `POST`)
     - **Alertas:** `handleAlertsCollection` (**linha 1320** — `GET`, `POST`) e `handleAlertItem` (**linha 1499** — `GET`, `PUT`, `PATCH`, `DELETE`)
     - **Relatórios:** `handleReports` (**linha 1669** — `GET` com filtros `?q=`, `group_id`, `priority`, `active`, `status`, `from`, `to`)

---

## 3. "Onde ficam Segurança, Hash de Senha e Controle de Acesso?"

- **Hash de senha:** `hashPassword` (**linha 155**) e `verifyPassword` (**linha 184**) em `worker/src/auth.js` usam **PBKDF2-SHA256** com salt aleatório (a senha nunca é salva em texto puro e `password_hash` nunca é retornado no JSON).
- **Token assinado:** `signToken` (**linha 300**) e `verifyToken` (**linha 319**) em `worker/src/auth.js` usam **HMAC-SHA256** (JWT HS256).
- **Middleware de autenticação (`401`):** `requireAuth` (**linha 362** em `worker/src/auth.js`) bloqueia requisições sem token Bearer válido.
- **Isolamento por dono (`403`):** todas as consultas de CRUD em `worker/src/crud.js` verificam `user_id = authUser.id`; se o Usuário B tentar ler/editar/excluir um registro do Usuário A, recebe **`403 Forbidden`**.

---

## 4. "Como o Banco de Dados (D1 / SQLite) está estruturado?"

Arquivo: `database/schema.sql`

- **Boletins (preservadas):** `sources`, `documents`, `pages` e índice textual `pages_fts` (FTS5).
- **Novas tabelas relacionais:**
  - `users` (**linhas 92–100**)
  - `keyword_groups` (**linhas 102–114**, ligada a `users` por `user_id`)
  - `saved_keywords` (**linhas 116–134**, ligada a `users` por `user_id` e a `keyword_groups` por `group_id`, com `UNIQUE(user_id, keyword)`)
  - `keyword_alerts` (**linhas 136–154**, ligada a `users`, `saved_keywords` com `ON DELETE CASCADE` e `documents`)

---

## 5. Perguntas rápidas que a professora pode fazer

- **"Por que o frontend não acessa o banco direto?"**
  Por segurança e arquitetura REST: o navegador só fala HTTP/JSON via `fetch()` (`frontend/src/lib/api.js`) com a API no Cloudflare Worker, que valida os dados, checa o token Bearer e só então executa SQL parametrizado no D1.
- **"Qual a diferença entre `PUT` e `PATCH`?"**
  `PUT` atualiza a representação completa do recurso; `PATCH` faz atualização parcial (apenas os campos enviados, como ativar/pausar uma palavra-chave ou mudar só o nome no perfil).
- **"Qual a diferença entre `401` e `403`?"**
  `401 Unauthorized` = você não está autenticado (sem token ou token inválido). `403 Forbidden` = você está autenticado, mas não é dono daquele recurso.
- **"Por que excluir um grupo com palavras-chave retorna `409`?"**
  Para preservar a integridade referencial (`409 Conflict`): primeiro você remove ou move as palavras-chave vinculadas ao grupo e depois exclui o grupo vazio.
- **"O que garante que dois usuários diferentes possam salvar a mesma palavra-chave?"**
  A constraint `UNIQUE(user_id, keyword)` na tabela `saved_keywords` e o filtro `WHERE user_id = ?` nas verificações em `worker/src/crud.js`.
