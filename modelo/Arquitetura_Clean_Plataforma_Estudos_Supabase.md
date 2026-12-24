# Arquitetura da plataforma de estudos com Clean Architecture

## 1. Decisão arquitetural

A plataforma deve manter os quatro serviços já existentes:

- simulador de estudos e provas;
- telemetria de respostas e desempenho;
- administração CRUD de disciplinas e questões;
- relatórios analíticos com Grafana e exportações.

A principal mudança é retirar regras de negócio, estado de tela e acesso ao Supabase do mesmo arquivo. O sistema passa a seguir Clean Architecture, com dependências apontando para o domínio:

```mermaid
flowchart TB
  subgraph UI[Interface e delivery]
    Web[Web App]
    Admin[Console Admin]
    Grafana[Grafana]
  end

  subgraph Adapters[Adaptadores]
    Controllers[Controllers / Server Actions]
    Presenters[DTOs e Presenters]
    SupaAdapter[Supabase Repositories]
    AuthAdapter[Supabase Auth Adapter]
  end

  subgraph Application[Casos de uso]
    StudyUC[Start Study Session]
    AnswerUC[Submit Answer]
    QuestionUC[Manage Questions]
    DisciplineUC[Manage Disciplines]
    AnalyticsUC[Read Performance]
  end

  subgraph Domain[Domínio]
    Entities[Question, Discipline, StudySession, Answer]
    Rules[Regras de acerto, filtros, metas e métricas]
    Ports[Repository Ports e Clock]
  end

  subgraph Infra[Infraestrutura]
    Supabase[(Supabase PostgreSQL)]
    Auth[Supabase Auth]
    Views[Views analíticas]
  end

  Web --> Controllers
  Admin --> Controllers
  Grafana --> Views
  Controllers --> StudyUC
  Controllers --> AnswerUC
  Controllers --> QuestionUC
  Controllers --> DisciplineUC
  Controllers --> AnalyticsUC
  StudyUC --> Rules
  AnswerUC --> Rules
  QuestionUC --> Rules
  DisciplineUC --> Rules
  AnalyticsUC --> Rules
  Application --> Ports
  SupaAdapter --> Ports
  SupaAdapter --> Supabase
  AuthAdapter --> Auth
  Supabase --> Views
  Views --> Grafana
```

A camada de domínio não conhece Supabase, React, Grafana, ECharts ou o navegador. A camada de aplicação coordena os casos de uso. Os adaptadores fazem a conversão entre HTTP/UI, DTOs e entidades. A infraestrutura implementa as portas definidas pela aplicação.

## 2. Serviços preservados e seus novos limites

| Serviço atual | Caso de uso | Porta principal | Persistência Supabase |
|---|---|---|---|
| Estudar & Simulado | iniciar sessão, filtrar fila, responder questão | `QuestionRepository`, `AnswerRepository`, `Clock` | `questions`, `disciplines`, `user_answers` |
| Telemetria | registrar acerto, erro, tempo e data | `AnswerRepository` | `user_answers` |
| Admin CRUD | criar, editar, duplicar e excluir | `QuestionRepository`, `DisciplineRepository`, `Authorization` | `questions`, `disciplines` |
| Relatórios & Grafana | calcular desempenho e séries | `AnalyticsRepository` | `vw_user_discipline_stats`, `vw_grafana_timeseries` |
| Exportações | gerar CSV, backup, SQL e dashboard | `ExportGateway` | leitura dos repositórios e configurações |

O dashboard HTML existente pode continuar como protótipo funcional. Na aplicação definitiva, cada tela deve consumir casos de uso, em vez de acessar `appState` diretamente.

## 3. Estrutura de projeto recomendada

