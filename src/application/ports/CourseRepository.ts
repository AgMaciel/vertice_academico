import type { Course, CreateCourseInput, PublishedCourse, UpdateCourseInput } from '../../domain/entities/Course.js';

export interface CourseRepository {
  findById(id: string): Promise<Course | null>;
  findMany(): Promise<Course[]>;
  findPublished(): Promise<PublishedCourse[]>;
  create(input: CreateCourseInput): Promise<Course>;
  update(id: string, input: UpdateCourseInput): Promise<Course>;
  delete(id: string): Promise<void>;
}
