export interface Discipline {
  id: string;
  courseId: string | null;
  name: string;
  targetAccuracy: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreateDisciplineInput = Pick<Discipline, 'id' | 'courseId' | 'name' | 'targetAccuracy' | 'isPublished'>;
export type UpdateDisciplineInput = Partial<Omit<CreateDisciplineInput, 'id'>>;