```text
plataforma-estudos/
├── .env.example
├── package.json
├── tsconfig.json
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   │   ├── Discipline.ts
│   │   │   ├── Question.ts
│   │   │   ├── StudySession.ts
│   │   │   └── UserAnswer.ts
│   │   ├── value-objects/
│   │   │   ├── Accuracy.ts
│   │   │   ├── Difficulty.ts
│   │   │   └── QuestionType.ts
│   │   ├── services/
│   │   │   ├── CalculatePerformance.ts
│   │   │   └── BuildStudyQueue.ts
│   │   └── errors/
│   │       └── DomainError.ts
│   │
│   ├── application/
│   │   ├── ports/
│   │   │   ├── QuestionRepository.ts
│   │   │   ├── DisciplineRepository.ts
│   │   │   ├── AnswerRepository.ts
│   │   │   ├── AnalyticsRepository.ts
│   │   │   ├── AuthGateway.ts
│   │   │   └── Clock.ts
│   │   └── use-cases/
│   │       ├── study/
│   │       │   ├── StartStudySession.ts
│   │       │   ├── GetNextQuestion.ts
│   │       │   └── SubmitAnswer.ts
│   │       ├── admin/
│   │       │   ├── CreateQuestion.ts
│   │       │   ├── UpdateQuestion.ts
│   │       │   ├── DeleteQuestion.ts
│   │       │   ├── CreateDiscipline.ts
│   │       │   └── UpdateDiscipline.ts
│   │       ├── analytics/
│   │       │   ├── GetDashboardMetrics.ts
│   │       │   └── GetDisciplineStats.ts
│   │       └── export/
│   │           ├── ExportStatsCsv.ts
│   │           └── ExportBackup.ts
│   │
│   ├── infrastructure/
│   │   ├── supabase/
│   │   │   ├── client.ts
│   │   │   ├── database.types.ts
│   │   │   ├── repositories/
│   │   │   │   ├── SupabaseQuestionRepository.ts
│   │   │   │   ├── SupabaseDisciplineRepository.ts
│   │   │   │   ├── SupabaseAnswerRepository.ts
│   │   │   │   └── SupabaseAnalyticsRepository.ts
│   │   │   └── mappers/
│   │   │       ├── QuestionMapper.ts
│   │   │       └── UserAnswerMapper.ts
│   │   ├── auth/
│   │   │   └── SupabaseAuthGateway.ts
│   │   └── observability/
│   │       ├── logger.ts
│   │       └── metrics.ts
│   │
│   ├── adapters/
│   │   ├── web/
│   │   │   ├── controllers/
│   │   │   ├── presenters/
│   │   │   └── validators/
│   │   └── export/
│   │       ├── CsvExporter.ts
│   │       └── JsonExporter.ts
│   │
│   └── presentation/
│       ├── components/
│       │   ├── AnalyticsDashboard/
│       │   ├── StudySimulator/
│       │   └── AdminCrud/
│       ├── hooks/
│       └── routes/
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_profiles_and_roles.sql
│   │   ├── 002_learning_domain.sql
│   │   ├── 003_answers_and_indexes.sql
│   │   ├── 004_analytics_views.sql
│   │   └── 005_rls_policies.sql
│   ├── seed.sql
│   └── tests/
│       └── rls.sql
│
└── grafana/
    ├── provisioning/
    └── dashboards/
        └── study-telemetry.json
```

## 4. Domínio e contratos

### 4.1 Entidades

```ts
export type Difficulty = 'facil' | 'medio' | 'dificil';
export type QuestionType = 'mc' | 'tf';

export interface Discipline {
  id: string;
  name: string;
  targetAccuracy: number;
  createdAt: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  disciplineId: string;
  type: QuestionType;
  difficulty: Difficulty;
  source: string;
  prompt: string;
  options: Record<string, string>;
  correctOption: string;
  explanation: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserAnswer {
  id: string;
  userId: string;
  questionId: string;
  disciplineId: string;
  selectedOption: string;
  isCorrect: boolean;
  timeSec: number;
  answeredAt: string;
}
```

O domínio deve usar nomes em `camelCase`. O mapper da infraestrutura converte para o padrão `snake_case` do PostgreSQL. Isso evita espalhar nomes de banco pelas telas.

### 4.2 Portas

