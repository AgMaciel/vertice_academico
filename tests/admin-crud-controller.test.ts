import { describe, expect, it, vi } from 'vitest';
import type { ManageDisciplines } from '../src/application/use-cases/admin/ManageDisciplines.js';
import type { ManageQuestions } from '../src/application/use-cases/admin/ManageQuestions.js';
import type { ListRegisteredUsers } from '../src/application/use-cases/admin/ListRegisteredUsers.js';
import { AdminCrudController } from '../src/presentation/admin/AdminCrudController.js';

describe('AdminCrudController', () => {
  it('keeps question and discipline administration available when listing registered users fails', async () => {
    const root = {
      innerHTML: '',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    } as unknown as HTMLElement;
    const controller = new AdminCrudController({
      questions: { list: async () => [] } as unknown as ManageQuestions,
      disciplines: { list: async () => [] } as unknown as ManageDisciplines,
      courses: {
        list: async () => [],
        create: async () => {},
        update: async () => {},
        delete: async () => {}
      },
      users: {
        execute: async () => {
          throw new Error('Falha ao listar inscritos: column profiles.email does not exist');
        }
      } as unknown as ListRegisteredUsers
    });

    await controller.mount(root);

    expect(root.innerHTML).toContain('Nova questão');
    expect(root.innerHTML).toContain('Disciplinas (0)');
    expect(root.innerHTML).toContain('Aplique supabase/migrations/006_admin_user_directory.sql');
    expect(root.innerHTML).not.toContain('Não foi possível carregar os dados administrativos.');
  });
});
