# Vértice Acadêmico

Este repositório está migrando o protótipo HTML para Clean Architecture, usando os modelos visuais de `modelo/` e Supabase como infraestrutura. O HTML existente permanece disponível como protótipo enquanto as telas são migradas.

## Camada implementada

- `src/domain`: entidades, fila de estudo e cálculos estatísticos sem dependências de UI ou Supabase.
- `src/application`: contratos e casos de uso para estudo, administração e analytics.
- `src/infrastructure`: cliente, autenticação, mappers e repositórios Supabase.
- `src/presentation/login` e `src/presentation/dashboard`: login/cadastro e dashboard de desempenho após autenticação.
- `supabase/migrations`: schema versionado, políticas RLS, views e RPC de submissão.
- `supabase/seed.sql`: disciplinas iniciais do protótipo.

O gabarito e a explicação não são retornados na consulta de questões publicadas. A submissão chama `submit_answer`, que calcula o acerto no PostgreSQL e só então devolve o feedback. Respostas não podem ser inseridas, alteradas ou removidas diretamente pelo cliente.

`src/adapters/composition/createApplication.ts` conecta os casos de uso aos repositórios sem fazer a camada de apresentação importar o SDK Supabase.

## Configuração local

1. Instale Node.js 20 ou superior e a Supabase CLI.
2. Execute `npm install`.
3. Crie `.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` usando `.env.example` como referência.
4. Para um banco local, `supabase db reset` aplica migrations e `seed.sql`. Para aplicar no projeto remoto, execute `supabase link --project-ref <project-ref>` uma vez e depois `supabase db push`. A migration `001` cria perfis para contas que já existiam no Auth, incluindo a conta cadastrada antes de aplicar o schema; a migration `002` inclui as disciplinas iniciais.
5. Se não usar a CLI, aplique os arquivos de `supabase/migrations` em ordem no SQL Editor do painel Supabase. O dashboard depende dessas tabelas e views; depois de aplicar, atualize a página para carregar o perfil já cadastrado.
6. Execute `npm run dev` e abra a URL local apresentada pelo Vite.
7. Execute `npm run check` e `npm run build` para validar os tipos, testes e build.
8. Com Docker e Supabase CLI instalados, execute `supabase test db` para validar RLS e as RPCs.

Para autenticação Google, habilite o provedor no painel do Supabase e configure as credenciais e URLs de retorno do OAuth. Novas contas são criadas como estudantes; o papel de administrador requer promoção por operador confiável no banco.

Nunca use a chave `service_role` no navegador. O acesso Grafana às views globais deve usar uma credencial PostgreSQL somente leitura, configurada fora do bundle do cliente.
Novas contas recebem papel `student`; a promoção para `admin` deve ser feita por um operador confiável no banco, nunca pelo cliente.

## Próximas etapas

O protótipo HTML original continua preservado. As demais telas ainda serão migradas para consumir os casos de uso; não é necessário remover o protótipo para avançar.