```ts
export interface QuestionRepository {
  findById(id: string): Promise<Question | null>;
  findMany(filters?: QuestionFilters): Promise<Question[]>;
  create(input: CreateQuestionInput): Promise<Question>;
  update(id: string, input: UpdateQuestionInput): Promise<Question>;
  delete(id: string): Promise<void>;
}

export interface AnswerRepository {
  create(answer: CreateAnswerInput): Promise<UserAnswer>;
  findByUser(userId: string, filters?: AnswerFilters): Promise<UserAnswer[]>;
}

export interface AnalyticsRepository {
  getUserDisciplineStats(userId: string): Promise<DisciplineStats[]>;
  getTimeSeries(userId: string, range: DateRange): Promise<TimeSeriesPoint[]>;
}

export interface AuthGateway {
  getCurrentUser(): Promise<AuthenticatedUser | null>;
  requireRole(role: 'admin' | 'student'): Promise<AuthenticatedUser>;
}
```

Nenhum caso de uso deve importar `createClient` de `@supabase/supabase-js`. Essa dependência fica restrita a `infrastructure/supabase`.

## 5. Fluxos críticos

### 5.1 Responder uma questão

1. A tela inicia um cronômetro local ao exibir a questão.
2. O usuário seleciona uma alternativa.
3. O controller envia `questionId`, `selectedOption` e `timeSec` ao caso de uso.
4. `SubmitAnswer` busca a questão no repositório.
5. O domínio calcula `isCorrect` comparando a alternativa selecionada ao gabarito.
6. O caso de uso cria uma resposta imutável no `user_answers`.
7. O presenter devolve feedback e a próxima questão.
8. O dashboard analítico passa a enxergar o evento por meio das views.

O gabarito não deve ser enviado ao cliente antes da submissão em fluxos que exigem proteção contra inspeção. Para esse cenário, a validação pode ser executada em uma Edge Function ou em uma rota server-side. Em modo educacional local, a UI pode continuar exibindo o feedback imediatamente.

### 5.2 CRUD administrativo

1. O controller exige sessão autenticada.
2. `AuthGateway` valida o papel `admin`.
3. O caso de uso valida os invariantes da questão.
4. O repository executa a operação no Supabase.
5. A política RLS funciona como segunda barreira.
6. A resposta é convertida por mapper e entregue à tela.

A autorização não deve depender somente de esconder botões na interface.

### 5.3 Analytics e Grafana

A aplicação usa `AnalyticsRepository` para gráficos internos. O Grafana usa views dedicadas e uma conexão PostgreSQL somente leitura. As queries de Grafana não devem acessar tabelas operacionais com lógica duplicada.

```text
user_answers ──┐
questions ──────┼──> views analíticas ──> AnalyticsRepository ──> Web App
 disciplines ───┘                    └──> Grafana
```

## 6. Modelo Supabase recomendado

### Tabelas operacionais

- `profiles`: vínculo com `auth.users`, papel e preferências do estudante.
- `disciplines`: disciplinas e meta de acurácia.
- `questions`: enunciado, alternativas, gabarito, explicação e tags.
- `user_answers`: evento imutável de resposta do estudante.
- `study_sessions`: sessão opcional para agrupar respostas e permitir simulados.

A tabela `user_answers` deve guardar o `user_id` e a data do evento. Respostas não devem ser atualizadas pela aplicação. Caso exista correção administrativa, ela deve gerar um evento de auditoria.

### Views analíticas

```sql
create or replace view public.vw_user_discipline_stats as
select
  ua.user_id,
  d.id as discipline_id,
  d.name as discipline_name,
  d.target_accuracy,
  count(ua.id) as total_attempts,
  count(*) filter (where ua.is_correct) as correct_attempts,
  coalesce(round(100.0 * avg((ua.is_correct)::int), 2), 0) as accuracy_pct,
  coalesce(round(avg(ua.time_sec)::numeric, 2), 0) as avg_time_sec,
  coalesce(round(stddev_pop(ua.time_sec)::numeric, 2), 0) as stddev_time_sec
from public.user_answers ua
join public.disciplines d on d.id = ua.discipline_id
group by ua.user_id, d.id, d.name, d.target_accuracy;
```

Para um painel administrativo global, crie uma view separada, como `vw_grafana_discipline_stats`. Não misture a visão individual do estudante com a visão consolidada de todos os usuários.

## 7. Segurança no Supabase

