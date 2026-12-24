export interface Discipline {
  id: string;
  name: string;
  targetAccuracy: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreateDisciplineInput = Pick<Discipline, 'id' | 'name' | 'targetAccuracy' | 'isPublished'>;
export type UpdateDisciplineInput = Partial<Omit<CreateDisciplineInput, 'id'>>;
