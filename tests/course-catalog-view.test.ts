import { describe, expect, it } from 'vitest';
import { renderCourseCards } from '../src/presentation/login/CourseCatalogView.js';

describe('renderCourseCards', () => {
  it('renders persisted published course data and the live question count safely', () => {
    const markup = renderCourseCards([{
      id: 'curso',
      title: '<script>título</script>',
      category: 'Direito',
      description: 'Descrição do curso',
      questionCount: 2
    }]);

    expect(markup).toContain('&lt;script&gt;título&lt;/script&gt;');
    expect(markup).toContain('2 questões');
    expect(markup).not.toContain('<script>título');
  });

  it('surfaces a catalog load failure instead of silently showing stale cards', () => {
    expect(renderCourseCards(null, 'Falha ao carregar o catálogo')).toContain('role="alert"');
  });
});
