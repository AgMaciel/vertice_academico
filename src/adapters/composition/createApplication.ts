import { ManageDisciplines } from '../../application/use-cases/admin/ManageDisciplines.js';
import { ManageCourses } from '../../application/use-cases/admin/ManageCourses.js';
import { ListPublishedCourses } from '../../application/use-cases/catalog/ListPublishedCourses.js';
import { ManageQuestions } from '../../application/use-cases/admin/ManageQuestions.js';
import { ListRegisteredUsers } from '../../application/use-cases/admin/ListRegisteredUsers.js';
import { GetDashboardMetrics } from '../../application/use-cases/analytics/GetDashboardMetrics.js';
import { RegisterAccount } from '../../application/use-cases/auth/RegisterAccount.js';
import { RequestPasswordReset } from '../../application/use-cases/auth/RequestPasswordReset.js';
import { SignIn } from '../../application/use-cases/auth/SignIn.js';
import { SignInWithGoogle } from '../../application/use-cases/auth/SignInWithGoogle.js';
import { SignOut } from '../../application/use-cases/auth/SignOut.js';
import { UpdatePassword } from '../../application/use-cases/auth/UpdatePassword.js';
import { FinishStudySession } from '../../application/use-cases/study/FinishStudySession.js';
import { ListStudyDisciplines } from '../../application/use-cases/study/ListStudyDisciplines.js';
import { StartStudySession } from '../../application/use-cases/study/StartStudySession.js';
import { SubmitAnswer } from '../../application/use-cases/study/SubmitAnswer.js';
import { SupabaseAuthGateway } from '../../infrastructure/auth/SupabaseAuthGateway.js';
import { createSupabaseClient } from '../../infrastructure/supabase/client.js';
import { SupabaseAnalyticsRepository } from '../../infrastructure/supabase/repositories/SupabaseAnalyticsRepository.js';
import { SupabaseAnswerRepository } from '../../infrastructure/supabase/repositories/SupabaseAnswerRepository.js';
import { SupabaseDisciplineRepository } from '../../infrastructure/supabase/repositories/SupabaseDisciplineRepository.js';
import { SupabaseCourseRepository } from '../../infrastructure/supabase/repositories/SupabaseCourseRepository.js';
import { SupabaseQuestionRepository } from '../../infrastructure/supabase/repositories/SupabaseQuestionRepository.js';
import { SupabaseRegisteredUserRepository } from '../../infrastructure/supabase/repositories/SupabaseRegisteredUserRepository.js';
import { SupabaseStudyQuestionRepository } from '../../infrastructure/supabase/repositories/SupabaseStudyQuestionRepository.js';
import { SupabaseStudySessionRepository } from '../../infrastructure/supabase/repositories/SupabaseStudySessionRepository.js';
import { createBrowserSessionStorage } from '../../infrastructure/supabase/browserSessionStorage.js';

export interface ApplicationEnvironment {
  VITE_SUPABASE_URL: string | undefined;
  VITE_SUPABASE_ANON_KEY: string | undefined;
}

export function createApplication(environment: ApplicationEnvironment) {
  const sessionStorage = createBrowserSessionStorage();
  const client = createSupabaseClient(
    environment.VITE_SUPABASE_URL ?? '',
    environment.VITE_SUPABASE_ANON_KEY ?? '',
    sessionStorage
  );
  const auth = new SupabaseAuthGateway(client);
  const answerRepository = new SupabaseAnswerRepository(client);
  const studyQuestionRepository = new SupabaseStudyQuestionRepository(client);
  const studySessionRepository = new SupabaseStudySessionRepository(client);
  const questionRepository = new SupabaseQuestionRepository(client);
  const disciplineRepository = new SupabaseDisciplineRepository(client);
  const courseRepository = new SupabaseCourseRepository(client);
  const registeredUserRepository = new SupabaseRegisteredUserRepository(client);

  return {
    auth,
    sessionStorage,
    authentication: {
      signIn: new SignIn(auth),
      register: new RegisterAccount(auth),
      requestPasswordReset: new RequestPasswordReset(auth),
      updatePassword: new UpdatePassword(auth),
      signInWithGoogle: new SignInWithGoogle(auth),
      signOut: new SignOut(auth)
    },
    study: {
      startSession: new StartStudySession(
        studyQuestionRepository,
        answerRepository,
        studySessionRepository,
        auth
      ),
      submitAnswer: new SubmitAnswer(studyQuestionRepository, answerRepository, auth),
      finishSession: new FinishStudySession(studySessionRepository, auth),
      listDisciplines: new ListStudyDisciplines(disciplineRepository, auth)
    },
    admin: {
      questions: new ManageQuestions(questionRepository, auth),
      disciplines: new ManageDisciplines(disciplineRepository, auth),
      courses: new ManageCourses(courseRepository, auth),
      users: new ListRegisteredUsers(registeredUserRepository, auth)
    },
    catalog: {
      listCourses: new ListPublishedCourses(courseRepository)
    },
    analytics: new GetDashboardMetrics(new SupabaseAnalyticsRepository(client), auth)
  };
}
