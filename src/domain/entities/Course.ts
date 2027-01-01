export interface Course {
  id: string;
  title: string;
  category: string;
  description: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreateCourseInput = Pick<Course, 'id' | 'title' | 'category' | 'description' | 'isPublished'>;
export type UpdateCourseInput = Partial<Omit<CreateCourseInput, 'id'>>;

export interface PublishedCourse extends Omit<Course, 'createdAt' | 'updatedAt' | 'isPublished'> {
  questionCount: number;
}
