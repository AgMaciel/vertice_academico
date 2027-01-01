# Vértice Acadêmico

Este repositório está migrando o protótipo HTML para Clean Architecture, usando os modelos visuais de `modelo/` e Supabase como infraestrutura. O HTML existente permanece disponível como protótipo enquanto as telas são migradas.

## Camada implementada

- `src/domain`: entidades, fila de estudo e cálculos estatísticos sem dependências de UI ou Supabase.
- `src/application`: contratos e casos de uso para estudo, administração e analytics.
- `src/infrastructure`: cliente, autenticação, mappers e repositórios Supabase.
- `src/presentation/login`, `src/presentation/dashboard`, `src/presentation/study` e `src/presentation/admin`: autenticação, dashboard, simulador de estudos e gestão administrativa.
- `supabase/migrations`: schema versionado, políticas RLS, views e RPC de submissão.
- `supabase/seed.sql`: disciplinas iniciais do protótipo.

O gabarito e a explicação não são retornados na consulta de questões publicadas. A submissão chama `submit_answer`, que calcula o acerto no PostgreSQL e só então devolve o feedback. Respostas não podem ser inseridas, alteradas ou removidas diretamente pelo cliente.

`src/adapters/composition/createApplication.ts` conecta os casos de uso aos repositórios sem fazer a camada de apresentação importar o SDK Supabase.

## Administração

Usuários com papel `admin` acessam **Administração** pelo menu para cadastrar, editar, excluir e publicar disciplinas, questões e cursos. A aba **Cursos** edita os cards da página inicial; na aba **Disciplinas**, associe cada disciplina ao curso correspondente. Os cards publicados mostram a contagem real de questões publicadas nessas disciplinas. A tela permite filtrar questões e exportar o banco administrativo em JSON. Questões em rascunho não entram no simulador; publique-as somente depois de revisar o conteúdo e sua fonte.

A aba **Inscritos** exibe nome, e-mail, papel e data de cadastro. Para preencher e manter o e-mail nos perfis, aplique também `supabase/migrations/006_admin_user_directory.sql` (`supabase db push` no projeto remoto ou execute a migration no SQL Editor). Se a aba mostrar `column profiles.email does not exist`, essa migration ainda não foi aplicada. A migration `007_admin_catalog_write_grants.sql` concede os privilégios SQL de escrita necessários para questões e disciplinas; as políticas RLS continuam restringindo essas operações aos administradores. A migration `008_courses_and_course_disciplines.sql` cria o catálogo de cursos, permite associar disciplinas e habilita a leitura pública dos cards publicados. Aplique todas as migrations pendentes no projeto Supabase. Uma falha ao carregar inscritos não impede o carregamento e o cadastro do catálogo. O acesso à lista continua restrito a administradores pela autorização da aplicação e pela política RLS de `profiles`.

Para cadastrar questões em lote, use **Baixar modelo CSV** na aba Questões, preencha o arquivo e selecione **Importar questões CSV**. O leitor aceita `;`, `,` ou tabulação (TSV) como separador e arquivos UTF-8; use os cabeçalhos `id`, `discipline_id`, `type`, `difficulty`, `source`, `prompt`, `option_a` até `option_j`, `correct_option`, `explanation` e `tags`. Os códigos aceitos são `mc`/`tf`/`ce` para tipo (`ce` é convertido para verdadeiro/falso) e `facil`/`medio`/`dificil` para dificuldade; tags são separadas por `|`. A prévia permite associar IDs de disciplina externos às disciplinas já existentes e valida o arquivo inteiro, incluindo identificadores duplicados, alternativas e gabarito; se houver outro erro, corrija o CSV antes de importar. Os registros válidos são enviados em uma única operação e sempre entram como rascunho. Depois da importação, selecione a aba **Questões** e use **Publicar** na linha de cada questão; a mesma ação permite **Despublicar** uma questão ativa. O limite é de 1.000 questões e 5 MB por arquivo.

O acesso é protegido pelo papel retornado pelo perfil do Supabase e pelos casos de uso administrativos, além das políticas RLS no banco. Cadastros novos recebem papel `student`; somente um operador confiável pode promover uma conta a `admin` diretamente no banco. Depois de aplicar as migrations, um operador autorizado pode promover a conta correta pelo SQL Editor do Supabase, substituindo o e-mail abaixo e verificando se o `RETURNING` mostra exatamente o perfil esperado:

```sql
update public.profiles as profiles
set role = 'admin'
from auth.users as users
where profiles.id = users.id
  and lower(users.email) = lower('SEU_EMAIL_DE_LOGIN')
returning profiles.display_name, profiles.email, profiles.role;
```

Após a promoção, saia e entre novamente para carregar o novo papel. Não promova contas sem autorização e nunca use a chave `service_role` no cliente.

O gabarito e a explicação não são retornados na consulta de questões publicadas. A submissão chama `submit_answer`, que calcula o acerto no PostgreSQL e só então devolve o feedback. Respostas não podem ser inseridas, alteradas ou removidas diretamente pelo cliente.

## Configuração local

1. Instale Node.js 20 ou superior e a Supabase CLI.
2. Execute `npm install`.
3. Crie `.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` usando `.env.example` como referência.
4. Para um banco local, `supabase db reset` aplica migrations e `seed.sql`. Para aplicar no projeto remoto, execute `supabase link --project-ref <project-ref>` uma vez e depois `supabase db push`. A migration `001` cria perfis para contas que já existiam no Auth, incluindo a conta cadastrada antes de aplicar o schema; a migration `002` inclui as disciplinas iniciais; a migration `006` habilita a lista administrativa de inscritos.
5. Se não usar a CLI, aplique os arquivos de `supabase/migrations` em ordem no SQL Editor do painel Supabase. O dashboard depende dessas tabelas e views; depois de aplicar, atualize a página para carregar o perfil já cadastrado.
6. Execute `npm run dev` e abra a URL local apresentada pelo Vite.
7. Execute `npm run check` e `npm run build` para validar os tipos, testes e build.
8. Com Docker e Supabase CLI instalados, execute `supabase test db` para validar RLS e as RPCs.

Para autenticação Google, habilite o provedor no painel do Supabase e configure as credenciais e URLs de retorno do OAuth. Novas contas são criadas como estudantes; o papel de administrador requer promoção por operador confiável no banco.

Nunca use a chave `service_role` no navegador. O acesso Grafana às views globais deve usar uma credencial PostgreSQL somente leitura, configurada fora do bundle do cliente.

## Publicação no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` compila e publica a pasta `dist` automaticamente quando há push para `main`. Em **Settings > Pages**, selecione **GitHub Actions** como fonte de publicação. O site usa o caminho `/vertice_academico/` na compilação para carregar os arquivos corretamente no endereço do repositório.

Para habilitar a conexão com o Supabase no site publicado, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` como secrets em **Settings > Secrets and variables > Actions** e publique novamente. Se a página mostrar que falta configurar essas variáveis, o build publicado não as recebeu. Use somente a chave anon/public; nunca exponha a chave `service_role`.

## Próximas etapas

O protótipo HTML original continua preservado para comparação visual. As telas restantes podem ser migradas gradualmente para consumir os casos de uso; não é necessário remover o protótipo para avançar.