- O frontend usa apenas `SUPABASE_URL` e a chave anônima.
- A `service_role` nunca deve ser enviada ao navegador.
- `profiles`, `questions`, `disciplines` e `user_answers` devem ter RLS habilitado.
- Estudantes podem ler questões e disciplinas publicadas.
- Estudantes podem inserir e ler apenas suas próprias respostas.
- Admins podem criar, editar e excluir questões e disciplinas.
- A exclusão de disciplina deve ser bloqueada quando existirem questões vinculadas.
- O Grafana deve usar um usuário PostgreSQL read-only, com acesso somente às views analíticas.
- Operações administrativas devem gerar logs com `actor_id`, ação, entidade e timestamp.

Exemplo de política para respostas:

```sql
alter table public.user_answers enable row level security;

create policy "student_read_own_answers"
on public.user_answers
for select to authenticated
using (auth.uid() = user_id);

create policy "student_insert_own_answers"
on public.user_answers
for insert to authenticated
with check (auth.uid() = user_id);
```

A política de administração deve ser aplicada com uma função estável, em vez de repetir a expressão JWT em todas as tabelas:

```sql
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
$$;
```

## 8. Tratamento de estado

O estado visual da tela deve sair de `appState` global e ser dividido em três grupos:

- **Estado remoto:** disciplinas, questões, respostas e métricas vindas do Supabase.
- **Estado de sessão:** questão atual, fila, alternativa selecionada e cronômetro.
- **Estado de interface:** aba ativa, filtros, drawer SQL e notificações.

O cache pode ser implementado com TanStack Query ou uma solução equivalente. O cache nunca deve substituir o Supabase como fonte oficial. O cronômetro e a fila podem permanecer no cliente, pois são estado transitório da sessão.

## 9. Migração do HTML atual

### Fase 1 — preservar o comportamento

- Extrair tipos e entidades de `appState`.
- Extrair `computeDescriptiveStats` e `computePlatformMetrics` para serviços de domínio.
- Extrair o simulador para `StartStudySession` e `SubmitAnswer`.
- Manter um `InMemoryRepository` para não quebrar o protótipo atual.

### Fase 2 — introduzir Supabase real

- Criar migrations versionadas.
- Gerar `database.types.ts` com o schema do Supabase.
- Implementar repositories Supabase.
- Trocar `persistState()` por operações de repository.
- Adicionar autenticação e RLS antes de disponibilizar o CRUD.

### Fase 3 — separar a interface

- Dividir as quatro views em componentes ou rotas.
- Remover handlers inline como `onclick`.
- Substituir renderizações manuais por componentes de apresentação.
- Manter ECharts apenas como adaptador visual dos dados entregues pelo caso de uso.

### Fase 4 — observabilidade

- Publicar views analíticas estáveis.
- Configurar datasource PostgreSQL read-only no Grafana.
- Versionar o dashboard JSON.
- Adicionar logs de falha de gravação e métricas de latência.

## 10. Critérios de aceite

- Nenhum arquivo de apresentação importa diretamente o cliente Supabase.
- Todas as regras de acerto e cálculo estatístico possuem testes unitários.
- O CRUD respeita o papel admin mesmo quando chamado fora da UI.
- Um estudante não consegue consultar respostas de outro estudante.
- As respostas registram tempo, acerto, questão, disciplina e usuário.
- Os gráficos internos e o Grafana usam a mesma definição de métricas.
- O schema é reproduzível por migrations e seed.
- O sistema continua oferecendo simulador, telemetria, CRUD, relatórios e exportações.
- O protótipo HTML pode ser usado como referência visual sem permanecer como núcleo da aplicação.

## 11. Variáveis de ambiente

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ey...
GRAFANA_SUPABASE_DATASOURCE_UID=supabase-postgres
```

A URL e a chave anônima podem ser públicas no bundle do frontend. Qualquer chave com privilégio administrativo deve existir somente no ambiente server-side ou no Grafana.

## Resultado esperado

A solução preserva a experiência atual e transforma o arquivo monolítico em uma aplicação evolutiva. O domínio concentra as regras de estudo e desempenho. Os casos de uso preservam os serviços existentes. O Supabase implementa persistência, autenticação e RLS. O Grafana consome uma camada analítica estável, sem acoplamento à interface.
