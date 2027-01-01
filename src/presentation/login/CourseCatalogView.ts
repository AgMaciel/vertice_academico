import type { PublishedCourse } from '../../domain/entities/Course.js';
import { escapeHtml } from '../escapeHtml.js';

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value);
}

export function renderCourseCards(courses: PublishedCourse[] | null, error = ''): string {
  if (error) {
    return `<p class="course-catalog-status" role="alert">${escapeHtml(error)}</p>`;
  }
  if (courses === null) {
    return '<p class="course-catalog-status" role="status">Carregando cursos publicados…</p>';
  }
  if (!courses.length) {
    return '<p class="course-catalog-status" role="status">Novos cursos publicados aparecerão aqui.</p>';
  }

  return courses.map((course) => `
    <article class="course-card">
      <div>
        <div class="course-card-top">
          <span class="course-chip">${escapeHtml(course.category)}</span>
          <span class="mono course-count">${formatNumber(course.questionCount)} ${course.questionCount === 1 ? 'questão' : 'questões'}</span>
        </div>
        <h2>${escapeHtml(course.title)}</h2>
        <p>${escapeHtml(course.description)}</p>
      </div>
    </article>
  `).join('');
}
