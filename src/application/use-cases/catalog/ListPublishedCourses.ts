import type { CourseRepository } from '../../ports/CourseRepository.js';

export class ListPublishedCourses {
  constructor(private readonly courses: CourseRepository) {}

  execute() {
    return this.courses.findPublished();
  }
}
